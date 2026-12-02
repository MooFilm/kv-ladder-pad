import type { CellKind, LadderCell, LadderRung, PlcModelId } from './types.ts';
import {
  getInstructionSpec,
  INSTRUCTION_MAP,
  isOutputCellKind,
  isUnassignedOperand,
  parseOperand,
  UNASSIGNED_OPERAND,
} from './devices.ts';
import {
  createEmptyRung,
  OUTPUT_COL,
  parseDirectInput,
  RUNG_COLS,
  wireRowToOutput,
} from './ladderUtils.ts';

type SPNode =
  | { type: 'leaf'; cell: LadderCell }
  | { type: 'series'; items: SPNode[] }
  | { type: 'parallel'; branches: SPNode[] };

interface LayoutBox {
  rows: LadderCell[][];
  verticals: boolean[][];
  cols: number;
}

function emptyBoxRows(rowCount: number, colCount: number): LadderCell[][] {
  return Array.from({ length: rowCount }, () =>
    Array.from({ length: colCount }, (): LadderCell => ({ kind: 'empty' })),
  );
}

function emptyVerts(rowCount: number, colCount: number): boolean[][] {
  if (rowCount <= 1) return [];
  return Array.from({ length: rowCount - 1 }, () =>
    Array.from({ length: colCount }, () => false),
  );
}

function layoutSPNode(node: SPNode): LayoutBox {
  if (node.type === 'leaf') {
    return {
      rows: [[{ ...node.cell }]],
      verticals: [],
      cols: 1,
    };
  }

  if (node.type === 'series') {
    const boxes = node.items.map(layoutSPNode);
    const maxRows = Math.max(1, ...boxes.map((b) => b.rows.length));
    const totalCols = boxes.reduce((acc, b) => acc + b.cols, 0);
    const outRows = emptyBoxRows(maxRows, totalCols);
    const outVerts = emptyVerts(maxRows, totalCols);

    let colOffset = 0;
    for (const box of boxes) {
      for (let r = 0; r < box.rows.length; r += 1) {
        for (let c = 0; c < box.cols; c += 1) {
          outRows[r][colOffset + c] = { ...box.rows[r][c] };
        }
      }
      for (let r = 0; r < box.verticals.length; r += 1) {
        for (let c = 0; c < box.cols; c += 1) {
          if (box.verticals[r][c]) {
            outVerts[r][colOffset + c] = true;
          }
        }
      }
      colOffset += box.cols;
    }

    return { rows: outRows, verticals: outVerts, cols: totalCols };
  }

  // Parallel branches stacked vertically, padded horizontally with hlines
  const boxes = node.branches.map(layoutSPNode);
  const maxCols = Math.max(1, ...boxes.map((b) => b.cols));
  const totalRows = boxes.reduce((acc, b) => acc + b.rows.length, 0);
  const outRows = emptyBoxRows(totalRows, maxCols);
  const outVerts = emptyVerts(totalRows, maxCols + 1); // +1 so right-side closing tie can be tracked at col=maxCols

  let rowOffset = 0;
  for (let bIdx = 0; bIdx < boxes.length; bIdx += 1) {
    const box = boxes[bIdx];
    for (let r = 0; r < box.rows.length; r += 1) {
      for (let c = 0; c < box.cols; c += 1) {
        outRows[rowOffset + r][c] = { ...box.rows[r][c] };
      }
      // Pad shorter branches on their primary row (r === 0) with hline to reach maxCols
      if (r === 0 && box.cols < maxCols) {
        for (let c = box.cols; c < maxCols; c += 1) {
          outRows[rowOffset + r][c] = { kind: 'hline' };
        }
      }
    }
    for (let r = 0; r < box.verticals.length; r += 1) {
      for (let c = 0; c < box.verticals[r].length; c += 1) {
        if (box.verticals[r][c]) {
          outVerts[rowOffset + r][c] = true;
        }
      }
    }
    rowOffset += box.rows.length;
  }

  // Tie branch entry col 0 and exit col `maxCols` across all branch top rows!
  let prevTopRow = 0;
  let accRows = boxes[0].rows.length;
  for (let bIdx = 1; bIdx < boxes.length; bIdx += 1) {
    const curTopRow = accRows;
    for (let vr = prevTopRow; vr < curTopRow; vr += 1) {
      outVerts[vr][0] = true;
      outVerts[vr][maxCols] = true;
    }
    prevTopRow = curTopRow;
    accRows += boxes[bIdx].rows.length;
  }

  return { rows: outRows, verticals: outVerts, cols: maxCols };
}

function buildRungFromSPAndOutputs(
  condition: SPNode | null,
  outputs: LadderCell[],
  comment: string,
): { rung: LadderRung; warning?: string } {
  const rung = createEmptyRung(undefined, comment);
  let condBox: LayoutBox | null = null;
  let warning: string | undefined;

  if (condition) {
    condBox = layoutSPNode(condition);
    if (condBox.cols > OUTPUT_COL) {
      warning = `Condition width (${condBox.cols}) exceeds ${OUTPUT_COL} contact columns; truncated to ${OUTPUT_COL}.`;
    }
  }

  const condRows = condBox ? condBox.rows.length : 1;
  const totalRows = Math.max(condRows, outputs.length, 1);

  rung.rows = Array.from({ length: totalRows }, () =>
    Array.from({ length: RUNG_COLS }, (): LadderCell => ({ kind: 'empty' })),
  );
  rung.verticals =
    totalRows > 1
      ? Array.from({ length: totalRows - 1 }, () =>
          Array.from({ length: RUNG_COLS }, () => false),
        )
      : [];

  if (condBox) {
    const usedCols = Math.min(condBox.cols, OUTPUT_COL);
    for (let r = 0; r < condBox.rows.length; r += 1) {
      for (let c = 0; c < usedCols; c += 1) {
        rung.rows[r][c] = { ...condBox.rows[r][c] };
      }
    }
    for (let r = 0; r < condBox.verticals.length; r += 1) {
      for (let c = 0; c < condBox.verticals[r].length && c < RUNG_COLS; c += 1) {
        // Notice: at c === 0, rail is already common, no need to draw extra left-rail tie unless nested inside series
        if (condBox.verticals[r][c] && c > 0 && c <= OUTPUT_COL) {
          rung.verticals[r][c] = true;
        }
      }
    }
  } else {
    for (let c = 0; c < OUTPUT_COL; c += 1) {
      rung.rows[0][c] = { kind: 'hline' };
    }
  }

  outputs.forEach((outCell, idx) => {
    rung.rows[idx][OUTPUT_COL] = { ...outCell };
    if (idx === 0) {
      rung.rows[0] = wireRowToOutput(rung.rows[0]);
    } else if (rung.verticals[idx - 1]) {
      rung.verticals[idx - 1][OUTPUT_COL] = true;
    }
  });

  // Ensure outer closing vertical tie for nested top-level OR doesn't sit unlinked at col < OUTPUT_COL
  return { rung, warning };
}

function formatContactOpcode(cell: LadderCell, mode: 'LD' | 'AND' | 'OR'): string {
  const op = cell.operand ?? '';
  switch (cell.kind) {
    case 'contact_no':
      return `${mode} ${op}`;
    case 'contact_nc':
      return `${mode === 'LD' ? 'LDB' : mode === 'AND' ? 'ANI' : 'ORI'} ${op}`;
    case 'contact_p':
      return `${mode === 'LD' ? 'LDP' : mode === 'AND' ? 'ANP' : 'ORP'} ${op}`;
    case 'contact_f':
      return `${mode === 'LD' ? 'LDF' : mode === 'AND' ? 'ANF' : 'ORF'} ${op}`;
    case 'cmp_eq':
      return `${mode}= ${cell.operand ?? ''} ${cell.operand2 ?? ''}`.trim();
    case 'cmp_ne':
      return `${mode}<> ${cell.operand ?? ''} ${cell.operand2 ?? ''}`.trim();
    case 'cmp_lt':
      return `${mode}< ${cell.operand ?? ''} ${cell.operand2 ?? ''}`.trim();
    case 'cmp_le':
      return `${mode}<= ${cell.operand ?? ''} ${cell.operand2 ?? ''}`.trim();
    case 'cmp_gt':
      return `${mode}> ${cell.operand ?? ''} ${cell.operand2 ?? ''}`.trim();
    case 'cmp_ge':
      return `${mode}>= ${cell.operand ?? ''} ${cell.operand2 ?? ''}`.trim();
    case 'mep':
      return 'MEP';
    case 'mef':
      return 'MEF';
    case 'inv':
      return 'INV';
    default:
      return '';
  }
}

function formatOutputLine(cell: LadderCell): string {
  const spec = getInstructionSpec(cell.kind);
  if (!spec) return '';
  const prefix = cell.oneShot && spec.supportsOneShot ? '@' : '';
  const ops = [cell.operand, cell.operand2, cell.operand3].filter(
    (v): v is string => Boolean(v && v.trim().length > 0),
  );
  return ops.length > 0 ? `${prefix}${spec.mnemonic} ${ops.join(' ')}` : `${prefix}${spec.mnemonic}`;
}

function isContactOrLogicCell(cell: LadderCell): boolean {
  return (
    cell.kind !== 'empty' &&
    cell.kind !== 'hline' &&
    !isOutputCellKind(cell.kind)
  );
}

/**
 * Emits clean Keyence KV Mnemonic (IL) text for a ladder program, supporting
 * comments, single/parallel OR branches, series contacts, inline compares,
 * timers/counters, math boxes, and parallel output coils.
 */
export function ladderToMnemonic(rungs: LadderRung[]): string {
  const lines: string[] = [];

  rungs.forEach((rung, idx) => {
    if (rung.comment.trim()) {
      lines.push(`; Rung ${idx + 1}: ${rung.comment.trim()}`);
    } else {
      lines.push(`; Rung ${idx + 1}`);
    }

    const rowCount = rung.rows.length;
    // Collect outputs (col 9, top-down)
    const outputs: LadderCell[] = [];
    for (let r = 0; r < rowCount; r += 1) {
      const outCell = rung.rows[r]?.[OUTPUT_COL];
      if (outCell && isOutputCellKind(outCell.kind)) {
        outputs.push(outCell);
      }
    }

    // Collect contacts on row 0..rowCount-1 column by column, detecting vertical OR merges
    const ilOps: string[] = [];
    let c = 0;
    let hasLoadedRoot = false;

    while (c < OUTPUT_COL) {
      // Check if multiple rows contain contacts starting at col `c` and merge back down the line
      let parallelRows = 0;
      for (let r = 1; r < rowCount; r += 1) {
        if (isContactOrLogicCell(rung.rows[r][c])) {
          parallelRows += 1;
        }
      }

      if (parallelRows === 0) {
        const cell = rung.rows[0]?.[c];
        if (cell && isContactOrLogicCell(cell)) {
          const op = formatContactOpcode(cell, hasLoadedRoot ? 'AND' : 'LD');
          if (op) {
            ilOps.push(op);
            hasLoadedRoot = true;
          }
        }
        c += 1;
      } else {
        // Scan extent of parallel block until a vertical merge column `mergeCol`
        let mergeCol = c + 1;
        while (mergeCol < OUTPUT_COL) {
          const tiedAtMerge = rung.verticals.some((vr) => vr[mergeCol]);
          if (tiedAtMerge) break;
          mergeCol += 1;
        }
        // Gather each active branch between [c .. mergeCol - 1]
        const branchSnippets: string[][] = [];
        for (let r = 0; r < rowCount; r += 1) {
          const items: LadderCell[] = [];
          for (let cc = c; cc < mergeCol; cc += 1) {
            const cell = rung.rows[r]?.[cc];
            if (cell && isContactOrLogicCell(cell)) items.push(cell);
          }
          if (items.length > 0) {
            branchSnippets.push(
              items.map((item, i) => formatContactOpcode(item, i === 0 ? 'LD' : 'AND')),
            );
          }
        }

        if (branchSnippets.length === 1) {
          for (const s of branchSnippets[0]) {
            ilOps.push(
              hasLoadedRoot && s.startsWith('LD') ? s.replace(/^LD/, 'AND') : s,
            );
            hasLoadedRoot = true;
          }
        } else if (branchSnippets.length > 1) {
          const allSingleContact = branchSnippets.every((b) => b.length === 1);
          if (allSingleContact) {
            branchSnippets.forEach((b, bIdx) => {
              const singleCell = (() => {
                // Find the original cell
                let foundIdx = 0;
                for (let r = 0; r < rowCount; r += 1) {
                  const rowItems = rung.rows[r]
                    .slice(c, mergeCol)
                    .filter(isContactOrLogicCell);
                  if (rowItems.length === 1) {
                    if (foundIdx === bIdx) return rowItems[0];
                    foundIdx += 1;
                  }
                }
                return undefined;
              })();

              if (bIdx === 0) {
                if (hasLoadedRoot && singleCell) {
                  ilOps.push(formatContactOpcode(singleCell, 'AND'));
                } else {
                  ilOps.push(b[0]);
                }
                hasLoadedRoot = true;
              } else if (singleCell && singleCell.kind !== 'mep' && singleCell.kind !== 'mef' && singleCell.kind !== 'inv') {
                ilOps.push(formatContactOpcode(singleCell, 'OR'));
              } else {
                ilOps.push(...b, 'ORB');
              }
            });
            if (hasLoadedRoot && branchSnippets.length > 1 && allSingleContact && ilOps.some((x) => x.startsWith('AND')) && ilOps.length > branchSnippets.length) {
              // If appended after existing AND chain, ensure block grouping in clean form
            }
          } else {
            const wasLoaded = hasLoadedRoot;
            branchSnippets.forEach((b, bIdx) => {
              ilOps.push(...b);
              if (bIdx > 0) ilOps.push('ORB');
            });
            if (wasLoaded) ilOps.push('ANB');
            hasLoadedRoot = true;
          }
        }

        c = mergeCol;
      }
    }

    for (const op of ilOps) {
      lines.push(op);
    }
    for (const outCell of outputs) {
      const formatted = formatOutputLine(outCell);
      if (formatted) lines.push(formatted);
    }
    if (outputs.length === 0 && ilOps.length > 0) {
      lines.push('; (incomplete rung without output)');
    }
    lines.push('');
  });

  return lines.join('\n').trimEnd() + '\n';
}

export interface MnemonicParseResult {
  ok: boolean;
  rungs: LadderRung[];
  errors: string[];
  warnings: string[];
}

function makeContactLeaf(opToken: string, args: string[], plcModel?: PlcModelId): SPNode | null {
  const upper = opToken.toUpperCase();
  let kind: CellKind | undefined;

  if (upper === 'LD' || upper === 'AND' || upper === 'OR' || upper === 'A' || upper === 'X' || upper === 'XIC') {
    kind = 'contact_no';
  } else if (
    upper === 'LDB' ||
    upper === 'LDI' ||
    upper === 'ANI' ||
    upper === 'ORI' ||
    upper === 'XIO' ||
    upper === 'B' ||
    ((upper === 'ANB' || upper === 'ORB') && args.length > 0)
  ) {
    kind = 'contact_nc';
  } else if (upper === 'LDP' || upper === 'ANP' || upper === 'ORP' || upper === 'P') {
    kind = 'contact_p';
  } else if (upper === 'LDF' || upper === 'ANF' || upper === 'ORF' || upper === 'F') {
    kind = 'contact_f';
  } else if (upper === 'MEP' || upper === 'ONS') {
    return { type: 'leaf', cell: { kind: 'mep' } };
  } else if (upper === 'MEF') {
    return { type: 'leaf', cell: { kind: 'mef' } };
  } else if (upper === 'INV' || upper === 'NOT') {
    return { type: 'leaf', cell: { kind: 'inv' } };
  } else if (upper === 'LD=' || upper === 'AND=' || upper === 'OR=' || upper === '=' || upper === 'EQU') {
    kind = 'cmp_eq';
  } else if (upper === 'LD<>' || upper === 'AND<>' || upper === 'OR<>' || upper === '<>' || upper === 'NEQ') {
    kind = 'cmp_ne';
  } else if (upper === 'LD<' || upper === 'AND<' || upper === 'OR<' || upper === '<' || upper === 'LES') {
    kind = 'cmp_lt';
  } else if (upper === 'LD<=' || upper === 'AND<=' || upper === 'OR<=' || upper === '<=' || upper === 'LEQ') {
    kind = 'cmp_le';
  } else if (upper === 'LD>' || upper === 'AND>' || upper === 'OR>' || upper === '>' || upper === 'GRT') {
    kind = 'cmp_gt';
  } else if (upper === 'LD>=' || upper === 'AND>=' || upper === 'OR>=' || upper === '>=' || upper === 'GEQ') {
    kind = 'cmp_ge';
  }

  if (!kind) return null;

  const spec = INSTRUCTION_MAP[kind as Exclude<CellKind, 'empty'>];
  if (spec.arity === 1) {
    if (args.length < 1) return null;
    if (isUnassignedOperand(args[0])) {
      return { type: 'leaf', cell: { kind, operand: UNASSIGNED_OPERAND } };
    }
    const p1 = parseOperand(args[0], { allowBareNumber: false, plcModel });
    return {
      type: 'leaf',
      cell: { kind, operand: p1.valid ? p1.normalized : args[0].toUpperCase() },
    };
  }
  if (spec.arity === 2) {
    if (args.length < 2) return null;
    const op1 = isUnassignedOperand(args[0])
      ? UNASSIGNED_OPERAND
      : (() => {
          const p1 = parseOperand(args[0], { allowBareNumber: true, plcModel });
          return p1.valid ? p1.normalized : args[0].toUpperCase();
        })();
    const op2 = isUnassignedOperand(args[1])
      ? UNASSIGNED_OPERAND
      : (() => {
          const p2 = parseOperand(args[1], { allowBareNumber: true, plcModel });
          return p2.valid ? p2.normalized : args[1].toUpperCase();
        })();
    return {
      type: 'leaf',
      cell: {
        kind,
        operand: op1,
        operand2: op2,
      },
    };
  }
  return null;
}

function classifyMnemonicMode(rawCmd: string, hasArgs: boolean): 'LD' | 'AND' | 'OR' | 'ANB' | 'ORB' | 'OTHER' {
  const u = rawCmd.toUpperCase();
  if (u === 'ANB' && !hasArgs) return 'ANB';
  if (u === 'ORB' && !hasArgs) return 'ORB';
  if (u.startsWith('LD') || u === 'A' || u === 'B' || u === 'P' || u === 'F' || u === 'XIC' || u === 'XIO' || u === 'X') {
    return 'LD';
  }
  if (u.startsWith('AND') || u.startsWith('AN') || u === 'MEP' || u === 'ONS' || u === 'MEF' || u === 'INV' || u === 'NOT') {
    return 'AND';
  }
  if (u.startsWith('OR')) {
    return 'OR';
  }
  return 'OTHER';
}

function combineSeries(a: SPNode, b: SPNode): SPNode {
  const items: SPNode[] = [];
  if (a.type === 'series') items.push(...a.items);
  else items.push(a);
  if (b.type === 'series') items.push(...b.items);
  else items.push(b);
  return { type: 'series', items };
}

function combineParallel(a: SPNode, b: SPNode): SPNode {
  const branches: SPNode[] = [];
  if (a.type === 'parallel') branches.push(...a.branches);
  else branches.push(a);
  if (b.type === 'parallel') branches.push(...b.branches);
  else branches.push(b);
  return { type: 'parallel', branches };
}

/**
 * Parses Keyence Mnemonic (IL) text back into an array of visual LadderRung objects.
 */
export function mnemonicToLadder(text: string, plcModel?: PlcModelId): MnemonicParseResult {
  const rawLines = text.split(/\r?\n/);
  const rungs: LadderRung[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  let stack: SPNode[] = [];
  let pendingComment = '';
  let currentOutputs: LadderCell[] = [];
  let pendingCondition: SPNode | null = null;

  const flushRung = () => {
    if (currentOutputs.length > 0 || pendingCondition !== null) {
      const cond = pendingCondition ?? (stack.length > 0 ? stack[stack.length - 1] : null);
      const { rung, warning } = buildRungFromSPAndOutputs(cond, currentOutputs, pendingComment);
      rungs.push(rung);
      if (warning) warnings.push(warning);
      stack = [];
      currentOutputs = [];
      pendingCondition = null;
      pendingComment = '';
    }
  };

  for (let i = 0; i < rawLines.length; i += 1) {
    const lineNum = i + 1;
    const raw = rawLines[i].trim();
    if (!raw) continue;

    if (raw.startsWith(';') || raw.startsWith('//') || raw.startsWith("'")) {
      // Flush any finished rung before picking up the comment for the NEXT rung!
      if (currentOutputs.length > 0) {
        flushRung();
      }
      const cleaned = raw
        .replace(/^(;|\/\/|')\s*/, '')
        .replace(/^Rung\s*\d+\s*:\s*/i, '')
        .replace(/^Rung\s*\d+\s*$/i, '')
        .trim();
      if (cleaned && !cleaned.startsWith('(')) {
        pendingComment = pendingComment ? `${pendingComment} ${cleaned}` : cleaned;
      }
      continue;
    }

    const tokens = raw.split(/[\s,]+/).filter(Boolean);
    const cmd = tokens[0].toUpperCase();
    const args = tokens.slice(1);
    const mode = classifyMnemonicMode(cmd, args.length > 0);

    // Block connectives (no operands)
    if (mode === 'ANB') {
      if (currentOutputs.length > 0) flushRung();
      if (stack.length < 2) {
        errors.push(`Line ${lineNum}: ANB requires 2 blocks on stack`);
      } else {
        const b = stack.pop()!;
        const a = stack.pop()!;
        stack.push(combineSeries(a, b));
      }
      continue;
    }

    if (mode === 'ORB') {
      if (currentOutputs.length > 0) flushRung();
      if (stack.length < 2) {
        errors.push(`Line ${lineNum}: ORB requires 2 blocks on stack`);
      } else {
        const b = stack.pop()!;
        const a = stack.pop()!;
        stack.push(combineParallel(a, b));
      }
      continue;
    }

    // Contact / Compare leaf?
    const leaf = makeContactLeaf(cmd, args, plcModel);
    if (leaf) {
      if (currentOutputs.length > 0) {
        flushRung();
      }
      if (mode === 'LD') {
        stack.push(leaf);
      } else if (mode === 'AND') {
        if (stack.length === 0) {
          stack.push(leaf);
        } else {
          const top = stack.pop()!;
          stack.push(combineSeries(top, leaf));
        }
      } else if (mode === 'OR') {
        if (stack.length === 0) {
          stack.push(leaf);
        } else {
          const top = stack.pop()!;
          stack.push(combineParallel(top, leaf));
        }
      }
      continue;
    }

    // Otherwise parse as output / box / control instruction via Direct Input
    const parsedOut = parseDirectInput(raw, plcModel);
    if (!parsedOut.ok || !parsedOut.cell || !isOutputCellKind(parsedOut.cell.kind)) {
      errors.push(`Line ${lineNum}: ${parsedOut.error ?? `Unrecognized mnemonic "${raw}"`}`);
      continue;
    }

    // Control boundaries END / MC / MCR start a dedicated rung if previous rung already emitted outputs
    if (
      currentOutputs.length > 0 &&
      (parsedOut.cell.kind === 'end' ||
        parsedOut.cell.kind === 'mc' ||
        parsedOut.cell.kind === 'mcr')
    ) {
      flushRung();
    }

    if (currentOutputs.length === 0) {
      pendingCondition = stack.length > 0 ? stack.pop()! : null;
    }
    currentOutputs.push(parsedOut.cell);

    // END / MCR terminates immediately cleanly if standalone
    if (parsedOut.cell.kind === 'end' || parsedOut.cell.kind === 'mcr') {
      flushRung();
    }
  }

  flushRung();

  return {
    ok: errors.length === 0,
    rungs: rungs.length > 0 ? rungs : [createEmptyRung()],
    errors,
    warnings,
  };
}
