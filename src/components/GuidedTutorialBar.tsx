import React from 'react';
import { Award, CheckCircle2, Eye, GraduationCap, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import { SAMPLE_LESSONS } from '../data/samples.ts';
import { getTutorialForLesson } from '../data/tutorials.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

export const GuidedTutorialBar: React.FC = () => {
  const {
    program,
    mode,
    activeView,
    activeSampleId,
    tutorialMode,
    language,
    startGuidedPractice,
    setTutorialMode,
    applyTutorialHint,
    loadSample,
    setOperatingMode,
  } = usePlcStore();

  if (activeView !== 'ladder' || tutorialMode === 'hidden') return null;

  const lesson = SAMPLE_LESSONS.find((l) => l.id === activeSampleId) ?? SAMPLE_LESSONS[0];
  const tutorial = getTutorialForLesson(lesson.id);

  if (tutorialMode === 'banner') {
    if (mode === 'simulator') return null;
    return (
      <div className="shrink-0 bg-[#EEF4FC] border-b border-[#BFD4F2] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="px-2 py-0.5 rounded-md bg-[#00449E] text-white text-[10px] font-bold shrink-0">
            {language === 'th' ? lesson.levelTh : lesson.levelEn}
          </span>
          <span className="text-xs font-medium text-slate-700 truncate">
            {language === 'th'
              ? 'แตะช่องว่างบนแลดเดอร์ -> กดสัญลักษณ์ด้านบน (ถ้าลืมใส่แอดเดรสจะขึ้น ??? ไว้ให้แก้ทีหลัง)'
              : 'Tap an empty cell -> tap a symbol above (unassigned addresses display ??? cleanly)'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => startGuidedPractice(lesson.id)}
            className="h-7 px-2.5 rounded-lg bg-[#00449E] hover:bg-blue-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{language === 'th' ? 'ฝึกเขียนตามทีละขั้น' : 'Guided Practice'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTutorialMode('hidden')}
            aria-label="Hide guide banner"
            className="p-1 rounded text-slate-500 hover:bg-white/70 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // Practice mode
  const completedMask = tutorial.steps.map((s) => s.verify(program));
  const firstIncompleteIdx = completedMask.findIndex((done) => !done);
  const allDone = firstIncompleteIdx === -1;

  if (allDone) {
    return (
      <div className="shrink-0 bg-emerald-50 border-b border-emerald-300 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-emerald-600 shrink-0" />
          <div className="text-xs font-bold text-emerald-900">
            {language === 'th'
              ? `เขียนวงจรครบสมบูรณ์แล้ว! (${tutorial.steps.length}/${tutorial.steps.length} ขั้น)`
              : `Circuit Complete! (${tutorial.steps.length}/${tutorial.steps.length} steps)`}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {mode !== 'simulator' ? (
            <button
              type="button"
              onClick={() => setOperatingMode('simulator')}
              className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{language === 'th' ? 'จำลองวงจรนี้เลย (Simulator)' : 'Simulate Now'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOperatingMode('edit')}
              className="h-8 px-3 rounded-lg bg-white border border-emerald-400 text-emerald-800 text-xs font-bold cursor-pointer"
            >
              {language === 'th' ? 'กลับไปแก้ไข' : 'Back to Edit'}
            </button>
          )}
          <button
            type="button"
            onClick={() => startGuidedPractice(lesson.id)}
            className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{language === 'th' ? 'ฝึกซ้ำ' : 'Retry'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTutorialMode('banner')}
            className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-600 text-xs font-semibold cursor-pointer"
          >
            {language === 'th' ? 'ออก' : 'Exit'}
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'simulator') return null;

  const currentStep = tutorial.steps[firstIncompleteIdx];

  return (
    <div className="shrink-0 bg-amber-50/95 border-b border-amber-300 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
        <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-plc text-[11px] font-bold shrink-0">
          {language === 'th'
            ? `ขั้นที่ ${firstIncompleteIdx + 1}/${tutorial.steps.length}`
            : `Step ${firstIncompleteIdx + 1}/${tutorial.steps.length}`}
        </span>

        {/* Step progress pills */}
        <div className="hidden sm:flex items-center gap-1 shrink-0">
          {completedMask.map((done, i) => (
            <span
              key={i}
              className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[9px] font-plc font-bold ${
                done
                  ? 'bg-emerald-500 text-white'
                  : i === firstIncompleteIdx
                    ? 'bg-amber-500 text-slate-950 ring-2 ring-amber-300'
                    : 'bg-white border border-amber-300 text-slate-400'
              }`}
            >
              {done ? <CheckCircle2 className="w-3 h-3" /> : i + 1}
            </span>
          ))}
        </div>

        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-900 truncate">
            {language === 'th' ? currentStep.titleTh : currentStep.titleEn}
          </div>
          <div className="text-[11px] text-amber-950 font-medium truncate">
            {language === 'th' ? currentStep.instructionTh : currentStep.instructionEn}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => applyTutorialHint(firstIncompleteIdx)}
          className="h-8 px-2.5 rounded-lg bg-[#00449E] hover:bg-blue-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{language === 'th' ? 'ทำให้ดูขั้นนี้' : 'Show Step'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            loadSample(lesson.id);
            setTutorialMode('banner');
          }}
          className="h-8 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-50 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{language === 'th' ? 'ดูวงจรเฉลย' : 'Solution'}</span>
        </button>
        <button
          type="button"
          onClick={() => setTutorialMode('banner')}
          className="h-8 px-2 rounded-lg bg-white border border-slate-300 text-slate-600 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
        >
          {language === 'th' ? 'ออก' : 'Exit'}
        </button>
      </div>
    </div>
  );
};
