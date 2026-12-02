import { describe, expect, it } from 'vitest';
import {
  addParallelOutputAtRung,
  createEmptyRung,
  insertOrBranchAtCell,
  OUTPUT_COL,
  setCellInRung,
  toggleVerticalAtCursor,
} from '../ladderUtils.ts';

describe('KV STUDIO Auto-Branching & Wiring Helpers', () => {
  it('insertOrBranchAtCell creates OR row at col 0 with right vertical merge only', () => {
    let rung = createEmptyRung('r1');
    rung = setCellInRung(rung, 0, 0, { kind: 'contact_no', operand: 'R000' });
    rung = setCellInRung(rung, 0, 1, { kind: 'contact_nc', operand: 'R001' });
    rung = setCellInRung(rung, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R500' });

    const res = insertOrBranchAtCell(rung, 0, 0, {
      kind: 'contact_no',
      operand: 'R500',
    });

    expect(res.targetRow).toBe(1);
    expect(res.targetCol).toBe(0);
    expect(res.rung.rows).toHaveLength(2);
    expect(res.rung.rows[1][0]).toEqual({ kind: 'contact_no', operand: 'R500' });
    expect(res.rung.verticals[0][0]).toBe(false); // col 0 shares left power rail
    expect(res.rung.verticals[0][1]).toBe(true); // closes OR branch after col 0
  });

  it('insertOrBranchAtCell connects both left drop and right merge when col > 0', () => {
    let rung = createEmptyRung('r2');
    rung = setCellInRung(rung, 0, 0, { kind: 'contact_no', operand: 'R000' });
    rung = setCellInRung(rung, 0, 1, { kind: 'contact_no', operand: 'R001' });

    const res = insertOrBranchAtCell(rung, 0, 1, {
      kind: 'contact_no',
      operand: 'R002',
    });

    expect(res.targetRow).toBe(1);
    expect(res.targetCol).toBe(1);
    expect(res.rung.rows[1][1]).toEqual({ kind: 'contact_no', operand: 'R002' });
    expect(res.rung.verticals[0][1]).toBe(true);
    expect(res.rung.verticals[0][2]).toBe(true);
  });

  it('toggleVerticalAtCursor inserts row if needed and toggles vertical drop', () => {
    const rung = createEmptyRung('r3');
    const toggledOnce = toggleVerticalAtCursor(rung, 0, 1);
    expect(toggledOnce.rows).toHaveLength(2);
    expect(toggledOnce.verticals[0][2]).toBe(true);

    const toggledTwice = toggleVerticalAtCursor(toggledOnce, 0, 1);
    expect(toggledTwice.verticals[0][2]).toBe(false);
  });

  it('addParallelOutputAtRung adds output coil on col 9 leaving left cols empty', () => {
    let rung = createEmptyRung('r4');
    rung = setCellInRung(rung, 0, 0, { kind: 'contact_no', operand: 'R000' });
    rung = setCellInRung(rung, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R500' });

    const res = addParallelOutputAtRung(rung, 0, {
      kind: 'coil_set',
      operand: 'MR000',
    });

    expect(res.targetRow).toBe(1);
    expect(res.rung.rows).toHaveLength(2);
    expect(res.rung.rows[1][OUTPUT_COL]).toEqual({ kind: 'coil_set', operand: 'MR000' });
    expect(res.rung.rows[1].slice(0, OUTPUT_COL).every((c) => c.kind === 'empty')).toBe(true);
    expect(res.rung.verticals[0][OUTPUT_COL]).toBe(true);
  });
});
