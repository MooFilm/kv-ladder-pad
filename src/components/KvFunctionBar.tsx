import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getTutorialForLesson, type GuidedToolId } from '../data/tutorials.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

function SymbolIcon({ id, active }: { id: string; active?: boolean }) {
  const stroke = active ? '#ffffff' : '#0f172a';
  const accent = active ? '#fde68a' : '#00449E';

  switch (id) {
    case 'F5':
      return (
        <svg viewBox="0 0 36 20" className="w-8 h-4">
          <line x1="0" y1="10" x2="12" y2="10" stroke={stroke} strokeWidth="2" />
          <line x1="24" y1="10" x2="36" y2="10" stroke={stroke} strokeWidth="2" />
          <line x1="12" y1="3" x2="12" y2="17" stroke={accent} strokeWidth="2.4" />
          <line x1="24" y1="3" x2="24" y2="17" stroke={accent} strokeWidth="2.4" />
        </svg>
      );
    case 'F6':
      return (
        <svg viewBox="0 0 36 20" className="w-8 h-4">
          <line x1="0" y1="10" x2="12" y2="10" stroke={stroke} strokeWidth="2" />
          <line x1="24" y1="10" x2="36" y2="10" stroke={stroke} strokeWidth="2" />
          <line x1="12" y1="3" x2="12" y2="17" stroke={accent} strokeWidth="2.4" />
          <line x1="24" y1="3" x2="24" y2="17" stroke={accent} strokeWidth="2.4" />
          <line x1="25" y1="3" x2="11" y2="17" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'sF5':
      return (
        <svg viewBox="0 0 36 22" className="w-8 h-4">
          <line x1="2" y1="3" x2="2" y2="14" stroke={stroke} strokeWidth="2" />
          <line x1="34" y1="3" x2="34" y2="14" stroke={stroke} strokeWidth="2" />
          <line x1="2" y1="14" x2="13" y2="14" stroke={stroke} strokeWidth="2" />
          <line x1="23" y1="14" x2="34" y2="14" stroke={stroke} strokeWidth="2" />
          <line x1="13" y1="8" x2="13" y2="20" stroke={accent} strokeWidth="2.3" />
          <line x1="23" y1="8" x2="23" y2="20" stroke={accent} strokeWidth="2.3" />
        </svg>
      );
    case 'sF6':
      return (
        <svg viewBox="0 0 36 22" className="w-8 h-4">
          <line x1="2" y1="3" x2="2" y2="14" stroke={stroke} strokeWidth="2" />
          <line x1="34" y1="3" x2="34" y2="14" stroke={stroke} strokeWidth="2" />
          <line x1="2" y1="14" x2="13" y2="14" stroke={stroke} strokeWidth="2" />
          <line x1="23" y1="14" x2="34" y2="14" stroke={stroke} strokeWidth="2" />
          <line x1="13" y1="8" x2="13" y2="20" stroke={accent} strokeWidth="2.3" />
          <line x1="23" y1="8" x2="23" y2="20" stroke={accent} strokeWidth="2.3" />
          <line x1="24" y1="8" x2="12" y2="20" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'F7':
    case 'SET':
    case 'RES':
      return (
        <svg viewBox="0 0 36 20" className="w-8 h-4">
          <line x1="0" y1="10" x2="10" y2="10" stroke={stroke} strokeWidth="2" />
          <line x1="26" y1="10" x2="36" y2="10" stroke={stroke} strokeWidth="2" />
          <path d="M 13 3 A 8 8 0 0 0 13 17" stroke={accent} strokeWidth="2.3" fill="none" />
          <path d="M 23 3 A 8 8 0 0 1 23 17" stroke={accent} strokeWidth="2.3" fill="none" />
          {id !== 'F7' && (
            <text x="18" y="13.5" textAnchor="middle" fill={accent} className="font-plc text-[10px] font-bold">
              {id === 'SET' ? 'S' : 'R'}
            </text>
          )}
        </svg>
      );
    case 'TMR':
    case 'CNT':
    case 'F8':
      return (
        <svg viewBox="0 0 36 20" className="w-8 h-4">
          <line x1="0" y1="10" x2="5" y2="10" stroke={stroke} strokeWidth="2" />
          <line x1="31" y1="10" x2="36" y2="10" stroke={stroke} strokeWidth="2" />
          <rect x="5" y="2" width="26" height="16" rx="2.5" fill="none" stroke={accent} strokeWidth="2" />
          <text x="18" y="13.5" textAnchor="middle" fill={accent} className="font-plc text-[9px] font-bold">
            {id === 'TMR' ? 'TMR' : id === 'CNT' ? 'C' : 'FUN'}
          </text>
        </svg>
      );
    case 'F9':
      return (
        <svg viewBox="0 0 36 20" className="w-8 h-4">
          <line x1="2" y1="10" x2="34" y2="10" stroke={accent} strokeWidth="2.5" />
        </svg>
      );
    case 'sF9':
      return (
        <svg viewBox="0 0 36 20" className="w-8 h-4">
          <line x1="6" y1="5" x2="30" y2="5" stroke={stroke} strokeWidth="2" />
          <line x1="18" y1="5" x2="18" y2="19" stroke={accent} strokeWidth="2.6" />
        </svg>
      );
    default:
      return null;
  }
}

export const KvFunctionBar: React.FC = () => {
  const {
    program,
    mode,
    activeView,
    activeSampleId,
    tutorialMode,
    language,
    selection,
    entryKind,
    entryFunExpanded,
    startEntryCommand,
    setEntryFunExpanded,
    toggleVerticalAtSelection,
    clearSelectedCell,
    addRung,
  } = usePlcStore();

  const t = getTranslations(language);

  if (mode === 'simulator' || activeView !== 'ladder') return null;

  let guideTool: GuidedToolId | undefined;
  if (tutorialMode === 'practice') {
    const tut = getTutorialForLesson(activeSampleId);
    const activeStep = tut.steps.find((s) => !s.verify(program));
    guideTool = activeStep?.highlightTool;
  }

  const tools: {
    id: string;
    keycap?: string;
    labelTh: string;
    labelEn: string;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'F5',
      keycap: 'F5',
      labelTh: 'เปิด A',
      labelEn: 'NO',
      active: !entryFunExpanded && entryKind === 'contact_no',
      onClick: () => startEntryCommand('contact_no', { orBranch: false }),
    },
    {
      id: 'F6',
      keycap: 'F6',
      labelTh: 'ปิด B',
      labelEn: 'NC',
      active: !entryFunExpanded && entryKind === 'contact_nc',
      onClick: () => startEntryCommand('contact_nc', { orBranch: false }),
    },
    {
      id: 'sF5',
      keycap: 'sF5',
      labelTh: 'ขนาน A',
      labelEn: 'OR A',
      active: false,
      onClick: () => startEntryCommand('contact_no', { orBranch: true }),
    },
    {
      id: 'sF6',
      keycap: 'sF6',
      labelTh: 'ขนาน B',
      labelEn: 'OR B',
      active: false,
      onClick: () => startEntryCommand('contact_nc', { orBranch: true }),
    },
    {
      id: 'F7',
      keycap: 'F7',
      labelTh: 'คอยล์',
      labelEn: 'OUT',
      active: !entryFunExpanded && entryKind === 'coil_out',
      onClick: () => startEntryCommand('coil_out', { orBranch: false }),
    },
    {
      id: 'SET',
      labelTh: 'ค้าง S',
      labelEn: 'SET',
      active: !entryFunExpanded && entryKind === 'coil_set',
      onClick: () => startEntryCommand('coil_set', { orBranch: false }),
    },
    {
      id: 'RES',
      labelTh: 'ล้าง R',
      labelEn: 'RES',
      active: !entryFunExpanded && entryKind === 'coil_res',
      onClick: () => startEntryCommand('coil_res', { orBranch: false }),
    },
    {
      id: 'TMR',
      labelTh: 'เวลา',
      labelEn: 'TMR',
      active: !entryFunExpanded && entryKind === 'tmr',
      onClick: () => startEntryCommand('tmr', { orBranch: false }),
    },
    {
      id: 'CNT',
      labelTh: 'นับ C',
      labelEn: 'CNT',
      active: !entryFunExpanded && entryKind === 'cnt',
      onClick: () => startEntryCommand('cnt', { orBranch: false }),
    },
    {
      id: 'F8',
      keycap: 'F8',
      labelTh: 'คำสั่ง',
      labelEn: 'FUN',
      active: entryFunExpanded,
      onClick: () => setEntryFunExpanded(!entryFunExpanded),
    },
    {
      id: 'F9',
      keycap: 'F9',
      labelTh: 'เส้นต่อ',
      labelEn: 'Wire',
      active: false,
      onClick: () => startEntryCommand('hline'),
    },
    {
      id: 'sF9',
      keycap: 'sF9',
      labelTh: 'เส้นตั้ง',
      labelEn: 'Vert',
      active: false,
      onClick: toggleVerticalAtSelection,
    },
  ];

  return (
    <div className="shrink-0 bg-[#F4F6FA] border-b border-slate-300 px-2 py-1 flex items-center gap-1 overflow-x-auto ladder-scroll z-20">
      <span className="hidden xl:inline-flex items-center px-1.5 py-1 rounded bg-slate-200/80 text-[10px] font-plc font-bold text-slate-600 shrink-0">
        R{selection.rungIndex + 1}·C{selection.col + 1}
      </span>

      {tools.map((tool) => {
        const isGuided = guideTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            onClick={tool.onClick}
            data-tool-id={tool.id}
            className={`px-2 py-1 rounded-lg border flex flex-col items-center justify-center min-w-[54px] transition shrink-0 cursor-pointer active:scale-95 ${
              tool.active
                ? 'bg-[#00449E] border-[#00449E] text-white shadow-xs'
                : isGuided
                  ? 'bg-amber-50 border-amber-500 text-amber-950 ring-2 ring-amber-400 animate-pulse'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-blue-50/70 hover:border-[#00449E]'
            }`}
          >
            <SymbolIcon id={tool.id} active={tool.active} />
            <div className="flex items-center gap-0.5 mt-0.5 leading-none">
              {tool.keycap && (
                <span
                  className={`font-plc text-[9px] font-bold px-1 rounded ${
                    tool.active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tool.keycap}
                </span>
              )}
              <span className="text-[10px] font-semibold whitespace-nowrap">
                {language === 'th' ? tool.labelTh : tool.labelEn}
              </span>
            </div>
          </button>
        );
      })}

      <div className="h-8 w-px bg-slate-300 mx-0.5 shrink-0" />

      <button
        type="button"
        onClick={clearSelectedCell}
        title={t.clearCellBtn}
        className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 inline-flex flex-col items-center justify-center text-[10px] font-bold shrink-0 cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span className="mt-0.5">DEL</span>
      </button>

      <button
        type="button"
        onClick={() => addRung(selection.rungIndex)}
        title={t.addRung}
        className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 inline-flex flex-col items-center justify-center text-[10px] font-bold shrink-0 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span className="mt-0.5">Rung</span>
      </button>
    </div>
  );
};
