import type {
  CounterState,
  LadderCell,
  LadderProgram,
  LadderRung,
  PowerFlowSnapshot,
  SimRunState,
  SimSnapshot,
  TimerState,
} from './types.ts';
import {
  getInstructionSpec,
  isReadOnlySystemDevice,
  parseOperand,
} from './devices.ts';
import { getPlcModelProfile } from './plcModels.ts';
import { RUNG_COLS } from './ladderUtils.ts';

function toInt16(n: number): number {
  return (n << 16) >> 16;
}

export class PlcSimulator {
  private runState: SimRunState = 'PROG';
  private bits = new Map<string, boolean>();
  private words = new Map<string, number>();
  private forcedBits = new Map<string, boolean>();
  private timers = new Map<string, TimerState>();
  private counters = new Map<string, CounterState>();
  private prevBits = new Map<string, boolean>();
  private prevCellEdge = new Map<string, boolean>();

  private scanCount = 0;
  private elapsedMs = 0;
  private lastScanMs = 0;
  private minScanMs = 0;
  private maxScanMs = 0;
  private powerFlows: PowerFlowSnapshot[] = [];

  setRunState(state: SimRunState): void {
    this.runState = state;
  }

  getRunState(): SimRunState {
    return this.runState;
  }

  /**
   * Resets internal PLC memory, timers, counters, edges, and scan counter
   * while optionally preserving external input switches and forced overrides.
   */
  resetMemory(preserveInputsAndForces = true): void {
    const preservedInputs = new Map<string, boolean>();
    if (preserveInputsAndForces) {
      for (const [k, v] of this.bits.entries()) {
        // Keep physical X/R input channel 000..015 intact when user flips board switches
        const p = parseOperand(k);
        if (p.deviceType === 'R' && (p.number ?? 999) < 100) {
          preservedInputs.set(k, v);
        }
      }
    } else {
      this.forcedBits.clear();
    }

    this.bits.clear();
    for (const [k, v] of preservedInputs.entries()) {
      this.bits.set(k, v);
    }
    this.words.clear();
    this.timers.clear();
    this.counters.clear();
    this.prevBits.clear();
    this.prevCellEdge.clear();
    this.scanCount = 0;
    this.elapsedMs = 0;
    this.lastScanMs = 0;
    this.minScanMs = 0;
    this.maxScanMs = 0;
    this.powerFlows = [];
  }

  setInputBit(rawAddr: string, val: boolean): void {
    const norm = parseOperand(rawAddr).normalized || rawAddr.toUpperCase();
    this.bits.set(norm, val);
  }

  setBit(rawAddr: string, val: boolean): void {
    const parsed = parseOperand(rawAddr);
    if (!parsed.valid || parsed.kind !== 'device' || !parsed.deviceType) return;
    if (parsed.bitIndex !== undefined) {
      const base = parsed.normalized.split('.')[0];
      const cur = this.words.get(base) ?? 0;
      const mask = 1 << parsed.bitIndex;
      const nextWord = val ? cur | mask : cur & ~mask;
      this.words.set(base, toInt16(nextWord));
      return;
    }
    this.bits.set(parsed.normalized, val);
  }

  getBit(rawAddr: string | undefined): boolean {
    if (!rawAddr) return false;
    const parsed = parseOperand(rawAddr);
    const norm = parsed.valid ? parsed.normalized : rawAddr.trim().toUpperCase();

    if (this.forcedBits.has(norm)) {
      return Boolean(this.forcedBits.get(norm));
    }

    // Special System Relays CR2002 - CR2012
    if (norm === 'CR2002') return true;
    if (norm === 'CR2003') return false;
    if (norm === 'CR2004') return Math.floor(this.elapsedMs / 5) % 2 === 0;
    if (norm === 'CR2005') return Math.floor(this.elapsedMs / 50) % 2 === 0;
    if (norm === 'CR2006') return Math.floor(this.elapsedMs / 500) % 2 === 0;
    if (norm === 'CR2007') return this.scanCount !== 1;
    if (norm === 'CR2008') return this.scanCount === 1;

    if (parsed.valid && parsed.deviceType === 'T') {
      return this.timers.get(norm)?.bit ?? false;
    }
    if (parsed.valid && parsed.deviceType === 'C') {
      return this.counters.get(norm)?.bit ?? false;
    }
    if (parsed.valid && parsed.bitIndex !== undefined) {
      const base = norm.split('.')[0];
      const w = this.getWord(base);
      return ((w >> parsed.bitIndex) & 1) === 1;
    }

    return Boolean(this.bits.get(norm));
  }

  private setInternalBit(rawAddr: string, val: boolean): void {
    const parsed = parseOperand(rawAddr);
    if (!parsed.valid || parsed.kind !== 'device') return;
    const norm = parsed.normalized;
    if (isReadOnlySystemDevice(norm)) return;
    if (this.forcedBits.has(norm)) return;

    if (parsed.bitIndex !== undefined) {
      const base = norm.split('.')[0];
      const cur = this.words.get(base) ?? 0;
      const mask = 1 << parsed.bitIndex;
      this.words.set(base, toInt16(val ? cur | mask : cur & ~mask));
      return;
    }
    this.bits.set(norm, val);
  }

  forceBit(rawAddr: string, val: boolean): void {
    const norm = parseOperand(rawAddr).normalized || rawAddr.trim().toUpperCase();
    this.forcedBits.set(norm, val);
    this.bits.set(norm, val);
  }

  clearForce(rawAddr: string): void {
    const norm = parseOperand(rawAddr).normalized || rawAddr.trim().toUpperCase();
    this.forcedBits.delete(norm);
  }

  clearAllForces(): void {
    this.forcedBits.clear();
  }

  setWord(rawAddr: string, val: number): void {
    const parsed = parseOperand(rawAddr);
    if (!parsed.valid || parsed.kind !== 'device' || parsed.bitIndex !== undefined) return;
    if (isReadOnlySystemDevice(parsed.normalized)) return;
    this.words.set(parsed.normalized, toInt16(val));
  }

  getWord(rawAddr: string | undefined): number {
    if (!rawAddr) return 0;
    const parsed = parseOperand(rawAddr, { allowBareNumber: true });
    if (!parsed.valid) return 0;
    if (parsed.kind === 'const') {
      return parsed.constValue ?? 0;
    }
    const norm = parsed.normalized;
    if (parsed.deviceType === 'T') {
      return this.timers.get(norm)?.current ?? 0;
    }
    if (parsed.deviceType === 'C') {
      return this.counters.get(norm)?.current ?? 0;
    }
    return this.words.get(norm) ?? 0;
  }

  private updateSystemDataRegisters(program: LadderProgram, dtMs: number): void {
    const profile = getPlcModelProfile(program.plcModel);
    const simulatedExecMs = Number(
      (profile.baseScanMs + program.rungs.length * 0.05).toFixed(2),
    );
    this.lastScanMs = this.runState === 'RUN' ? simulatedExecMs : 0;
    if (this.runState === 'RUN') {
      if (this.minScanMs === 0 || simulatedExecMs < this.minScanMs) {
        this.minScanMs = simulatedExecMs;
      }
      if (simulatedExecMs > this.maxScanMs) {
        this.maxScanMs = simulatedExecMs;
      }
    }

    const now = new Date();
    this.words.set('CM700', now.getFullYear() % 100);
    this.words.set('CM701', now.getMonth() + 1);
    this.words.set('CM702', now.getDate());
    this.words.set('CM703', now.getHours());
    this.words.set('CM704', now.getMinutes());
    this.words.set('CM705', now.getSeconds());
    this.words.set('CM706', now.getDay());
    this.words.set('CM1500', Math.round(this.lastScanMs * 10));
    this.words.set('CM1501', Math.round(this.minScanMs * 10));
    this.words.set('CM1502', Math.round(this.maxScanMs * 10));

    if (this.runState === 'RUN') {
      this.elapsedMs += Math.max(0, dtMs);
    }
  }

  private edgeTriggered(key: string, currentVal: boolean, type: 'rising' | 'falling'): boolean {
    const prev = this.prevCellEdge.get(key) ?? false;
    this.prevCellEdge.set(key, currentVal);
    return type === 'rising' ? !prev && currentVal : prev && !currentVal;
  }

  private evaluateCompare(kind: LadderCell['kind'], s1Raw?: string, s2Raw?: string): boolean {
    const a = this.getWord(s1Raw);
    const b = this.getWord(s2Raw);
    switch (kind) {
      case 'cmp_eq':
        return a === b;
      case 'cmp_ne':
        return a !== b;
      case 'cmp_lt':
        return a < b;
      case 'cmp_le':
        return a <= b;
      case 'cmp_gt':
        return a > b;
      case 'cmp_ge':
        return a >= b;
      default:
        return false;
    }
  }

  private executeOutputCell(
    cell: LadderCell,
    rungId: string,
    row: number,
    col: number,
    inPow: boolean,
    dtMs: number,
    mcStack: boolean[],
  ): { hitEnd: boolean; active: boolean } {
    const edgeKey = `${rungId}:${row}:${col}`;
    const spec = getInstructionSpec(cell.kind);
    const normOp1 = cell.operand
      ? parseOperand(cell.operand).normalized || cell.operand.toUpperCase()
      : '';

    // Check MC active BEFORE mutating mcStack for MCR/MC
    const mcActive = mcStack.every(Boolean);

    if (cell.kind === 'mc') {
      mcStack.push(mcActive && inPow);
      return { hitEnd: false, active: mcActive && inPow };
    }
    if (cell.kind === 'mcr') {
      if (mcStack.length > 0) mcStack.pop();
      return { hitEnd: false, active: mcStack.every(Boolean) };
    }
    if (cell.kind === 'end') {
      return { hitEnd: true, active: mcActive };
    }

    const effPow = mcActive && inPow;

    switch (cell.kind) {
      case 'coil_out':
        this.setInternalBit(normOp1, effPow);
        return { hitEnd: false, active: this.getBit(normOp1) };

      case 'coil_oub':
        this.setInternalBit(normOp1, !effPow);
        return { hitEnd: false, active: !effPow };

      case 'coil_set':
        if (effPow) this.setInternalBit(normOp1, true);
        return { hitEnd: false, active: effPow };

      case 'coil_res': {
        if (effPow) {
          const p = parseOperand(normOp1);
          if (p.deviceType === 'C') {
            const c = this.counters.get(normOp1);
            if (c) {
              c.current = 0;
              c.bit = false;
            } else {
              this.counters.set(normOp1, { preset: 0, current: 0, bit: false });
            }
          } else if (p.deviceType === 'T') {
            const t = this.timers.get(normOp1);
            if (t) {
              t.current = t.preset;
              t.accumMs = 0;
              t.bit = false;
              t.running = false;
            }
          } else {
            this.setInternalBit(normOp1, false);
          }
        }
        return { hitEnd: false, active: effPow };
      }

      case 'coil_difu': {
        const pulse = this.edgeTriggered(edgeKey, effPow, 'rising');
        this.setInternalBit(normOp1, pulse);
        return { hitEnd: false, active: pulse };
      }

      case 'coil_difd': {
        const pulse = this.edgeTriggered(edgeKey, effPow, 'falling');
        this.setInternalBit(normOp1, pulse);
        return { hitEnd: false, active: pulse };
      }

      case 'tmr':
      case 'tmh':
      case 'tms': {
        const unitMs = spec?.unitMs ?? 100;
        const preset = Math.max(0, this.getWord(cell.operand2));
        let timer = this.timers.get(normOp1);
        if (!timer) {
          timer = {
            preset,
            current: preset,
            bit: false,
            unitMs,
            accumMs: 0,
            running: false,
          };
          this.timers.set(normOp1, timer);
        } else {
          timer.preset = preset;
          timer.unitMs = unitMs;
        }

        if (effPow) {
          if (!timer.running) {
            timer.running = true;
            timer.current = preset;
            timer.accumMs = 0;
          }
          if (timer.current > 0) {
            timer.accumMs += Math.max(0, dtMs);
            const ticks = Math.floor(timer.accumMs / unitMs);
            if (ticks > 0) {
              timer.accumMs -= ticks * unitMs;
              timer.current = Math.max(0, timer.current - ticks);
            }
          }
          if (timer.current === 0) {
            timer.bit = true;
            timer.accumMs = 0;
          } else {
            timer.bit = false;
          }
        } else {
          timer.running = false;
          timer.current = preset;
          timer.accumMs = 0;
          timer.bit = false;
        }

        if (this.forcedBits.has(normOp1)) {
          timer.bit = Boolean(this.forcedBits.get(normOp1));
        }

        return { hitEnd: false, active: effPow };
      }

      case 'cnt': {
        const preset = Math.max(0, this.getWord(cell.operand2));
        let counter = this.counters.get(normOp1);
        if (!counter) {
          counter = { preset, current: 0, bit: false };
          this.counters.set(normOp1, counter);
        } else {
          counter.preset = preset;
        }

        const pulse = this.edgeTriggered(edgeKey, effPow, 'rising');
        if (pulse && counter.current < 32767) {
          counter.current += 1;
        }
        counter.bit = counter.current >= counter.preset && counter.preset > 0;
        if (this.forcedBits.has(normOp1)) {
          counter.bit = Boolean(this.forcedBits.get(normOp1));
        }
        return { hitEnd: false, active: effPow };
      }

      case 'mov':
      case 'fmov':
      case 'add':
      case 'sub':
      case 'mul':
      case 'div':
      case 'inc':
      case 'dec':
      case 'cmp': {
        const shouldExec = cell.oneShot
          ? this.edgeTriggered(edgeKey, effPow, 'rising')
          : effPow;
        if (!shouldExec) {
          return { hitEnd: false, active: effPow };
        }
        this.executeWordInstruction(cell);
        return { hitEnd: false, active: effPow };
      }

      default:
        return { hitEnd: false, active: false };
    }
  }

  private executeWordInstruction(cell: LadderCell): void {
    switch (cell.kind) {
      case 'mov': {
        const v = this.getWord(cell.operand);
        if (cell.operand2) this.setWord(cell.operand2, v);
        break;
      }
      case 'fmov': {
        const v = this.getWord(cell.operand);
        const destParsed = parseOperand(cell.operand2);
        const count = Math.max(0, Math.min(256, this.getWord(cell.operand3)));
        if (destParsed.valid && destParsed.deviceType && destParsed.number !== undefined) {
          for (let i = 0; i < count; i += 1) {
            const addr = `${destParsed.deviceType}${String(destParsed.number + i).padStart(4, '0')}`;
            this.setWord(addr, v);
          }
        }
        break;
      }
      case 'add': {
        const raw = this.getWord(cell.operand) + this.getWord(cell.operand2);
        this.bits.set('CR2012', raw > 32767 || raw < -32768);
        if (cell.operand3) this.setWord(cell.operand3, raw);
        break;
      }
      case 'sub': {
        const raw = this.getWord(cell.operand) - this.getWord(cell.operand2);
        this.bits.set('CR2012', raw > 32767 || raw < -32768);
        if (cell.operand3) this.setWord(cell.operand3, raw);
        break;
      }
      case 'mul': {
        const raw = this.getWord(cell.operand) * this.getWord(cell.operand2);
        this.bits.set('CR2012', raw > 32767 || raw < -32768);
        if (cell.operand3) this.setWord(cell.operand3, raw);
        break;
      }
      case 'div': {
        const b = this.getWord(cell.operand2);
        if (b === 0) {
          this.bits.set('CR2012', true);
        } else {
          this.bits.set('CR2012', false);
          const raw = Math.trunc(this.getWord(cell.operand) / b);
          if (cell.operand3) this.setWord(cell.operand3, raw);
        }
        break;
      }
      case 'inc': {
        if (cell.operand) {
          this.setWord(cell.operand, this.getWord(cell.operand) + 1);
        }
        break;
      }
      case 'dec': {
        if (cell.operand) {
          this.setWord(cell.operand, this.getWord(cell.operand) - 1);
        }
        break;
      }
      case 'cmp': {
        const a = this.getWord(cell.operand);
        const b = this.getWord(cell.operand2);
        this.bits.set('CR2009', a < b);
        this.bits.set('CR2010', a === b);
        this.bits.set('CR2011', a > b);
        break;
      }
    }
  }

  private evaluateRung(
    rung: LadderRung,
    dtMs: number,
    mcStack: boolean[],
  ): { snapshot: PowerFlowSnapshot; hitEnd: boolean } {
    const rowCount = rung.rows.length;
    const nodePower: boolean[][] = Array.from({ length: rowCount }, () =>
      Array.from({ length: RUNG_COLS + 1 }, () => false),
    );
    const cellActive: boolean[][] = Array.from({ length: rowCount }, () =>
      Array.from({ length: RUNG_COLS }, () => false),
    );
    const verticalActive: boolean[][] = Array.from(
      { length: Math.max(0, rowCount - 1) },
      () => Array.from({ length: RUNG_COLS }, () => false),
    );

    const mcActive = mcStack.every(Boolean);
    for (let r = 0; r < rowCount; r += 1) {
      nodePower[r][0] = mcActive;
    }

    let hitEnd = false;

    for (let col = 0; col < RUNG_COLS; col += 1) {
      // 1. Merge vertical connected components in column `col`
      let start = 0;
      while (start < rowCount) {
        let end = start;
        while (end < rowCount - 1 && rung.verticals[end]?.[col]) {
          end += 1;
        }
        let compPower = false;
        for (let r = start; r <= end; r += 1) {
          if (nodePower[r][col]) compPower = true;
        }
        for (let r = start; r <= end; r += 1) {
          nodePower[r][col] = compPower;
          if (r < end && rung.verticals[r]?.[col]) {
            verticalActive[r][col] = compPower;
          }
        }
        start = end + 1;
      }

      // 2. Evaluate horizontal cells in column `col`
      for (let r = 0; r < rowCount; r += 1) {
        const cell = rung.rows[r]?.[col];
        if (!cell || cell.kind === 'empty') continue;

        const inPow = nodePower[r][col];
        const edgeKey = `${rung.id}:${r}:${col}`;
        const spec = getInstructionSpec(cell.kind);

        if (spec?.isOutput) {
          const outRes = this.executeOutputCell(
            cell,
            rung.id,
            r,
            col,
            inPow,
            dtMs,
            mcStack,
          );
          cellActive[r][col] = outRes.active;
          if (outRes.hitEnd) hitEnd = true;
          continue;
        }

        let outPow = false;
        let cAct = false;

        switch (cell.kind) {
          case 'hline':
            outPow = inPow;
            cAct = inPow;
            break;

          case 'contact_no': {
            const cond = this.getBit(cell.operand);
            outPow = inPow && cond;
            cAct = outPow;
            break;
          }

          case 'contact_nc': {
            const cond = !this.getBit(cell.operand);
            outPow = inPow && cond;
            cAct = outPow;
            break;
          }

          case 'contact_p': {
            const op = cell.operand ? parseOperand(cell.operand).normalized : '';
            const cur = this.getBit(op);
            const prev = this.prevBits.get(op) ?? false;
            const pulse = !prev && cur;
            outPow = inPow && pulse;
            cAct = outPow;
            break;
          }

          case 'contact_f': {
            const op = cell.operand ? parseOperand(cell.operand).normalized : '';
            const cur = this.getBit(op);
            const prev = this.prevBits.get(op) ?? false;
            const pulse = prev && !cur;
            outPow = inPow && pulse;
            cAct = outPow;
            break;
          }

          case 'mep': {
            const pulse = this.edgeTriggered(edgeKey, inPow, 'rising');
            outPow = pulse;
            cAct = pulse;
            break;
          }

          case 'mef': {
            const pulse = this.edgeTriggered(edgeKey, inPow, 'falling');
            outPow = pulse;
            cAct = pulse;
            break;
          }

          case 'inv': {
            outPow = !inPow && mcActive;
            cAct = outPow;
            break;
          }

          case 'cmp_eq':
          case 'cmp_ne':
          case 'cmp_lt':
          case 'cmp_le':
          case 'cmp_gt':
          case 'cmp_ge': {
            const cond = this.evaluateCompare(cell.kind, cell.operand, cell.operand2);
            outPow = inPow && cond;
            cAct = outPow;
            break;
          }
        }

        cellActive[r][col] = cAct;
        nodePower[r][col + 1] = nodePower[r][col + 1] || outPow;
      }
    }

    return {
      snapshot: { nodePower, cellActive, verticalActive },
      hitEnd,
    };
  }

  private capturePrevBitsSnapshot(program: LadderProgram): void {
    const keys = new Set<string>(this.bits.keys());
    for (const k of this.timers.keys()) keys.add(k);
    for (const k of this.counters.keys()) keys.add(k);
    for (const k of this.forcedBits.keys()) keys.add(k);
    for (const rung of program.rungs) {
      for (const row of rung.rows) {
        for (const cell of row) {
          if (cell.operand) {
            const p = parseOperand(cell.operand);
            if (p.valid && p.kind === 'device') keys.add(p.normalized);
          }
        }
      }
    }
    for (const k of keys) {
      this.prevBits.set(k, this.getBit(k));
    }
  }

  /**
   * Executes one PLC scan cycle (if RUN) or refreshes visual power-flow snapshot.
   */
  stepScan(program: LadderProgram, dtMs = 50): SimSnapshot {
    if (this.runState !== 'RUN') {
      // Keep snapshot shape synchronized with rungs count in PROG/PAUSE
      if (this.runState === 'PROG') {
        this.powerFlows = program.rungs.map((rung) => ({
          nodePower: rung.rows.map(() => Array(RUNG_COLS + 1).fill(false)),
          cellActive: rung.rows.map(() => Array(RUNG_COLS).fill(false)),
          verticalActive: Array.from(
            { length: Math.max(0, rung.rows.length - 1) },
            () => Array(RUNG_COLS).fill(false),
          ),
        }));
      }
      return this.getSnapshot();
    }

    this.scanCount += 1;
    const mcStack: boolean[] = [];
    const nextFlows: PowerFlowSnapshot[] = [];
    let ended = false;

    for (const rung of program.rungs) {
      if (ended || rung.disabled) {
        nextFlows.push({
          nodePower: rung.rows.map(() => Array(RUNG_COLS + 1).fill(false)),
          cellActive: rung.rows.map(() => Array(RUNG_COLS).fill(false)),
          verticalActive: Array.from(
            { length: Math.max(0, rung.rows.length - 1) },
            () => Array(RUNG_COLS).fill(false),
          ),
        });
        continue;
      }

      const { snapshot, hitEnd } = this.evaluateRung(rung, dtMs, mcStack);
      nextFlows.push(snapshot);
      if (hitEnd) ended = true;
    }

    // Re-apply forced bits over any scan writes
    for (const [addr, val] of this.forcedBits.entries()) {
      this.bits.set(addr, val);
    }

    this.updateSystemDataRegisters(program, dtMs);
    this.powerFlows = nextFlows;
    this.capturePrevBitsSnapshot(program);

    return this.getSnapshot();
  }

  getSnapshot(): SimSnapshot {
    const bitsObj: Record<string, boolean> = {};
    for (const [k, v] of this.bits.entries()) {
      bitsObj[k] = v;
    }
    // Include system relays & timer/counter bits for watch monitors
    for (const sys of [
      'CR2002',
      'CR2003',
      'CR2004',
      'CR2005',
      'CR2006',
      'CR2007',
      'CR2008',
      'CR2009',
      'CR2010',
      'CR2011',
      'CR2012',
    ]) {
      bitsObj[sys] = this.getBit(sys);
    }
    for (const [k, t] of this.timers.entries()) {
      bitsObj[k] = this.forcedBits.has(k) ? Boolean(this.forcedBits.get(k)) : t.bit;
    }
    for (const [k, c] of this.counters.entries()) {
      bitsObj[k] = this.forcedBits.has(k) ? Boolean(this.forcedBits.get(k)) : c.bit;
    }

    const wordsObj: Record<string, number> = {};
    for (const [k, v] of this.words.entries()) {
      wordsObj[k] = v;
    }

    const timersObj: Record<string, TimerState> = {};
    for (const [k, t] of this.timers.entries()) {
      timersObj[k] = { ...t };
    }

    const countersObj: Record<string, CounterState> = {};
    for (const [k, c] of this.counters.entries()) {
      countersObj[k] = { ...c };
    }

    const forcedObj: Record<string, boolean> = {};
    for (const [k, v] of this.forcedBits.entries()) {
      forcedObj[k] = v;
    }

    return {
      runState: this.runState,
      scanCount: this.scanCount,
      lastScanMs: this.lastScanMs,
      minScanMs: this.minScanMs,
      maxScanMs: this.maxScanMs,
      bits: bitsObj,
      words: wordsObj,
      timers: timersObj,
      counters: countersObj,
      forcedBits: forcedObj,
      powerFlows: this.powerFlows,
    };
  }
}
