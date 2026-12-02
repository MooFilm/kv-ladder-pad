import { describe, expect, it } from 'vitest';
import { formatDevice, isReadOnlySystemDevice, parseOperand } from '../devices.ts';
import { parseDirectInput } from '../ladderUtils.ts';

describe('Keyence Device Addressing & Validation', () => {
  it('validates Keyence channel+bit addressing (addr % 100 <= 15)', () => {
    expect(parseOperand('R000').valid).toBe(true);
    expect(parseOperand('R015').valid).toBe(true);
    expect(parseOperand('R500').valid).toBe(true);
    expect(parseOperand('R515').valid).toBe(true);
    expect(parseOperand('MR115').valid).toBe(true);
    expect(parseOperand('CR2002').valid).toBe(true);
    expect(parseOperand('CR2012').valid).toBe(true);

    // Bit offset 16..99 must be rejected!
    expect(parseOperand('R016').valid).toBe(false);
    expect(parseOperand('R099').valid).toBe(false);
    expect(parseOperand('MR016').valid).toBe(false);
    expect(parseOperand('CR2016').valid).toBe(false);
  });

  it('supports word-bit notation DM0000.0..15 and rejects .16 or bit-device dot suffixes', () => {
    const p1 = parseOperand('DM0.0');
    expect(p1.valid).toBe(true);
    expect(p1.normalized).toBe('DM0000.0');
    expect(parseOperand('DM0100.15').valid).toBe(true);
    expect(parseOperand('DM0000.16').valid).toBe(false);
    expect(parseOperand('R000.1').valid).toBe(false);
  });

  it('respects zero-suppress vs padded canonical formatting', () => {
    expect(formatDevice('R', 0, false)).toBe('R000');
    expect(formatDevice('R', 0, true)).toBe('R0');
    expect(formatDevice('R', 500, false)).toBe('R500');
    expect(formatDevice('DM', 10, false)).toBe('DM0010');
    expect(formatDevice('DM', 10, true)).toBe('DM10');
  });

  it('enforces PLC model bounds (KV-N60 vs KV-8000)', () => {
    expect(parseOperand('T600', { plcModel: 'KV-8000' }).valid).toBe(true);
    expect(parseOperand('T600', { plcModel: 'KV-N60' }).valid).toBe(false);
    expect(parseOperand('EM0000', { plcModel: 'KV-N60' }).valid).toBe(false);
    expect(parseOperand('EM0000', { plcModel: 'KV-X550' }).valid).toBe(true);
  });

  it('identifies read-only system relays CR2000+ and CM registers', () => {
    expect(isReadOnlySystemDevice('CR2002')).toBe(true);
    expect(isReadOnlySystemDevice('CM700')).toBe(true);
    expect(isReadOnlySystemDevice('R500')).toBe(false);
    expect(isReadOnlySystemDevice('DM0000')).toBe(false);
  });

  it('parses Direct Input across Keyence, Mitsubishi, Omron, and Allen-Bradley aliases', () => {
    expect(parseDirectInput('A R0')).toEqual({
      ok: true,
      cell: { kind: 'contact_no', operand: 'R000', oneShot: undefined },
    });
    expect(parseDirectInput('XIC R5')).toEqual({
      ok: true,
      cell: { kind: 'contact_no', operand: 'R005', oneShot: undefined },
    });
    expect(parseDirectInput('LDI R1')).toEqual({
      ok: true,
      cell: { kind: 'contact_nc', operand: 'R001', oneShot: undefined },
    });
    expect(parseDirectInput('/R2')).toEqual({
      ok: true,
      cell: { kind: 'contact_nc', operand: 'R002' },
    });
    expect(parseDirectInput('O R500')).toEqual({
      ok: true,
      cell: { kind: 'coil_out', operand: 'R500', oneShot: undefined },
    });
    expect(parseDirectInput('PLS MR0')).toEqual({
      ok: true,
      cell: { kind: 'coil_difu', operand: 'MR000', oneShot: undefined },
    });
    expect(parseDirectInput('TMR 0 50')).toEqual({
      ok: true,
      cell: { kind: 'tmr', operand: 'T000', operand2: '#50' },
    });
    expect(parseDirectInput('@INC DM0')).toEqual({
      ok: true,
      cell: { kind: 'inc', operand: 'DM0000', oneShot: true },
    });
    expect(parseDirectInput('= DM0 #10')).toEqual({
      ok: true,
      cell: { kind: 'cmp_eq', operand: 'DM0000', operand2: '#10' },
    });
  });
});
