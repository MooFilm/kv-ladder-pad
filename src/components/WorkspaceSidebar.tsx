import React, { useState } from 'react';
import { BookOpen, Cpu, Grid, X } from 'lucide-react';
import { INSTRUCTIONS_CATALOG } from '../core/devices.ts';
import { SPECIAL_CM_REGISTERS, SPECIAL_RELAYS } from '../core/plcModels.ts';
import type { InstructionSpec } from '../core/types.ts';
import { SAMPLE_LESSONS } from '../data/samples.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

export const WorkspaceSidebar: React.FC = () => {
  const [tab, setTab] = useState<'samples' | 'palette' | 'special'>('samples');
  const {
    sidebarOpen,
    setSidebarOpen,
    activeSampleId,
    loadSample,
    language,
    mode,
    setCellAtSelection,
    setOperandModalOpen,
    simSnapshot,
  } = usePlcStore();

  const t = getTranslations(language);

  if (!sidebarOpen) return null;

  const handlePaletteInsert = (spec: InstructionSpec) => {
    if (mode === 'simulator') return;
    if (spec.arity === 0) {
      setCellAtSelection({ kind: spec.kind });
      return;
    }
    const defaults: Record<string, { op1: string; op2?: string; op3?: string }> = {
      contact_no: { op1: 'R000' },
      contact_nc: { op1: 'R001' },
      contact_p: { op1: 'R000' },
      contact_f: { op1: 'R000' },
      cmp_eq: { op1: 'DM0000', op2: '#0' },
      cmp_ne: { op1: 'DM0000', op2: '#0' },
      cmp_lt: { op1: 'DM0000', op2: '#10' },
      cmp_le: { op1: 'DM0000', op2: '#10' },
      cmp_gt: { op1: 'DM0000', op2: '#0' },
      cmp_ge: { op1: 'C000', op2: '#5' },
      coil_out: { op1: 'R500' },
      coil_oub: { op1: 'R501' },
      coil_set: { op1: 'MR000' },
      coil_res: { op1: 'MR000' },
      coil_difu: { op1: 'MR010' },
      coil_difd: { op1: 'MR011' },
      tmr: { op1: 'T000', op2: '#50' },
      tmh: { op1: 'T001', op2: '#100' },
      tms: { op1: 'T002', op2: '#250' },
      cnt: { op1: 'C000', op2: '#5' },
      mov: { op1: '#0', op2: 'DM0000' },
      fmov: { op1: '#0', op2: 'DM0000', op3: '#4' },
      add: { op1: 'DM0000', op2: '#1', op3: 'DM0002' },
      sub: { op1: 'DM0000', op2: '#1', op3: 'DM0002' },
      mul: { op1: 'DM0000', op2: '#10', op3: 'DM0002' },
      div: { op1: 'DM0000', op2: '#2', op3: 'DM0002' },
      inc: { op1: 'DM0000' },
      dec: { op1: 'DM0000' },
      cmp: { op1: 'DM0000', op2: '#10' },
    };
    const d = defaults[spec.kind];
    setCellAtSelection({
      kind: spec.kind,
      operand: d?.op1,
      operand2: d?.op2,
      operand3: d?.op3,
    });
    setOperandModalOpen(true);
  };

  return (
    <>
      {/* Backdrop on mobile/tablet overlay */}
      <div
        onClick={() => setSidebarOpen(false)}
        className="fixed inset-0 bg-slate-900/30 z-30 lg:hidden"
      />
      <aside className="fixed lg:static inset-y-0 left-0 z-40 w-72 bg-white border-r border-slate-300 flex flex-col shrink-0 shadow-lg lg:shadow-none">
        <div className="flex items-center justify-between px-2.5 py-2 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-1 bg-slate-200/80 p-0.5 rounded-lg flex-1">
            <button
              type="button"
              onClick={() => setTab('samples')}
              className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                tab === 'samples' ? 'bg-white text-[#00449E] shadow-xs' : 'text-slate-600'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{language === 'th' ? 'บทเรียน' : 'Lessons'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('palette')}
              className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                tab === 'palette' ? 'bg-white text-[#00449E] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>{language === 'th' ? 'คำสั่ง' : 'Palette'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('special')}
              className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                tab === 'special' ? 'bg-white text-[#00449E] shadow-xs' : 'text-slate-600'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>CR/CM</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden ml-1.5 p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto ladder-scroll p-2.5 space-y-2.5">
          {tab === 'samples' && (
            <>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                {t.samplesHeading}
              </div>
              <div className="space-y-2">
                {SAMPLE_LESSONS.map((lesson) => {
                  const active = activeSampleId === lesson.id;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => {
                        loadSample(lesson.id);
                        if (window.innerWidth < 1024) setSidebarOpen(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                        active
                          ? 'bg-[#00449E]/8 border-[#00449E] shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-[10px] font-bold text-[#00449E]">
                        {language === 'th' ? lesson.levelTh : lesson.levelEn}
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-0.5 leading-snug">
                        {language === 'th' ? lesson.titleTh : lesson.titleEn}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                        {language === 'th' ? lesson.summaryTh : lesson.summaryEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'palette' && (
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                {t.paletteHeading}
              </div>
              {mode === 'simulator' && (
                <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                  {language === 'th'
                    ? 'สลับเป็น Edit หรือ Sim-Edit เพื่อวางคำสั่งลงบนตาราง'
                    : 'Switch to Edit or Sim-Edit to place instructions.'}
                </div>
              )}
              {(
                [
                  ['contact', language === 'th' ? 'หน้าสัมผัสและสายไฟ' : 'Contacts & Wires'],
                  ['coil', language === 'th' ? 'คอยล์เอาต์พุต' : 'Output Coils'],
                  ['timer_counter', language === 'th' ? 'ไทม์เมอร์และเคาน์เตอร์' : 'Timers & Counters'],
                  ['compare_inline', language === 'th' ? 'เปรียบเทียบบนสาย (Inline)' : 'Inline Compare'],
                  ['math_data', language === 'th' ? 'คำนวณและย้ายข้อมูล' : 'Data & Math'],
                  ['control', language === 'th' ? 'ควบคุมโปรแกรม' : 'Program Control'],
                ] as const
              ).map(([cat, title]) => {
                const list = INSTRUCTIONS_CATALOG.filter((s) => s.category === cat);
                return (
                  <div key={cat}>
                    <div className="text-[11px] font-semibold text-slate-500 mb-1.5 px-1">
                      {title}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {list.map((spec) => (
                        <button
                          key={spec.kind}
                          type="button"
                          disabled={mode === 'simulator'}
                          onClick={() => handlePaletteInsert(spec)}
                          title={language === 'th' ? spec.descTh : spec.descEn}
                          className="text-left px-2 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#00449E] hover:bg-blue-50/50 disabled:opacity-50 transition cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-plc font-bold text-xs text-[#00449E]">
                              {spec.mnemonic}
                            </span>
                            {spec.shortcut && (
                              <span className="text-[9px] font-plc bg-slate-100 text-slate-500 px-1 rounded">
                                {spec.shortcut}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-600 truncate mt-0.5">
                            {language === 'th' ? spec.labelTh : spec.labelEn}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'special' && (
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                {t.specialHeading}
              </div>
              <div className="space-y-1">
                {SPECIAL_RELAYS.map((cr) => {
                  const on = Boolean(simSnapshot.bits[cr.address]);
                  return (
                    <div
                      key={cr.address}
                      className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70"
                    >
                      <div className="min-w-0">
                        <div className="font-plc font-bold text-[11px] text-slate-800">
                          {cr.address}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {language === 'th' ? cr.labelTh : cr.labelEn}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 rounded font-plc text-[10px] font-bold ${
                          on ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {on ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 pt-1">
                CM RTC & Scan Data
              </div>
              <div className="space-y-1">
                {SPECIAL_CM_REGISTERS.map((cm) => {
                  const val = simSnapshot.words[cm.address] ?? 0;
                  return (
                    <div
                      key={cm.address}
                      className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      <div className="min-w-0">
                        <div className="font-plc font-bold text-[11px] text-[#00449E]">
                          {cm.address}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {language === 'th' ? cm.labelTh : cm.labelEn}
                        </div>
                      </div>
                      <span className="shrink-0 font-plc text-xs font-bold text-slate-800">
                        {val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
