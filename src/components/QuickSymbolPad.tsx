import React from 'react';
import { Edit3, GitBranchPlus, Plus, Trash2 } from 'lucide-react';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

export const QuickSymbolPad: React.FC = () => {
  const {
    mode,
    activeView,
    selection,
    language,
    setCellAtSelection,
    clearSelectedCell,
    addBranchRow,
    addRung,
    setOperandModalOpen,
  } = usePlcStore();

  const t = getTranslations(language);

  if (mode === 'simulator' || activeView !== 'ladder') return null;

  const insertAndEdit = (
    kind: 'contact_no' | 'contact_nc' | 'coil_out' | 'coil_set' | 'coil_res' | 'tmr' | 'cnt' | 'hline',
  ) => {
    if (kind === 'hline') {
      setCellAtSelection({ kind: 'hline' });
      return;
    }
    const defaults: Record<string, { operand: string; operand2?: string }> = {
      contact_no: { operand: 'R000' },
      contact_nc: { operand: 'R001' },
      coil_out: { operand: 'R500' },
      coil_set: { operand: 'MR000' },
      coil_res: { operand: 'MR000' },
      tmr: { operand: 'T000', operand2: '#50' },
      cnt: { operand: 'C000', operand2: '#5' },
    };
    const d = defaults[kind];
    setCellAtSelection({ kind, operand: d.operand, operand2: d.operand2 });
    setOperandModalOpen(true);
  };

  return (
    <div className="shrink-0 bg-white border-t border-slate-300 px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto ladder-scroll z-20">
      <span className="hidden md:inline-block font-plc text-[10px] font-bold text-slate-400 px-1 shrink-0">
        R{selection.rungIndex + 1}·C{selection.col + 1}
      </span>

      <button
        type="button"
        onClick={() => insertAndEdit('contact_no')}
        className="h-10 min-w-[54px] px-2.5 rounded-lg bg-blue-50 border border-blue-200 font-plc text-xs font-bold text-[#00449E] shrink-0 active:scale-95 cursor-pointer"
      >
        -| |- LD
      </button>
      <button
        type="button"
        onClick={() => insertAndEdit('contact_nc')}
        className="h-10 min-w-[54px] px-2.5 rounded-lg bg-blue-50 border border-blue-200 font-plc text-xs font-bold text-[#00449E] shrink-0 active:scale-95 cursor-pointer"
      >
        -|/|- LDB
      </button>
      <button
        type="button"
        onClick={() => insertAndEdit('hline')}
        className="h-10 min-w-[48px] px-2.5 rounded-lg bg-slate-50 border border-slate-300 font-plc text-xs font-bold text-slate-700 shrink-0 active:scale-95 cursor-pointer"
      >
        ──
      </button>
      <button
        type="button"
        onClick={() => insertAndEdit('coil_out')}
        className="h-10 min-w-[56px] px-2.5 rounded-lg bg-amber-50 border border-amber-300 font-plc text-xs font-bold text-amber-800 shrink-0 active:scale-95 cursor-pointer"
      >
        -( )- OUT
      </button>
      <button
        type="button"
        onClick={() => insertAndEdit('coil_set')}
        className="h-10 px-2.5 rounded-lg bg-slate-50 border border-slate-300 font-plc text-xs font-bold text-slate-700 shrink-0 cursor-pointer"
      >
        SET
      </button>
      <button
        type="button"
        onClick={() => insertAndEdit('coil_res')}
        className="h-10 px-2.5 rounded-lg bg-slate-50 border border-slate-300 font-plc text-xs font-bold text-slate-700 shrink-0 cursor-pointer"
      >
        RES
      </button>
      <button
        type="button"
        onClick={() => insertAndEdit('tmr')}
        className="h-10 px-2.5 rounded-lg bg-emerald-50 border border-emerald-300 font-plc text-xs font-bold text-emerald-800 shrink-0 cursor-pointer"
      >
        TMR
      </button>
      <button
        type="button"
        onClick={() => insertAndEdit('cnt')}
        className="h-10 px-2.5 rounded-lg bg-emerald-50 border border-emerald-300 font-plc text-xs font-bold text-emerald-800 shrink-0 cursor-pointer"
      >
        CNT
      </button>

      <div className="h-6 w-px bg-slate-200 mx-0.5 shrink-0" />

      <button
        type="button"
        onClick={() => setOperandModalOpen(true)}
        className="h-10 px-3 rounded-lg bg-[#00449E] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
      >
        <Edit3 className="w-3.5 h-3.5" />
        <span>{t.openKeypad}</span>
      </button>

      <button
        type="button"
        onClick={() => addBranchRow(selection.rungIndex, selection.row)}
        title={t.addBranch}
        className="h-10 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
      >
        <GitBranchPlus className="w-3.5 h-3.5" />
        <span>OR</span>
      </button>

      <button
        type="button"
        onClick={() => addRung(selection.rungIndex)}
        title={t.addRung}
        className="h-10 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Rung</span>
      </button>

      <button
        type="button"
        onClick={clearSelectedCell}
        title={t.clearCellBtn}
        className="h-10 px-2.5 rounded-lg bg-white border border-rose-200 text-rose-600 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
