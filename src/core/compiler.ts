import type {
  CellKind,
  CompileDiagnostic,
  CompileResult,
  DeviceType,
  DeviceUsageEntry,
  LadderCell,
  LadderProgram,
  LadderRung,
  PlcModelId,
} from './types.ts';
import {
  getInstructionSpec,
  isOutputCellKind,
  isReadOnlySystemDevice,
  isUnassignedOperand,
  isValidBitOperand,
  isValidWordDestination,
  isValidWordOrConstOperand,
  parseOperand,
} from './devices.ts';
import { OUTPUT_COL } from './ladderUtils.ts';

function computeReachableColumns(rung: LadderRung): boolean[][] {
  const rowCount = rung.rows.length;
  const reach: boolean[][] = Array.from({ length: rowCount }, () =>
    Array.from({ length: OUTPUT_COL + 2 }, () => false),
  );
  for (let r = 0; r < rowCount; r += 1) {
    reach[r][0] = true;
  }

  for (let col = 0; col <= OUTPUT_COL; col += 1) {
    // Vertical propagation using connected components in column `col`
    let start = 0;
    while (start < rowCount) {
      let end = start;
      while (end < rowCount - 1 && rung.verticals[end]?.[col]) {
        end += 1;
      }
      let anyReach = false;
      for (let r = start; r <= end; r += 1) {
        if (reach[r][col]) anyReach = true;
      }
      if (anyReach) {
        for (let r = start; r <= end; r += 1) {
          reach[r][col] = true;
        }
      }
      start = end + 1;
    }

    if (col < OUTPUT_COL) {
      for (let r = 0; r < rowCount; r += 1) {
        const cell = rung.rows[r]?.[col];
        if (!cell) continue;
        if (cell.kind === 'inv') {
          reach[r][col + 1] = true;
        } else if (cell.kind !== 'empty' && !isOutputCellKind(cell.kind) && reach[r][col]) {
          reach[r][col + 1] = true;
        }
      }
    }
  }
  return reach;
}

function validateCellOperands(
  cell: LadderCell,
  rungIndex: number,
  row: number,
  col: number,
  plcModel: PlcModelId,
  diagnostics: CompileDiagnostic[],
): void {
  const spec = getInstructionSpec(cell.kind);
  if (!spec || spec.arity === 0) return;

  const pushError = (code: string, messageKey: string, message: string) => {
    diagnostics.push({
      severity: 'error',
      code,
      messageKey,
      message,
      rungIndex,
      row,
      col,
    });
  };

  if (cell.oneShot && !spec.supportsOneShot) {
    pushError(
      'E_UNSUPPORTED_ONESHOT',
      'diag.unsupportedOneshot',
      `Instruction ${spec.mnemonic} does not support @ rising-edge modifier`,
    );
  }

  const pushUnassigned = () => {
    pushError(
      'E_UNASSIGNED_OPERAND',
      'diag.unassignedOperand',
      `Unassigned address (???) on ${spec.mnemonic} — tap cell to assign a device`,
    );
  };

  if (
    (spec.arity >= 1 && (!cell.operand || isUnassignedOperand(cell.operand))) ||
    (spec.arity >= 2 && (!cell.operand2 || isUnassignedOperand(cell.operand2))) ||
    (spec.arity >= 3 && (!cell.operand3 || isUnassignedOperand(cell.operand3)))
  ) {
    pushUnassigned();
    // Skip duplicate invalid-operand errors for unassigned placeholders
    if (
      (spec.arity === 1 && (!cell.operand || isUnassignedOperand(cell.operand))) ||
      (spec.arity === 2 &&
        (!cell.operand || isUnassignedOperand(cell.operand)) &&
        (!cell.operand2 || isUnassignedOperand(cell.operand2)))
    ) {
      return;
    }
  }

  // 1-operand bit contacts & coils
  if (
    cell.kind === 'contact_no' ||
    cell.kind === 'contact_nc' ||
    cell.kind === 'contact_p' ||
    cell.kind === 'contact_f'
  ) {
    if (cell.operand && !isUnassignedOperand(cell.operand) && !isValidBitOperand(cell.operand, plcModel)) {
      const p = parseOperand(cell.operand, { plcModel });
      pushError(
        'E_INVALID_OPERAND',
        'diag.invalidBitOperand',
        p.errorReason ?? `Invalid bit operand "${cell.operand ?? ''}" for ${spec.mnemonic}`,
      );
    }
    return;
  }

  if (
    cell.kind === 'coil_out' ||
    cell.kind === 'coil_oub' ||
    cell.kind === 'coil_set' ||
    cell.kind === 'coil_res' ||
    cell.kind === 'coil_difu' ||
    cell.kind === 'coil_difd'
  ) {
    if (cell.operand && !isUnassignedOperand(cell.operand) && !isValidBitOperand(cell.operand, plcModel)) {
      const p = parseOperand(cell.operand, { plcModel });
      pushError(
        'E_INVALID_OPERAND',
        'diag.invalidCoilOperand',
        p.errorReason ?? `Invalid target operand "${cell.operand ?? ''}" for ${spec.mnemonic}`,
      );
      return;
    }
    if (cell.operand && !isUnassignedOperand(cell.operand) && isReadOnlySystemDevice(cell.operand)) {
      pushError(
        'E_READONLY_DEVICE',
        'diag.readOnlyDevice',
        `System device ${cell.operand} is read-only and cannot be driven by ${spec.mnemonic}`,
      );
    }
    return;
  }

  if (cell.kind === 'tmr' || cell.kind === 'tmh' || cell.kind === 'tms') {
    if (cell.operand && !isUnassignedOperand(cell.operand)) {
      const p1 = parseOperand(cell.operand, { plcModel });
      if (!p1.valid || p1.deviceType !== 'T') {
        pushError(
          'E_INVALID_TIMER',
          'diag.invalidTimerOperand',
          `${spec.mnemonic} operand 1 must be a Timer (T000..T3999), got "${cell.operand ?? ''}"`,
        );
      }
    }
    if (cell.operand2 && !isUnassignedOperand(cell.operand2) && !isValidWordOrConstOperand(cell.operand2, plcModel)) {
      pushError(
        'E_INVALID_PRESET',
        'diag.invalidPreset',
        `${spec.mnemonic} requires a valid preset constant or word (e.g. #50)`,
      );
    }
    return;
  }

  if (cell.kind === 'cnt') {
    if (cell.operand && !isUnassignedOperand(cell.operand)) {
      const p1 = parseOperand(cell.operand, { plcModel });
      if (!p1.valid || p1.deviceType !== 'C') {
        pushError(
          'E_INVALID_COUNTER',
          'diag.invalidCounterOperand',
          `C (Counter) operand 1 must be a Counter (C000..C3999), got "${cell.operand ?? ''}"`,
        );
      }
    }
    if (cell.operand2 && !isUnassignedOperand(cell.operand2) && !isValidWordOrConstOperand(cell.operand2, plcModel)) {
      pushError(
        'E_INVALID_PRESET',
        'diag.invalidPreset',
        `Counter requires a valid preset constant or word (e.g. #5)`,
      );
    }
    return;
  }

  if (spec.category === 'compare_inline' || cell.kind === 'cmp') {
    if (cell.operand && !isUnassignedOperand(cell.operand) && !isValidWordOrConstOperand(cell.operand, plcModel)) {
      pushError(
        'E_INVALID_WORD',
        'diag.invalidCompareSrc1',
        `${spec.mnemonic} source 1 "${cell.operand ?? ''}" is invalid`,
      );
    }
    if (cell.operand2 && !isUnassignedOperand(cell.operand2) && !isValidWordOrConstOperand(cell.operand2, plcModel)) {
      pushError(
        'E_INVALID_WORD',
        'diag.invalidCompareSrc2',
        `${spec.mnemonic} source 2 "${cell.operand2 ?? ''}" is invalid`,
      );
    }
    return;
  }

  if (cell.kind === 'mov') {
    if (cell.operand && !isUnassignedOperand(cell.operand) && !isValidWordOrConstOperand(cell.operand, plcModel)) {
      pushError(
        'E_INVALID_WORD',
        'diag.invalidMovSrc',
        `MOV source "${cell.operand ?? ''}" is invalid`,
      );
    }
    if (cell.operand2 && !isUnassignedOperand(cell.operand2) && !isValidWordDestination(cell.operand2, plcModel)) {
      pushError(
        'E_INVALID_DEST',
        'diag.invalidDestWord',
        `MOV destination "${cell.operand2 ?? ''}" must be a writable word (DM/EM)`,
      );
    }
    return;
  }

  if (cell.kind === 'inc' || cell.kind === 'dec') {
    if (cell.operand && !isUnassignedOperand(cell.operand) && !isValidWordDestination(cell.operand, plcModel)) {
      pushError(
        'E_INVALID_DEST',
        'diag.invalidDestWord',
        `${spec.mnemonic} destination "${cell.operand ?? ''}" must be a writable word (DM/EM)`,
      );
    }
    return;
  }

  if (
    cell.kind === 'fmov' ||
    cell.kind === 'add' ||
    cell.kind === 'sub' ||
    cell.kind === 'mul' ||
    cell.kind === 'div'
  ) {
    if (cell.operand && !isUnassignedOperand(cell.operand) && !isValidWordOrConstOperand(cell.operand, plcModel)) {
      pushError(
        'E_INVALID_WORD',
        'diag.invalidMathSrc1',
        `${spec.mnemonic} operand 1 "${cell.operand ?? ''}" is invalid`,
      );
    }
    if (cell.operand2 && !isUnassignedOperand(cell.operand2) && !isValidWordOrConstOperand(cell.operand2, plcModel)) {
      pushError(
        'E_INVALID_WORD',
        'diag.invalidMathSrc2',
        `${spec.mnemonic} operand 2 "${cell.operand2 ?? ''}" is invalid`,
      );
    }
    if (cell.operand3 && !isUnassignedOperand(cell.operand3) && !isValidWordDestination(cell.operand3, plcModel)) {
      pushError(
        'E_INVALID_DEST',
        'diag.invalidDestWord',
        `${spec.mnemonic} destination "${cell.operand3 ?? ''}" must be a writable word (DM/EM)`,
      );
    }
  }
}

function recordDeviceUsage(
  usageMap: Map<string, DeviceUsageEntry>,
  rawOperand: string | undefined,
  rungIndex: number,
  row: number,
  col: number,
  kind: CellKind,
  access: 'read' | 'write' | 'readwrite',
): void {
  if (!rawOperand || isUnassignedOperand(rawOperand)) return;
  const parsed = parseOperand(rawOperand);
  if (!parsed.valid || parsed.kind !== 'device' || !parsed.deviceType) return;
  const addr = parsed.normalized;
  let entry = usageMap.get(addr);
  if (!entry) {
    entry = {
      address: addr,
      deviceType: parsed.deviceType,
      usages: [],
    };
    usageMap.set(addr, entry);
  }
  entry.usages.push({ rungIndex, row, col, kind, access });
}

const DEVICE_SORT_ORDER: Record<DeviceType, number> = {
  R: 0,
  MR: 1,
  LR: 2,
  CR: 3,
  T: 4,
  C: 5,
  DM: 6,
  EM: 7,
  CM: 8,
};

/**
 * Compiles & verifies a Keyence KV-series ladder program ("Convert" step in KV STUDIO):
 * - Validates Keyence channel-bit rules (addr % 100 <= 15) & PLC model bounds
 * - Checks operand arity & read-only system registers (CR2002+, CM*)
 * - Checks ladder horizontal/vertical continuity
 * - Runs Double-Coil Check across OUT/OUB/DIFU/DIFD and Timer/Counter numbers
 * - Verifies MC/MCR pairing and builds Device Cross-Reference Usage table
 */
export function compileProgram(program: LadderProgram): CompileResult {
  const diagnostics: CompileDiagnostic[] = [];
  const usageMap = new Map<string, DeviceUsageEntry>();
  const coilDrivers = new Map<
    string,
    { rungIndex: number; row: number; col: number; kind: CellKind }[]
  >();
  const setOrResTargets = new Set<string>();
  const doubleCoilSet = new Set<string>();
  let mcDepth = 0;

  program.rungs.forEach((rung, rungIndex) => {
    if (rung.disabled) {
      diagnostics.push({
        severity: 'info',
        code: 'I_RUNG_DISABLED',
        messageKey: 'diag.rungDisabled',
        message: `Rung ${rungIndex + 1} is skipped during Convert/Scan`,
        rungIndex,
      });
      return;
    }

    const reach = computeReachableColumns(rung);
    let hasAnyNonEmpty = false;
    let hasAnyOutput = false;

    for (let r = 0; r < rung.rows.length; r += 1) {
      const row = rung.rows[r];
      for (let col = 0; col <= OUTPUT_COL; col += 1) {
        const cell = row[col];
        if (!cell || cell.kind === 'empty') continue;
        hasAnyNonEmpty = true;

        validateCellOperands(cell, rungIndex, r, col, program.plcModel, diagnostics);

        if (isOutputCellKind(cell.kind)) {
          hasAnyOutput = true;

          // Check reachability from left rail (except MCR/END which may stand alone)
          if (cell.kind !== 'mcr' && cell.kind !== 'end' && !reach[r][col]) {
            diagnostics.push({
              severity: 'warning',
              code: 'W_UNREACHABLE_OUTPUT',
              messageKey: 'diag.unreachableOutput',
              message: `Output ${cell.kind.toUpperCase()} at Rung ${rungIndex + 1} has no continuous path from the left rail`,
              rungIndex,
              row: r,
              col,
            });
          }

          if (cell.kind === 'mc') {
            mcDepth += 1;
          } else if (cell.kind === 'mcr') {
            if (mcDepth <= 0) {
              diagnostics.push({
                severity: 'error',
                code: 'E_UNMATCHED_MCR',
                messageKey: 'diag.unmatchedMcr',
                message: `MCR at Rung ${rungIndex + 1} has no matching MC instruction`,
                rungIndex,
                row: r,
                col,
              });
            } else {
              mcDepth -= 1;
            }
          }

          // Track Double-Coil candidates
          if (
            cell.kind === 'coil_out' ||
            cell.kind === 'coil_oub' ||
            cell.kind === 'coil_difu' ||
            cell.kind === 'coil_difd' ||
            cell.kind === 'tmr' ||
            cell.kind === 'tmh' ||
            cell.kind === 'tms' ||
            cell.kind === 'cnt'
          ) {
            if (cell.operand) {
              const norm = parseOperand(cell.operand).normalized || cell.operand.toUpperCase();
              const arr = coilDrivers.get(norm) ?? [];
              arr.push({ rungIndex, row: r, col, kind: cell.kind });
              coilDrivers.set(norm, arr);
            }
          } else if (
            (cell.kind === 'coil_set' || cell.kind === 'coil_res') &&
            cell.operand
          ) {
            const p = parseOperand(cell.operand);
            const norm = p.normalized || cell.operand.toUpperCase();
            // T and C timers/counters REQUIRE RES on the same address, so only check SET/RES conflict on R/MR/LR/word bits
            if (p.deviceType !== 'T' && p.deviceType !== 'C') {
              setOrResTargets.add(norm);
            }
          }
        }

        // Cross-reference usage recording
        const spec = getInstructionSpec(cell.kind);
        if (spec) {
          if (
            cell.kind === 'contact_no' ||
            cell.kind === 'contact_nc' ||
            cell.kind === 'contact_p' ||
            cell.kind === 'contact_f'
          ) {
            recordDeviceUsage(usageMap, cell.operand, rungIndex, r, col, cell.kind, 'read');
          } else if (spec.category === 'compare_inline' || cell.kind === 'cmp') {
            recordDeviceUsage(usageMap, cell.operand, rungIndex, r, col, cell.kind, 'read');
            recordDeviceUsage(usageMap, cell.operand2, rungIndex, r, col, cell.kind, 'read');
          } else if (
            cell.kind === 'coil_out' ||
            cell.kind === 'coil_oub' ||
            cell.kind === 'coil_set' ||
            cell.kind === 'coil_res' ||
            cell.kind === 'coil_difu' ||
            cell.kind === 'coil_difd'
          ) {
            recordDeviceUsage(usageMap, cell.operand, rungIndex, r, col, cell.kind, 'write');
          } else if (
            cell.kind === 'tmr' ||
            cell.kind === 'tmh' ||
            cell.kind === 'tms' ||
            cell.kind === 'cnt'
          ) {
            recordDeviceUsage(usageMap, cell.operand, rungIndex, r, col, cell.kind, 'write');
            recordDeviceUsage(usageMap, cell.operand2, rungIndex, r, col, cell.kind, 'read');
          } else if (cell.kind === 'mov') {
            recordDeviceUsage(usageMap, cell.operand, rungIndex, r, col, cell.kind, 'read');
            recordDeviceUsage(usageMap, cell.operand2, rungIndex, r, col, cell.kind, 'write');
          } else if (cell.kind === 'inc' || cell.kind === 'dec') {
            recordDeviceUsage(usageMap, cell.operand, rungIndex, r, col, cell.kind, 'readwrite');
          } else if (
            cell.kind === 'fmov' ||
            cell.kind === 'add' ||
            cell.kind === 'sub' ||
            cell.kind === 'mul' ||
            cell.kind === 'div'
          ) {
            recordDeviceUsage(usageMap, cell.operand, rungIndex, r, col, cell.kind, 'read');
            recordDeviceUsage(usageMap, cell.operand2, rungIndex, r, col, cell.kind, 'read');
            recordDeviceUsage(usageMap, cell.operand3, rungIndex, r, col, cell.kind, 'write');
          }
        }
      }
    }

    if (hasAnyNonEmpty && !hasAnyOutput) {
      diagnostics.push({
        severity: 'warning',
        code: 'W_NO_OUTPUT',
        messageKey: 'diag.noOutputInRung',
        message: `Rung ${rungIndex + 1} has contacts/wires without an output coil or instruction`,
        rungIndex,
      });
    }
  });

  if (mcDepth > 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'W_UNCLOSED_MC',
      messageKey: 'diag.unclosedMc',
      message: `${mcDepth} Master Control (MC) zone(s) left open without MCR`,
    });
  }

  // Emit Double-Coil warnings
  for (const [addr, drivers] of coilDrivers.entries()) {
    if (drivers.length > 1) {
      doubleCoilSet.add(addr);
      const firstRung = drivers[0].rungIndex + 1;
      for (let i = 1; i < drivers.length; i += 1) {
        const d = drivers[i];
        diagnostics.push({
          severity: 'warning',
          code: 'W_DOUBLE_COIL',
          messageKey: 'diag.doubleCoil',
          message: `Double-Coil detected on ${addr} (Rung ${firstRung} and Rung ${d.rungIndex + 1})`,
          rungIndex: d.rungIndex,
          row: d.row,
          col: d.col,
        });
      }
    } else if (setOrResTargets.has(addr)) {
      doubleCoilSet.add(addr);
      const d = drivers[0];
      diagnostics.push({
        severity: 'warning',
        code: 'W_DOUBLE_COIL',
        messageKey: 'diag.doubleCoilMixed',
        message: `${addr} is driven by both OUT/DIF and SET/RES`,
        rungIndex: d.rungIndex,
        row: d.row,
        col: d.col,
      });
    }
  }

  const usage = Array.from(usageMap.values()).sort((a, b) => {
    const orderDiff = DEVICE_SORT_ORDER[a.deviceType] - DEVICE_SORT_ORDER[b.deviceType];
    if (orderDiff !== 0) return orderDiff;
    const pa = parseOperand(a.address);
    const pb = parseOperand(b.address);
    return (pa.number ?? 0) - (pb.number ?? 0) || (pa.bitIndex ?? -1) - (pb.bitIndex ?? -1);
  });

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  return {
    ok: errorCount === 0,
    errorCount,
    warningCount,
    diagnostics,
    usage,
    doubleCoils: Array.from(doubleCoilSet),
  };
}
