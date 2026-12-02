import type {
  CellKind,
  LadderCell,
  LadderRung,
  PlcModelId,
} from './types.ts';
import {
  getInstructionSpec,
  INSTRUCTION_MAP,
  isOutputCellKind,
  isUnassignedOperand,
  normalizeBitOperand,
  normalizeDevice,
  parseOperand,
  UNASSIGNED_OPERAND,
} from './devices.ts';

export const RUNG_COLS = 10;
export const OUTPUT_COL = RUNG_COLS - 1;

let rungCounter = 1;
export function createRungId(): string {
  rungCounter += 1;
  return `rung_${Date.now().toString(36)}_${rungCounter}`;
}

export function createEmptyCell(): LadderCell {
  return { kind: 'empty' };
}

export function createEmptyRow(): LadderCell[] {
  return Array.from({ length: RUNG_COLS }, () => createEmptyCell());
}

export function createEmptyRung(id = createRungId(), comment = ''): LadderRung {
  return {
    id,
    comment,
    rows: [createEmptyRow()],
    verticals: [],
  };
}

export function cloneRung(rung: LadderRung, newId = false): LadderRung {
  return {
    id: newId ? createRungId() : rung.id,
    comment: rung.comment,
    disabled: rung.disabled,
    rows: rung.rows.map((row) => row.map((c) => ({ ...c }))),
    verticals: rung.verticals.map((v) => [...v]),
  };
}

export function insertRowInRung(rung: LadderRung, afterRowIndex: number): LadderRung {
  const next = cloneRung(rung);
  const insertIdx = Math.max(0, Math.min(afterRowIndex + 1, next.rows.length));
  next.rows.splice(insertIdx, 0, createEmptyRow());
  const newVertRow = Array.from({ length: RUNG_COLS }, () => false);
  if (insertIdx === 0) {
    next.verticals.unshift(newVertRow);
  } else {
    next.verticals.splice(insertIdx - 1, 0, newVertRow);
  }
  return next;
}

export function removeRowFromRung(rung: LadderRung, rowIndex: number): LadderRung {
  if (rung.rows.length <= 1) return rung;
  const next = cloneRung(rung);
  if (rowIndex < 0 || rowIndex >= next.rows.length) return next;
  next.rows.splice(rowIndex, 1);
  if (rowIndex === 0) {
    next.verticals.shift();
  } else {
    next.verticals.splice(rowIndex - 1, 1);
  }
  return next;
}

/**
 * Automatically bridges horizontal wire gaps before an output coil in column 9
 * when the row already holds left-side contacts/wires.
 */
export function wireRowToOutput(row: LadderCell[]): LadderCell[] {
  const next = row.map((c) => ({ ...c }));
  let lastContentCol = -1;
  for (let col = 0; col < OUTPUT_COL; col += 1) {
    if (next[col].kind !== 'empty') {
      lastContentCol = col;
    }
  }
  if (lastContentCol === -1) {
    // Only fill rail-to-output wire if row has nothing on left (e.g. Always-ON coil)
    for (let col = 0; col < OUTPUT_COL; col += 1) {
      next[col] = { kind: 'hline' };
    }
    return next;
  }
  for (let col = 0; col < OUTPUT_COL; col += 1) {
    if (next[col].kind === 'empty') {
      next[col] = { kind: 'hline' };
    }
  }
  return next;
}

/**
 * Places a cell cleanly inside a rung. Output instructions are automatically
 * anchored in column 9 (Keyence right-rail alignment) and empty gaps to col 9
 * on that row are bridged with horizontal wire unless already wired via vertical.
 */
export function setCellInRung(
  rung: LadderRung,
  rowIdx: number,
  colIdx: number,
  cell: LadderCell,
): LadderRung {
  const next = cloneRung(rung);
  while (next.rows.length <= rowIdx) {
    next.rows.push(createEmptyRow());
    next.verticals.push(Array.from({ length: RUNG_COLS }, () => false));
  }

  if (cell.kind === 'empty') {
    next.rows[rowIdx][colIdx] = createEmptyCell();
    return next;
  }

  if (isOutputCellKind(cell.kind)) {
    next.rows[rowIdx][OUTPUT_COL] = { ...cell };
    // Auto-bridge row 0 if row 0 has contacts or is empty, or bridge gaps if rowIdx > 0 lacks vertical at OUTPUT_COL
    const hasVertAtOutput =
      rowIdx > 0 && Boolean(next.verticals[rowIdx - 1]?.[OUTPUT_COL]);
    const hasLeftContent = next.rows[rowIdx]
      .slice(0, OUTPUT_COL)
      .some((c) => c.kind !== 'empty');
    if (!hasVertAtOutput && (rowIdx === 0 || hasLeftContent)) {
      next.rows[rowIdx] = wireRowToOutput(next.rows[rowIdx]);
    }
    return next;
  }

  next.rows[rowIdx][colIdx] = { ...cell };
  return next;
}

export function createPlaceholderCell(kind: Exclude<CellKind, 'empty'>): LadderCell {
  const spec = INSTRUCTION_MAP[kind];
  if (!spec || spec.arity === 0) return { kind };
  switch (kind) {
    case 'tmr':
      return { kind, operand: UNASSIGNED_OPERAND, operand2: '#50' };
    case 'tmh':
      return { kind, operand: UNASSIGNED_OPERAND, operand2: '#100' };
    case 'tms':
      return { kind, operand: UNASSIGNED_OPERAND, operand2: '#250' };
    case 'cnt':
      return { kind, operand: UNASSIGNED_OPERAND, operand2: '#5' };
    case 'cmp_eq':
    case 'cmp_ne':
    case 'cmp_lt':
    case 'cmp_le':
    case 'cmp_gt':
    case 'cmp_ge':
    case 'cmp':
      return { kind, operand: UNASSIGNED_OPERAND, operand2: '#0' };
    case 'mov':
      return { kind, operand: UNASSIGNED_OPERAND, operand2: 'DM0000' };
    case 'fmov':
      return { kind, operand: UNASSIGNED_OPERAND, operand2: 'DM0000', operand3: '#4' };
    case 'add':
    case 'sub':
    case 'mul':
    case 'div':
      return { kind, operand: UNASSIGNED_OPERAND, operand2: '#1', operand3: 'DM0000' };
    default:
      return { kind, operand: UNASSIGNED_OPERAND };
  }
}

export function formatCellInstruction(cell: LadderCell): string {
  if (cell.kind === 'empty') return '';
  if (cell.kind === 'hline') return 'HLINE';
  const spec = getInstructionSpec(cell.kind);
  const prefix = cell.oneShot && spec?.supportsOneShot ? '@' : '';
  const mne = `${prefix}${spec?.mnemonic ?? cell.kind.toUpperCase()}`;
  const ops = [cell.operand, cell.operand2, cell.operand3].filter(
    (v): v is string => Boolean(v && v.trim().length > 0),
  );
  return ops.length > 0 ? `${mne} ${ops.join(' ')}` : mne;
}

export interface DirectInputParseResult {
  ok: boolean;
  cell?: LadderCell;
  error?: string;
}

const COMPARE_SHORTCUTS: Record<string, CellKind> = {
  '=': 'cmp_eq',
  '==': 'cmp_eq',
  '<>': 'cmp_ne',
  '!=': 'cmp_ne',
  '<': 'cmp_lt',
  '<=': 'cmp_le',
  '>': 'cmp_gt',
  '>=': 'cmp_ge',
};

const DIRECT_TOKEN_MAP: Record<string, Exclude<CellKind, 'empty'>> = (() => {
  const map: Record<string, Exclude<CellKind, 'empty'>> = {};
  for (const kind of Object.keys(INSTRUCTION_MAP) as Exclude<CellKind, 'empty'>[]) {
    const spec = INSTRUCTION_MAP[kind];
    map[spec.mnemonic.toUpperCase()] = kind;
    for (const alias of spec.aliases) {
      map[alias.toUpperCase()] = kind;
    }
  }
  return map;
})();

function normalizeTimerCounterTarget(
  prefix: 'T' | 'C',
  raw: string | undefined,
  plcModel?: PlcModelId,
): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().toUpperCase();
  if (isUnassignedOperand(trimmed)) return UNASSIGNED_OPERAND;
  if (/^\d+$/.test(trimmed)) {
    return normalizeBitOperand(`${prefix}${trimmed}`);
  }
  const parsed = parseOperand(trimmed, { plcModel });
  return parsed.normalized || trimmed;
}

function normalizeValueToken(raw: string | undefined, plcModel?: PlcModelId): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (isUnassignedOperand(trimmed)) return UNASSIGNED_OPERAND;
  if (/^[+-]?\d+$/.test(trimmed)) {
    return `#${Number.parseInt(trimmed, 10)}`;
  }
  const parsed = parseOperand(trimmed, { allowBareNumber: true, plcModel });
  return parsed.valid ? parsed.normalized : trimmed.toUpperCase();
}

function normalizeDeviceOrPlaceholder(raw: string): string {
  return isUnassignedOperand(raw) ? UNASSIGNED_OPERAND : normalizeDevice(raw);
}

/**
 * Parses Keyence KV STUDIO Direct Input text (including cross-vendor aliases)
 * such as "LD R000", "A R0", "XIC R0", "/R1", "= DM0 #10", "TMR T000 #50", "@INC DM0000".
 */
export function parseDirectInput(
  rawInput: string,
  plcModel?: PlcModelId,
): DirectInputParseResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: true, cell: createEmptyCell() };
  }

  // Shorthand "/R000" or "!R000" -> NC contact
  if (trimmed.startsWith('/') || trimmed.startsWith('!')) {
    const rest = trimmed.slice(1).trim();
    if (isUnassignedOperand(rest)) {
      return { ok: true, cell: { kind: 'contact_nc', operand: UNASSIGNED_OPERAND } };
    }
    const parsed = parseOperand(rest, { plcModel });
    if (!parsed.valid || parsed.kind !== 'device') {
      return { ok: false, error: parsed.errorReason ?? 'Invalid operand for NC contact' };
    }
    return {
      ok: true,
      cell: { kind: 'contact_nc', operand: parsed.normalized },
    };
  }

  const tokens = trimmed.split(/[\s,]+/).filter(Boolean);
  let rawCmd = tokens[0].toUpperCase();
  let oneShot = false;
  if (rawCmd.startsWith('@') && rawCmd.length > 1) {
    oneShot = true;
    rawCmd = rawCmd.slice(1);
  }

  // Handle inline operator glued to operand like "=DM0" or ">=C0"
  if (tokens.length >= 2 && COMPARE_SHORTCUTS[rawCmd]) {
    const kind = COMPARE_SHORTCUTS[rawCmd];
    const op1 = normalizeValueToken(tokens[1], plcModel);
    const op2 = normalizeValueToken(tokens[2], plcModel);
    if (!op1 || !op2) {
      return { ok: false, error: `${rawCmd} requires 2 operands (e.g. ${rawCmd} DM0000 #10)` };
    }
    return { ok: true, cell: { kind, operand: op1, operand2: op2 } };
  }

  // If single token is directly a valid device (e.g. "R000"), create contact_no
  if (tokens.length === 1 && !DIRECT_TOKEN_MAP[rawCmd] && rawCmd !== 'HLINE' && rawCmd !== '-') {
    const asDevice = parseOperand(rawCmd, { allowBareNumber: false, plcModel });
    if (asDevice.valid && asDevice.kind === 'device') {
      return {
        ok: true,
        cell: { kind: 'contact_no', operand: asDevice.normalized },
      };
    }
  }

  const kind = DIRECT_TOKEN_MAP[rawCmd];
  if (!kind) {
    return { ok: false, error: `Unknown instruction "${rawCmd}"` };
  }

  const spec = INSTRUCTION_MAP[kind];
  if (oneShot && !spec.supportsOneShot) {
    return { ok: false, error: `${spec.mnemonic} does not support @ rising-edge prefix` };
  }

  const args = tokens.slice(1);
  if (spec.arity === 0) {
    return { ok: true, cell: { kind, oneShot: oneShot || undefined } };
  }

  if (args.length < spec.arity) {
    return {
      ok: false,
      error: `${spec.mnemonic} expects ${spec.arity} operand(s) (e.g. ${spec.syntax})`,
    };
  }

  if (kind === 'tmr' || kind === 'tmh' || kind === 'tms') {
    const op1 = normalizeTimerCounterTarget('T', args[0], plcModel);
    const op2 = normalizeValueToken(args[1], plcModel);
    return { ok: true, cell: { kind, operand: op1, operand2: op2 } };
  }

  if (kind === 'cnt') {
    const op1 = normalizeTimerCounterTarget('C', args[0], plcModel);
    const op2 = normalizeValueToken(args[1], plcModel);
    return { ok: true, cell: { kind, operand: op1, operand2: op2 } };
  }

  if (spec.category === 'compare_inline' || kind === 'cmp') {
    return {
      ok: true,
      cell: {
        kind,
        operand: normalizeValueToken(args[0], plcModel),
        operand2: normalizeValueToken(args[1], plcModel),
        oneShot: oneShot || undefined,
      },
    };
  }

  if (spec.arity === 1) {
    return {
      ok: true,
      cell: {
        kind,
        operand: normalizeDeviceOrPlaceholder(args[0]),
        oneShot: oneShot || undefined,
      },
    };
  }

  if (spec.arity === 2) {
    return {
      ok: true,
      cell: {
        kind,
        operand: normalizeValueToken(args[0], plcModel),
        operand2: normalizeDeviceOrPlaceholder(args[1]),
        oneShot: oneShot || undefined,
      },
    };
  }

  // arity === 3 (FMOV, ADD, SUB, MUL, DIV)
  return {
    ok: true,
    cell: {
      kind,
      operand: normalizeValueToken(args[0], plcModel),
      operand2: normalizeValueToken(args[1], plcModel),
      operand3: normalizeDeviceOrPlaceholder(args[2]),
      oneShot: oneShot || undefined,
    },
  };
}

/**
 * Inserts a parallel OR contact branch directly beneath `(rowIdx, colIdx)`
 * and automatically wires the vertical junction drop & merge lines.
 */
export function insertOrBranchAtCell(
  rung: LadderRung,
  rowIdx: number,
  colIdx: number,
  cell: LadderCell,
): { rung: LadderRung; targetRow: number; targetCol: number } {
  const safeRow = Math.max(0, Math.min(rowIdx, rung.rows.length - 1));
  const safeCol = Math.max(0, Math.min(colIdx, OUTPUT_COL - 1));

  let next = cloneRung(rung);
  let targetRow = safeRow + 1;

  if (
    targetRow >= next.rows.length ||
    next.rows[targetRow][safeCol].kind !== 'empty'
  ) {
    next = insertRowInRung(next, safeRow);
    targetRow = safeRow + 1;
  }

  next.rows[targetRow][safeCol] = { ...cell };

  if (next.verticals[safeRow]) {
    if (safeCol > 0) {
      next.verticals[safeRow][safeCol] = true;
    }
    next.verticals[safeRow][safeCol + 1] = true;
  }

  return { rung: next, targetRow, targetCol: safeCol };
}

/**
 * Toggles a vertical branch line below `(rowIdx, colIdx)` (KV STUDIO Shift+F9).
 * Automatically adds a branch row underneath if `rowIdx` is currently the bottom row.
 */
export function toggleVerticalAtCursor(
  rung: LadderRung,
  rowIdx: number,
  colIdx: number,
): LadderRung {
  const safeRow = Math.max(0, Math.min(rowIdx, rung.rows.length - 1));
  let next = cloneRung(rung);
  if (safeRow >= next.rows.length - 1) {
    next = insertRowInRung(next, safeRow);
  }
  const vertCol = colIdx >= OUTPUT_COL ? OUTPUT_COL : Math.max(1, colIdx + 1);
  if (next.verticals[safeRow]) {
    next.verticals[safeRow][vertCol] = !next.verticals[safeRow][vertCol];
  }
  return next;
}

/**
 * Appends a parallel output coil/instruction beneath `rowIdx` at column 9
 * and connects the vertical tie directly before column 9.
 */
export function addParallelOutputAtRung(
  rung: LadderRung,
  rowIdx: number,
  cell: LadderCell,
): { rung: LadderRung; targetRow: number } {
  const safeRow = Math.max(0, Math.min(rowIdx, rung.rows.length - 1));
  let next = cloneRung(rung);
  const targetRow = safeRow + 1;

  const canReuseNextRow =
    targetRow < next.rows.length &&
    next.rows[targetRow][OUTPUT_COL].kind === 'empty' &&
    next.rows[targetRow].slice(0, OUTPUT_COL).every((c) => c.kind === 'empty');

  if (!canReuseNextRow) {
    next = insertRowInRung(next, safeRow);
  }

  next.rows[targetRow][OUTPUT_COL] = { ...cell };
  if (next.verticals[safeRow]) {
    next.verticals[safeRow][OUTPUT_COL] = true;
  }

  return { rung: next, targetRow };
}
