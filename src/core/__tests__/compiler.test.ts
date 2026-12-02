import { describe, expect, it } from 'vitest';
import { compileProgram } from '../compiler.ts';
import { ladderToMnemonic, mnemonicToLadder } from '../mnemonic.ts';
import { createEmptyCell, OUTPUT_COL, RUNG_COLS } from '../ladderUtils.ts';
import type { LadderProgram } from '../types.ts';
import { cloneProgram, SAMPLE_LESSONS } from '../../data/samples.ts';

function simpleProg(rungs: LadderProgram['rungs']): LadderProgram {
  return {
    name: 'Test',
    plcModel: 'KV-8000',
    comments: {},
    ioConfig: [],
    rungs,
  };
}

describe('Compiler, Double-Coil Check & 2-Way Mnemonic Sync', () => {
  it('compiles all 5 built-in sample lessons with zero errors and zero warnings', () => {
    for (const lesson of SAMPLE_LESSONS) {
      const res = compileProgram(lesson.program);
      expect(res.errorCount, `${lesson.id} errors`).toBe(0);
      expect(res.warningCount, `${lesson.id} warnings`).toBe(0);
    }
  });

  it('detects duplicate OUT double coils while allowing SET + RES pairs', () => {
    const rowWithOut = (inOp: string, outOp: string, kind: 'coil_out' | 'coil_set' | 'coil_res') =>
      Array.from({ length: RUNG_COLS }, (_, c) =>
        c === 0
          ? { kind: 'contact_no' as const, operand: inOp }
          : c === OUTPUT_COL
            ? { kind, operand: outOp }
            : c < OUTPUT_COL
              ? { kind: 'hline' as const }
              : createEmptyCell(),
      );

    // Duplicate OUT R500 -> Double coil warning
    const dupOutProg = simpleProg([
      { id: 'r1', comment: '', rows: [rowWithOut('R000', 'R500', 'coil_out')], verticals: [] },
      { id: 'r2', comment: '', rows: [rowWithOut('R001', 'R500', 'coil_out')], verticals: [] },
    ]);
    const dupRes = compileProgram(dupOutProg);
    expect(dupRes.doubleCoils).toContain('R500');
    expect(dupRes.warningCount).toBeGreaterThan(0);

    // SET R500 + RES R500 -> clean!
    const setResProg = simpleProg([
      { id: 'r1', comment: '', rows: [rowWithOut('R000', 'R500', 'coil_set')], verticals: [] },
      { id: 'r2', comment: '', rows: [rowWithOut('R001', 'R500', 'coil_res')], verticals: [] },
    ]);
    const cleanRes = compileProgram(setResProg);
    expect(cleanRes.doubleCoils).toHaveLength(0);
    expect(cleanRes.warningCount).toBe(0);
    expect(cleanRes.errorCount).toBe(0);
  });

  it('rejects writing to read-only system registers CR2002 / CM700', () => {
    const row = Array.from({ length: RUNG_COLS }, (_, c) =>
      c === 0
        ? { kind: 'contact_no' as const, operand: 'R000' }
        : c === OUTPUT_COL
          ? { kind: 'coil_out' as const, operand: 'CR2002' }
          : { kind: 'hline' as const },
    );
    const res = compileProgram(
      simpleProg([{ id: 'r1', comment: '', rows: [row], verticals: [] }]),
    );
    expect(res.ok).toBe(false);
    expect(res.diagnostics.some((d) => d.code === 'E_READONLY_DEVICE')).toBe(true);
  });

  it('flags unmatched MCR errors and builds device cross-reference usage', () => {
    const mcrRow = Array.from({ length: RUNG_COLS }, (_, c) =>
      c === OUTPUT_COL ? { kind: 'mcr' as const } : { kind: 'hline' as const },
    );
    const res = compileProgram(
      simpleProg([{ id: 'r1', comment: '', rows: [mcrRow], verticals: [] }]),
    );
    expect(res.diagnostics.some((d) => d.code === 'E_UNMATCHED_MCR')).toBe(true);

    const starRes = compileProgram(SAMPLE_LESSONS[1].program);
    const t0 = starRes.usage.find((u) => u.address === 'T000');
    expect(t0).toBeDefined();
    expect(t0!.usages.length).toBeGreaterThanOrEqual(3);
  });

  it('round-trips ladder -> mnemonic -> ladder for self-holding and flip-flop circuits', () => {
    for (const id of ['self-hold', 'star-delta', 'flip-flop-clock']) {
      const sample = cloneProgram(SAMPLE_LESSONS.find((s) => s.id === id)!.program);
      const mne = ladderToMnemonic(sample.rungs);
      const parsed = mnemonicToLadder(mne, sample.plcModel);
      expect(parsed.ok, `${id} mnemonic parse`).toBe(true);
      expect(parsed.rungs.length).toBe(sample.rungs.length);
      const recompile = compileProgram({ ...sample, rungs: parsed.rungs });
      expect(recompile.errorCount).toBe(0);
    }
  });

  it('parses block IL mnemonics (LD / ANI / ORB / ANB) into valid multi-row ladder', () => {
    const il = `
; XOR branch test
LD R000
ANI R500
LDI R000
AND R500
ORB
OUT R500
END
`;
    const parsed = mnemonicToLadder(il, 'KV-8000');
    expect(parsed.ok).toBe(true);
    expect(parsed.rungs).toHaveLength(2);
    expect(parsed.rungs[0].rows.length).toBe(2);
    expect(parsed.rungs[0].verticals[0][2]).toBe(true);
  });

  it('flags ??? placeholder operands cleanly with E_UNASSIGNED_OPERAND and round-trips Mnemonic', () => {
    const il = `
LD ???
OUT ???
`;
    const parsed = mnemonicToLadder(il, 'KV-8000');
    expect(parsed.ok).toBe(true);
    expect(parsed.rungs[0].rows[0][0].operand).toBe('???');
    expect(parsed.rungs[0].rows[0][OUTPUT_COL].operand).toBe('???');

    const res = compileProgram(simpleProg(parsed.rungs));
    expect(res.ok).toBe(false);
    expect(res.diagnostics.filter((d) => d.code === 'E_UNASSIGNED_OPERAND')).toHaveLength(2);
    expect(res.usage).toHaveLength(0);
  });
});
