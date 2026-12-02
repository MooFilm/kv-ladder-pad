import React from 'react';
import { GitBranchPlus, Plus, Trash2, Wrench } from 'lucide-react';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

export const KvFunctionBar: React.FC = () => {
  const {
    mode,
    activeView,
    language,
    selection,
    entryKind,
    entryOrBranch,
    entryFunExpanded,
    startEntryCommand,
    setEntryFunExpanded,
    toggleVerticalAtSelection,
    clearSelectedCell,
    addRung,
  } = usePlcStore();

  const t = getTranslations(language);

  if (mode === 'simulator' || activeView !== 'ladder') return null;

  const isSelected = (kind: string, orBranch = false) =>
    !entryFunExpanded && entryKind === kind && entryOrBranch === orBranch;

  const btnCls = (active: boolean, extra = '') =>
    `h-9 px-2 rounded-md border inline-flex items-center gap-1.5 text-[11px] font-plc font-bold transition shrink-0 cursor-pointer active:scale-95 ${
      active
        ? 'bg-[#00449E] border-[#00449E] text-white shadow-2xs'
        : 'bg-white border-slate-300 text-slate-700 hover:bg-blue-50/70 hover:border-[#00449E]'
    } ${extra}`;

  return (
    <div className="shrink-0 bg-[#F4F6FA] border-b border-slate-300 px-2 py-1 flex items-center gap-1 overflow-x-auto ladder-scroll z-20">
      <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded bg-slate-200/80 text-[10px] font-plc font-bold text-slate-600 shrink-0">
        R{selection.rungIndex + 1}·C{selection.col + 1}
      </span>

      {/* F5 LD Contact */}
      <button
        type="button"
        onClick={() => startEntryCommand('contact_no', { orBranch: false })}
        className={btnCls(isSelected('contact_no', false))}
        title="LD Contact (F5)"
      >
        <span className="text-[9px] px-1 rounded bg-slate-200/80 text-slate-700">F5</span>
        <span>-| |-</span>
      </button>

      {/* F6 LDB Contact */}
      <button
        type="button"
        onClick={() => startEntryCommand('contact_nc', { orBranch: false })}
        className={btnCls(isSelected('contact_nc', false))}
        title="LDB NC Contact (F6)"
      >
        <span className="text-[9px] px-1 rounded bg-slate-200/80 text-slate-700">F6</span>
        <span>-|/|-</span>
      </button>

      {/* Shift+F5 OR NO Branch */}
      <button
        type="button"
        onClick={() => startEntryCommand('contact_no', { orBranch: true })}
        className={btnCls(isSelected('contact_no', true))}
        title="OR Branch NO Contact (Shift+F5)"
      >
        <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-800">sF5</span>
        <span>OR -| |-</span>
      </button>

      {/* Shift+F6 OR NC Branch */}
      <button
        type="button"
        onClick={() => startEntryCommand('contact_nc', { orBranch: true })}
        className={btnCls(isSelected('contact_nc', true))}
        title="OR Branch NC Contact (Shift+F6)"
      >
        <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-800">sF6</span>
        <span>OR -|/|-</span>
      </button>

      <div className="h-5 w-px bg-slate-300 mx-0.5 shrink-0" />

      {/* F7 OUT Coil */}
      <button
        type="button"
        onClick={() => startEntryCommand('coil_out', { orBranch: false })}
        className={btnCls(isSelected('coil_out', false))}
        title="OUT Coil (F7)"
      >
        <span className="text-[9px] px-1 rounded bg-slate-200/80 text-slate-700">F7</span>
        <span>-( )-</span>
      </button>

      <button
        type="button"
        onClick={() => startEntryCommand('coil_set', { orBranch: false })}
        className={btnCls(isSelected('coil_set', false))}
        title="SET Latch Coil"
      >
        <span>-(S)-</span>
      </button>

      <button
        type="button"
        onClick={() => startEntryCommand('coil_res', { orBranch: false })}
        className={btnCls(isSelected('coil_res', false))}
        title="RES Reset Coil"
      >
        <span>-(R)-</span>
      </button>

      <button
        type="button"
        onClick={() => startEntryCommand('tmr', { orBranch: false })}
        className={btnCls(isSelected('tmr', false))}
        title="TMR Countdown Timer (100ms)"
      >
        <span>[TMR]</span>
      </button>

      <button
        type="button"
        onClick={() => startEntryCommand('cnt', { orBranch: false })}
        className={btnCls(isSelected('cnt', false))}
        title="Counter C"
      >
        <span>[C]</span>
      </button>

      {/* F8 FUN Expanded Drawer */}
      <button
        type="button"
        onClick={() => setEntryFunExpanded(!entryFunExpanded)}
        className={btnCls(entryFunExpanded)}
        title="Applied Instructions FUN (F8)"
      >
        <span className="text-[9px] px-1 rounded bg-slate-200/80 text-slate-700">F8</span>
        <Wrench className="w-3 h-3" />
        <span>FUN</span>
      </button>

      <div className="h-5 w-px bg-slate-300 mx-0.5 shrink-0" />

      {/* F9 Horizontal Wire */}
      <button
        type="button"
        onClick={() => startEntryCommand('hline')}
        className={btnCls(false)}
        title="Horizontal Wire (F9)"
      >
        <span className="text-[9px] px-1 rounded bg-slate-200/80 text-slate-700">F9</span>
        <span>──</span>
      </button>

      {/* Shift+F9 Vertical Wire */}
      <button
        type="button"
        onClick={toggleVerticalAtSelection}
        className={btnCls(false)}
        title="Toggle Vertical Branch Link (Shift+F9)"
      >
        <span className="text-[9px] px-1 rounded bg-amber-100 text-amber-800">sF9</span>
        <GitBranchPlus className="w-3.5 h-3.5" />
        <span>│</span>
      </button>

      <button
        type="button"
        onClick={clearSelectedCell}
        title={t.clearCellBtn}
        className="h-9 px-2 rounded-md border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 text-[11px] font-plc font-bold shrink-0 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>DEL</span>
      </button>

      <button
        type="button"
        onClick={() => addRung(selection.rungIndex)}
        title={t.addRung}
        className="h-9 px-2.5 rounded-md border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 inline-flex items-center gap-1 text-[11px] font-plc font-bold shrink-0 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Rung</span>
      </button>
    </div>
  );
};
