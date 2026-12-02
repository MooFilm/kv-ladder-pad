import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  GitBranchPlus,
  Minus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getInstructionSpec, isUnassignedOperand, parseOperand } from '../core/devices.ts';
import { RUNG_COLS } from '../core/ladderUtils.ts';
import { getTutorialForLesson } from '../data/tutorials.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';
import { LadderCellSvg } from './LadderCellSvg.tsx';

export const LadderCanvas: React.FC = () => {
  const {
    program,
    activeSampleId,
    tutorialMode,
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

  const [editingCommentRung, setEditingCommentRung] = useState<number | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const t = getTranslations(language);
  const isSim = mode === 'simulator' || mode === 'sim-edit';
  const canEdit = mode !== 'simulator';

  const guideTarget =
    canEdit && tutorialMode === 'practice'
      ? getTutorialForLesson(activeSampleId).steps.find((s) => !s.verify(program))?.target
      : undefined;

  const handleCellTap = (rungIndex: number, row: number, col: number) => {
    const cell = program.rungs[rungIndex]?.rows[row]?.[col];

    if (canEdit) {
      // Single tap selects cell and syncs docked KV Touch Keypad (ZERO OS keyboard!)
      selectCell(rungIndex, row, col);
      return;
    }

    // In Simulator mode, tapping a contact/coil with R/MR toggles or cycles Force!
    selectCell(rungIndex, row, col);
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

  const openCommentEditor = (rungIdx: number, current: string) => {
    setEditingCommentRung(rungIdx);
    setCommentDraft(current);
  };

  const saveCommentEditor = (rungIdx: number) => {
    setRungComment(rungIdx, commentDraft);
    setEditingCommentRung(null);
  };

  return (
    <div className="flex-1 overflow-auto ladder-scroll bg-[#DCE3EE] p-1.5 sm:p-2.5">
      {/* Continuous KV STUDIO Style Ladder Worksheet */}
      <div className="bg-white border border-slate-300 shadow-xs overflow-hidden">
        {program.rungs.map((rung, rungIdx) => {
          const rungDiags = compileResult.diagnostics.filter((d) => d.rungIndex === rungIdx);
          const hasError = rungDiags.some((d) => d.severity === 'error');
          const hasWarn = rungDiags.some((d) => d.severity === 'warning');
          const flow = simSnapshot.powerFlows[rungIdx];
          const isSelectedRung = selection.rungIndex === rungIdx;
          const isEditingThisComment = editingCommentRung === rungIdx;

          return (
            <div
              key={rung.id}
              className={`border-b border-slate-200 last:border-b-0 ${
                hasError
                  ? 'bg-red-50/20'
                  : hasWarn
                    ? 'bg-amber-50/20'
                    : ''
              }`}
            >
              {/* KV STUDIO Comment Band (#EEF4FC) */}
              <div
                className={`flex items-center justify-between gap-2 px-2.5 py-1 border-b border-[#D7E2F0] ${
                  isSelectedRung ? 'bg-[#E2ECFA]' : 'bg-[#EEF4FC]'
                }`}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-[#00449E] text-white font-plc font-bold text-[10px] shrink-0">
                    {String(rungIdx + 1).padStart(4, '0')}
                  </span>

                  {isEditingThisComment ? (
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                      <input
                        type="text"
                        autoFocus
                        value={commentDraft}
                        onChange={(e) => setCommentDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveCommentEditor(rungIdx);
                          if (e.key === 'Escape') setEditingCommentRung(null);
                        }}
                        placeholder={t.rungCommentPlaceholder}
                        className="flex-1 h-6 px-2 rounded bg-white border border-[#00449E] text-xs text-slate-800 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => saveCommentEditor(rungIdx)}
                        className="h-6 px-2 rounded bg-emerald-600 text-white text-[10px] font-bold inline-flex items-center cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCommentRung(null)}
                        className="h-6 px-1.5 rounded bg-slate-200 text-slate-700 text-[10px] inline-flex items-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <span
                        className={`text-xs font-medium truncate ${
                          rung.comment ? 'text-slate-700' : 'text-slate-400 italic'
                        }`}
                      >
                        {rung.comment || (language === 'th' ? 'ไม่มีคำอธิบาย Rung' : 'No rung comment')}
                      </span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openCommentEditor(rungIdx, rung.comment)}
                          title={t.rungCommentPlaceholder}
                          className="p-1 rounded text-slate-400 hover:text-[#00449E] hover:bg-white/80 cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {rungDiags.length > 0 && (
                    <span
                      title={rungDiags.map((d) => d.message).join('\n')}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-plc font-bold inline-flex items-center gap-1 ${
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
                        className="h-6 px-1.5 inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white text-[10px] font-plc font-bold text-slate-700 hover:bg-blue-50 hover:text-[#00449E] cursor-pointer"
                      >
                        <GitBranchPlus className="w-3 h-3" />
                        <span className="hidden sm:inline">OR+</span>
                      </button>
                      {rung.rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeBranchRow(rungIdx, rung.rows.length - 1)}
                          title={t.removeBranch}
                          className="h-6 px-1.5 inline-flex items-center rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => addRung(rungIdx)}
                        title={t.addRung}
                        className="h-6 px-1.5 inline-flex items-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      {program.rungs.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteRung(rungIdx)}
                          title={t.deleteRung}
                          className="h-6 px-1.5 inline-flex items-center rounded border border-slate-300 bg-white text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Seamless Worksheet Body: Gutter + Continuous Power Rails + 10-Col Grid */}
              <div className="flex items-stretch">
                {/* Left Step Number Gutter */}
                <div
                  className={`w-10 sm:w-12 shrink-0 border-r border-slate-300 flex flex-col items-center justify-center font-plc text-[10px] font-bold select-none ${
                    isSelectedRung
                      ? 'bg-[#DBEAFE]/70 text-[#00449E]'
                      : 'bg-[#F4F6FA] text-slate-500'
                  }`}
                >
                  <span>{String(rungIdx + 1).padStart(4, '0')}</span>
                </div>

                {/* Horizontally safe Ladder Schematic Region */}
                <div className="flex-1 overflow-x-auto ladder-scroll px-1.5 py-1.5">
                  <div className="min-w-[700px] flex items-stretch">
                    {/* Continuous Left Power Rail */}
                    <div
                      className={`w-1.5 shrink-0 border-r-[3px] ${
                        isSim && simSnapshot.runState === 'RUN'
                          ? 'border-r-[#009944]'
                          : 'border-r-[#1E293B]'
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
                            const opNorm =
                              cell.operand && !isUnassignedOperand(cell.operand)
                                ? parseOperand(cell.operand).normalized || cell.operand
                                : undefined;
                            const comment = opNorm ? program.comments[opNorm] : undefined;
                            const timerState = opNorm ? simSnapshot.timers[opNorm] : undefined;
                            const counterState = opNorm ? simSnapshot.counters[opNorm] : undefined;
                            const isForced = opNorm ? opNorm in simSnapshot.forcedBits : false;
                            const forcedValue = opNorm ? simSnapshot.forcedBits[opNorm] : undefined;

                            const hasNextRow = rowIdx < rung.rows.length - 1;
                            const vertOn = Boolean(rung.verticals[rowIdx]?.[colIdx]);
                            const vertHot = Boolean(flow?.verticalActive[rowIdx]?.[colIdx]);
                            const isOutputCol = colIdx === RUNG_COLS - 1;
                            const isGuideTarget = Boolean(
                              guideTarget &&
                                guideTarget.rungIndex === rungIdx &&
                                guideTarget.row === rowIdx &&
                                guideTarget.col === colIdx,
                            );

                            const cellDiag = rungDiags.find(
                              (d) => d.row === rowIdx && d.col === colIdx,
                            );

                            return (
                              <div key={colIdx} className="relative flex flex-col">
                                <button
                                  type="button"
                                  onClick={() => handleCellTap(rungIdx, rowIdx, colIdx)}
                                  title={
                                    isSim && opNorm
                                      ? `${opNorm} (Tap to toggle / force)`
                                      : getInstructionSpec(cell.kind)?.syntax ?? 'Empty Cell'
                                  }
                                  className={`relative h-[68px] w-full flex items-center justify-center border-r border-slate-100 last:border-r-0 transition cursor-pointer ${
                                    isSel && isGuideTarget
                                      ? 'bg-amber-50/80 ring-2 ring-inset ring-[#0052CC] z-10'
                                      : isSel
                                        ? 'bg-[#DBEAFE]/65 ring-2 ring-inset ring-[#0052CC] z-10'
                                        : isGuideTarget
                                          ? 'bg-amber-50/75 ring-2 ring-inset ring-dashed ring-amber-500 animate-pulse z-10'
                                          : cellDiag?.severity === 'error'
                                            ? 'bg-red-50/75'
                                            : isOutputCol
                                              ? 'bg-slate-50/40 hover:bg-blue-50/40'
                                              : 'hover:bg-slate-50'
                                  }`}
                                >
                                  {isGuideTarget && cell.kind === 'empty' && (
                                    <span className="absolute top-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-sans text-[9px] font-bold whitespace-nowrap pointer-events-none shadow-2xs">
                                      {language === 'th' ? 'ใส่ตรงนี้' : 'Here'}
                                    </span>
                                  )}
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

                                {hasNextRow && colIdx > 0 && (
                                  <button
                                    type="button"
                                    disabled={!canEdit}
                                    aria-label={`Toggle vertical OR branch row ${rowIdx + 1} column ${colIdx}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleVerticalLink(rungIdx, rowIdx, colIdx);
                                    }}
                                    style={{ left: '-12px', top: '34px', height: '68px' }}
                                    className={`absolute w-6 z-20 flex items-center justify-center group ${
                                      canEdit ? 'cursor-pointer' : 'pointer-events-none'
                                    }`}
                                  >
                                    <span
                                      className={`h-full transition-all ${
                                        vertOn
                                          ? isSim && vertHot
                                            ? 'w-[3px] bg-[#009944]'
                                            : 'w-[2.5px] bg-[#1E293B]'
                                          : canEdit
                                            ? 'w-px border-l border-dashed border-slate-300 opacity-30 group-hover:opacity-100 group-hover:border-[#00449E]'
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

                    {/* Continuous Right Power Rail */}
                    <div
                      className={`w-1.5 shrink-0 border-l-[3px] ${
                        isSim && simSnapshot.runState === 'RUN'
                          ? 'border-l-[#009944]'
                          : 'border-l-[#1E293B]'
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 pb-3">
          <button
            type="button"
            onClick={() => addRung(program.rungs.length - 1)}
            className="h-9 px-3.5 rounded-lg bg-white border border-slate-300 hover:border-[#00449E] text-xs font-bold text-[#00449E] inline-flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.addRung}</span>
          </button>
          <span className="text-[11px] text-slate-600">{t.toggleVertHelp}</span>
        </div>
      )}
    </div>
  );
};
