import React from 'react';
import {
  Activity,
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  Grid2x2,
  Keyboard,
  ToggleRight,
} from 'lucide-react';
import { SAMPLE_LESSONS } from '../data/samples.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore, type MonitorTab } from '../store/usePlcStore.ts';
import { BatchMonitor } from './BatchMonitor.tsx';
import { KvKeypadDeck } from './KvKeypadDeck.tsx';
import { OutputPanel } from './OutputPanel.tsx';
import { TimingChartMonitor } from './TimingChartMonitor.tsx';
import { VirtualIoPanel } from './VirtualIoPanel.tsx';
import { WatchMonitor } from './WatchMonitor.tsx';

export const MonitorDock: React.FC = () => {
  const {
    mode,
    bottomTab,
    bottomOpen,
    setBottomTab,
    setBottomOpen,
    language,
    compileResult,
    activeSampleId,
  } = usePlcStore();

  const t = getTranslations(language);
  const activeLesson = SAMPLE_LESSONS.find((l) => l.id === activeSampleId);

  const tabs: { id: MonitorTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    ...(mode !== 'simulator'
      ? [{ id: 'keypad' as const, label: t.tabKeypad, icon: <Keyboard className="w-3.5 h-3.5" /> }]
      : []),
    { id: 'io', label: t.tabIo, icon: <ToggleRight className="w-3.5 h-3.5" /> },
    { id: 'watch', label: t.tabWatch, icon: <Eye className="w-3.5 h-3.5" /> },
    { id: 'batch', label: t.tabBatch, icon: <Grid2x2 className="w-3.5 h-3.5" /> },
    { id: 'chart', label: t.tabChart, icon: <Activity className="w-3.5 h-3.5" /> },
    {
      id: 'output',
      label: t.tabOutput,
      icon: <AlertCircle className="w-3.5 h-3.5" />,
      badge: compileResult.errorCount + compileResult.warningCount,
    },
    { id: 'guide', label: t.tabGuide, icon: <BookOpen className="w-3.5 h-3.5" /> },
  ];

  return (
    <section className="shrink-0 bg-[#F0F2F5] border-t border-slate-300 z-20">
      {/* Tab Strip */}
      <div className="flex items-center justify-between gap-2 px-2 py-1 bg-slate-100 border-b border-slate-200 overflow-x-auto ladder-scroll">
        <div className="flex items-center gap-1 shrink-0">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setBottomTab(item.id)}
              className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                bottomOpen && bottomTab === item.id
                  ? 'bg-[#00449E] text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`px-1.5 rounded-full font-plc text-[10px] font-bold ${
                    compileResult.errorCount > 0
                      ? 'bg-red-500 text-white'
                      : 'bg-amber-400 text-slate-900'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setBottomOpen(!bottomOpen)}
          title={bottomOpen ? t.hidePanel : t.showPanel}
          className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 cursor-pointer"
        >
          {bottomOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{bottomOpen ? t.hidePanel : t.showPanel}</span>
        </button>
      </div>

      {/* Active Monitor / Keypad Content */}
      {bottomOpen && (
        <div
          className={`overflow-y-auto ladder-scroll bg-slate-50 ${
            bottomTab === 'keypad' ? 'max-h-[340px]' : 'max-h-[260px]'
          }`}
        >
          {bottomTab === 'keypad' && mode !== 'simulator' && <KvKeypadDeck />}
          {bottomTab === 'io' && <VirtualIoPanel />}
          {bottomTab === 'watch' && <WatchMonitor />}
          {bottomTab === 'batch' && <BatchMonitor />}
          {bottomTab === 'chart' && <TimingChartMonitor />}
          {bottomTab === 'output' && <OutputPanel />}
          {bottomTab === 'guide' && (
            <div className="p-3 sm:p-4 max-w-4xl space-y-2 text-xs text-slate-700">
              {activeLesson ? (
                <>
                  <div className="font-bold text-sm text-[#00449E]">
                    {language === 'th' ? activeLesson.titleTh : activeLesson.titleEn}
                  </div>
                  <p>{language === 'th' ? activeLesson.summaryTh : activeLesson.summaryEn}</p>
                  <ol className="list-decimal list-inside space-y-1 bg-white p-3 rounded-xl border border-slate-200">
                    {(language === 'th' ? activeLesson.stepsTh : activeLesson.stepsEn).map(
                      (step, i) => (
                        <li key={i} className="leading-relaxed">
                          {step}
                        </li>
                      ),
                    )}
                  </ol>
                </>
              ) : (
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  {language === 'th'
                    ? 'เลือกบทเรียนจากแถบซ้ายมือ หรือสร้างวงจรแลดเดอร์ใหม่แล้วกด Simulator -> RUN เพื่อทดสอบ!'
                    : 'Choose a lesson from the left sidebar or craft your own ladder program and hit Simulator -> RUN!'}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
