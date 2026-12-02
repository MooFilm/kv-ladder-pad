import React from 'react';
import {
  AlertCircle,
  GitBranchPlus,
  MessageSquare,
  Plus,
  Trash2,
  Minus,
} from 'lucide-react';
import { getInstructionSpec, parseOperand } from '../core/devices.ts';
import { RUNG_COLS } from '../core/ladderUtils.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';
import { LadderCellSvg } from './LadderCellSvg.tsx';

export const LadderCanvas: React.FC = () => {
  const {
    program,
    mode,
    language,
    zeroSuppress,
    selection,
    simSnapshot,
    compileResult,
    selectCell,
    toggleVerticalLink,
    addRung,
    deleteRung,
    setRungComment,
    addBranchRow,
    removeBranchRow,
    forceBit,
    clearForceBit,
    setInputSwitch,
  } = usePlcStore();

  const t = getTranslations(language);
  const isSim = mode === 'simulator' || mode === 'sim-edit';
  const canEdit = mode !== 'simulator';

  const handleCellTap = (rungIndex: number, row: number, col: number) => {
    const cell = program.rungs[rungIndex]?.rows[row]?.[col];
    const isAlreadySelected =
      selection.rungIndex === rungIndex &&
      selection.row === row &&
      selection.col === col;

    if (canEdit) {
      // Single tap selects; tapping selected cell opens Keypad / Operand Editor
      selectCell(rungIndex, row, col, isAlreadySelected || cell?.kind !== 'empty');
      return;
    }

    // In Simulator mode, tapping a contact/coil with R/MR toggles or cycles Force!
    selectCell(rungIndex, row, col, false);
    if (!cell || !cell.operand) return;
    const parsed = parseOperand(cell.operand);
    if (!parsed.valid || parsed.kind !== 'device') return;
    const addr = parsed.normalized;
    if (parsed.deviceType === 'R' && (parsed.number ?? 999) < 100) {
      const cur = Boolean(simSnapshot.bits[addr]);
      setInputSwitch(addr, !cur);
    } else if (parsed.deviceType === 'MR' || parsed.deviceType === 'R' || parsed.deviceType === 'LR') {
      if (addr in simSnapshot.forcedBits) {
        if (simSnapshot.forcedBits[addr]) forceBit(addr, false);
        else clearForceBit(addr);
      } else {
        forceBit(addr, !simSnapshot.bits[addr]);
      }
    }
  };

  return (
    <div className="flex-1 overflow-auto ladder-scroll bg-[#E8ECF2] p-2 sm:p-4 space-y-3">
      {program.rungs.map((rung, rungIdx) => {
        const rungDiags = compileResult.diagnostics.filter((d) => d.rungIndex === rungIdx);
        const hasError = rungDiags.some((d) => d.severity === 'error');
        const hasWarn = rungDiags.some((d) => d.severity === 'warning');
        const flow = simSnapshot.powerFlows[rungIdx];
        const isSelectedRung = selection.rungIndex === rungIdx;

        return (
          <div
            key={rung.id}
            className={`rounded-xl bg-white border shadow-xs transition ${
              hasError
                ? 'border-red-400 ring-1 ring-red-200'
                : hasWarn
                  ? 'border-amber-400'
                  : isSelectedRung
                    ? 'border-[#00449E]'
                    : 'border-slate-300'
            }`}
          >
            {/* Rung Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 border-b border-slate-200 rounded-t-xl">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <span className="px-2 py-0.5 rounded bg-[#00449E] text-white font-plc font-bold text-xs">
                  {String(rungIdx + 1).padStart(4, '0')}
                </span>
                <MessageSquare className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={rung.comment}
                  readOnly={!canEdit}
                  placeholder={t.rungCommentPlaceholder}
                  onChange={(e) => setRungComment(rungIdx, e.target.value)}
                  className="flex-1 bg-transparent text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:px-1.5 rounded"
                />
              </div>

              <div className="flex items-center gap-1">
                {rungDiags.length > 0 && (
                  <span
                    title={rungDiags.map((d) => d.message).join('\n')}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 ${
                      hasError ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    <AlertCircle className="w-3 h-3" />
                    {rungDiags[0].code}
                  </span>
                )}

                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => addBranchRow(rungIdx)}
                      title={t.addBranch}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:text-[#00449E] cursor-pointer"
                    >
                      <GitBranchPlus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">OR+</span>
                    </button>
                    {rung.rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeBranchRow(rungIdx, rung.rows.length - 1)}
                        title={t.removeBranch}
                        className="h-7 px-1.5 inline-flex items-center rounded-md border border-slate-300 bg-white text-[11px] text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => addRung(rungIdx)}
                      title={t.addRung}
                      className="h-7 px-2 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white text-[11px] font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    {program.rungs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteRung(rungIdx)}
                        title={t.deleteRung}
                        className="h-7 px-1.5 inline-flex items-center rounded-md border border-slate-300 bg-white text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Rung Grid with Left/Right Power Rails */}
            <div className="overflow-x-auto ladder-scroll px-2 py-2.5">
              <div className="min-w-[740px] flex items-stretch">
                {/* Left Power Rail */}
                <div
                  className={`w-2.5 shrink-0 rounded-l border-r-4 ${
                    isSim && simSnapshot.runState === 'RUN'
                      ? 'border-r-[#009944] bg-emerald-50'
                      : 'border-r-[#00449E] bg-slate-100'
                  }`}
                />

                {/* Matrix of Rows & 10 Columns */}
                <div className="flex-1 flex flex-col">
                  {rung.rows.map((row, rowIdx) => (
                    <div key={rowIdx} className="relative grid grid-cols-10">
                      {row.map((cell, colIdx) => {
                        const isSel =
                          selection.rungIndex === rungIdx &&
                          selection.row === rowIdx &&
                          selection.col === colIdx;
                        const leftHot = Boolean(flow?.nodePower[rowIdx]?.[colIdx]);
                        const cellActive = Boolean(flow?.cellActive[rowIdx]?.[colIdx]);
                        const opNorm = cell.operand
                          ? parseOperand(cell.operand).normalized || cell.operand
                          : undefined;
                        const comment = opNorm ? program.comments[opNorm] : undefined;
                        const timerState = opNorm ? simSnapshot.timers[opNorm] : undefined;
                        const counterState = opNorm ? simSnapshot.counters[opNorm] : undefined;
                        const isForced = opNorm ? opNorm in simSnapshot.forcedBits : false;
                        const forcedValue = opNorm ? simSnapshot.forcedBits[opNorm] : undefined;

                        // Vertical OR tie between this row (rowIdx) and next row (rowIdx + 1) at left edge `colIdx`
                        const hasNextRow = rowIdx < rung.rows.length - 1;
                        const vertOn = Boolean(rung.verticals[rowIdx]?.[colIdx]);
                        const vertHot = Boolean(flow?.verticalActive[rowIdx]?.[colIdx]);
                        const isOutputCol = colIdx === RUNG_COLS - 1;

                        const cellDiag = rungDiags.find(
                          (d) => d.row === rowIdx && d.col === colIdx,
                        );

                        return (
                          <div key={colIdx} className="relative flex flex-col">
                            {/* Main Cell Touch Target */}
                            <button
                              type="button"
                              onClick={() => handleCellTap(rungIdx, rowIdx, colIdx)}
                              title={
                                isSim && opNorm
                                  ? `${opNorm} (Tap to toggle / force)`
                                  : getInstructionSpec(cell.kind)?.syntax ?? 'Empty Cell'
                              }
                              className={`relative h-[78px] w-full flex items-center justify-center border-r border-slate-100 last:border-r-0 transition cursor-pointer ${
                                isSel
                                  ? 'bg-blue-50/90 ring-2 ring-inset ring-[#00449E] z-10'
                                  : cellDiag?.severity === 'error'
                                    ? 'bg-red-50/70'
                                    : isOutputCol
                                      ? 'bg-slate-50/50 hover:bg-blue-50/40'
                                      : 'hover:bg-slate-50'
                              }`}
                            >
                              <LadderCellSvg
                                cell={cell}
                                leftHot={leftHot}
                                cellActive={cellActive}
                                isSim={isSim}
                                zeroSuppress={zeroSuppress}
                                selected={isSel}
                                comment={comment}
                                timerState={timerState}
                                counterState={counterState}
                                isForced={isForced}
                                forcedValue={forcedValue}
                              />
                            </button>

                            {/* Vertical OR Junction Toggle anchored between Row `rowIdx` and `rowIdx + 1` at left boundary `colIdx` */}
                            {hasNextRow && colIdx > 0 && (
                              <button
                                type="button"
                                disabled={!canEdit}
                                aria-label={`Toggle vertical OR branch row ${rowIdx + 1} column ${colIdx}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleVerticalLink(rungIdx, rowIdx, colIdx);
                                }}
                                style={{ left: '-12px', top: '42px', height: '74px' }}
                                className={`absolute w-6 z-20 flex items-center justify-center group ${
                                  canEdit ? 'cursor-pointer' : 'pointer-events-none'
                                }`}
                              >
                                <span
                                  className={`h-full transition-all ${
                                    vertOn
                                      ? isSim && vertHot
                                        ? 'w-[3.5px] bg-[#009944] shadow-xs'
                                        : 'w-[2.5px] bg-slate-600'
                                      : canEdit
                                        ? 'w-px border-l border-dashed border-slate-300 opacity-35 group-hover:opacity-100 group-hover:border-[#00449E]'
                                        : 'w-0'
                                  }`}
                                />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>

                {/* Right Power Rail */}
                <div
                  className={`w-2 shrink-0 rounded-r border-l-4 ${
                    isSim && simSnapshot.runState === 'RUN'
                      ? 'border-l-[#009944] bg-emerald-50'
                      : 'border-l-[#00449E] bg-slate-100'
                  }`}
                />
              </div>
            </div>
          </div>
        );
      })}

      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-16">
          <button
            type="button"
            onClick={() => addRung(program.rungs.length - 1)}
            className="h-11 px-4 rounded-xl bg-white border-2 border-dashed border-slate-300 hover:border-[#00449E] text-xs font-bold text-[#00449E] inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.addRung}</span>
          </button>
          <span className="text-[11px] text-slate-500">{t.toggleVertHelp}</span>
        </div>
      )}
    </div>
  );
};
