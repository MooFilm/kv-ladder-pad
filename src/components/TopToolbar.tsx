import React, { useRef } from 'react';
import {
  CheckCircle2,
  Download,
  FilePlus2,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  PanelLeft,
  Play,
  Pause,
  Redo2,
  RotateCcw,
  SkipForward,
  Square,
  Undo2,
  AlertTriangle,
  Cpu,
  SlidersHorizontal,
} from 'lucide-react';
import { PLC_MODEL_LIST } from '../core/plcModels.ts';
import type { PlcModelId } from '../core/types.ts';
import { ladderToMnemonic } from '../core/mnemonic.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const TopToolbar: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    program,
    mode,
    language,
    zeroSuppress,
    activeView,
    sidebarOpen,
    dirtySinceConvert,
    compileResult,
    simSnapshot,
    historyPast,
    historyFuture,
    setLanguage,
    setZeroSuppress,
    setActiveView,
    setSidebarOpen,
    setHelpModalOpen,
    setPlcModel,
    newBlankProject,
    startGuidedPractice,
    importProgramJson,
    convertProgram,
    setOperatingMode,
    setSimRunState,
    stepOneScan,
    resetSimulation,
    undo,
    redo,
  } = usePlcStore();

  const t = getTranslations(language);
  const isSim = mode === 'simulator' || mode === 'sim-edit';

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importProgramJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="shrink-0 bg-[#F0F2F5] border-b border-slate-300 px-2 sm:px-3 py-1.5 flex flex-col gap-1.5 shadow-xs z-30">
      {/* Row 1: Brand, Model, Mode Switcher, Language & Help */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto ladder-scroll">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle Sidebar"
            className="h-9 w-9 sm:w-auto sm:px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 active:scale-95 transition touch-target-min"
          >
            <PanelLeft className="w-4 h-4 text-[#00449E]" />
          </button>

          <div className="flex items-center gap-2 px-1">
            <div className="w-7 h-7 rounded-lg bg-[#00449E] text-white flex items-center justify-center font-plc font-bold text-xs shadow-xs">
              KV
            </div>
            <div className="hidden md:block leading-tight">
              <div className="text-xs font-bold text-slate-900 tracking-tight">{t.appTitle}</div>
              <div className="text-[10px] text-slate-500 font-medium">{program.name}</div>
            </div>
          </div>

          <label className="inline-flex items-center gap-1 bg-white border border-slate-300 rounded-lg px-2 h-9 text-xs text-slate-700">
            <Cpu className="w-3.5 h-3.5 text-[#00449E]" />
            <select
              aria-label={t.plcModelLabel}
              value={program.plcModel}
              onChange={(e) => setPlcModel(e.target.value as PlcModelId)}
              className="bg-transparent font-plc font-semibold text-xs focus:outline-none cursor-pointer"
            >
              {PLC_MODEL_LIST.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Authentic KV STUDIO Operating Mode Segmented Control */}
        <div className="flex items-center bg-slate-200/90 p-0.5 rounded-lg border border-slate-300 shrink-0">
          <button
            type="button"
            onClick={() => setOperatingMode('edit')}
            className={`px-2.5 sm:px-3 h-8 rounded-md text-xs font-semibold transition cursor-pointer ${
              mode === 'edit'
                ? 'bg-white text-[#00449E] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => setOperatingMode('simulator')}
            className={`px-2.5 sm:px-3 h-8 rounded-md text-xs font-semibold transition cursor-pointer ${
              mode === 'simulator'
                ? 'bg-[#00449E] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Simulator
          </button>
          <button
            type="button"
            onClick={() => setOperatingMode('sim-edit')}
            className={`px-2.5 sm:px-3 h-8 rounded-md text-xs font-semibold transition cursor-pointer ${
              mode === 'sim-edit'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sim-Edit
          </button>
        </div>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZeroSuppress(!zeroSuppress)}
            title={t.zeroSuppress}
            className={`px-2 h-9 rounded-lg border text-xs font-plc font-semibold transition cursor-pointer ${
              zeroSuppress
                ? 'bg-[#00449E]/10 border-[#00449E] text-[#00449E]'
                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {zeroSuppress ? 'R0' : 'R000'}
          </button>

          <button
            type="button"
            onClick={() => setLanguage(language === 'th' ? 'en' : 'th')}
            className="px-2.5 h-9 rounded-lg bg-white border border-slate-300 text-xs font-bold text-[#00449E] hover:bg-slate-50 cursor-pointer"
          >
            {language === 'th' ? 'TH' : 'EN'}
          </button>

          <button
            type="button"
            onClick={() => setHelpModalOpen(true)}
            title={t.helpBtn}
            className="h-9 px-2.5 inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-[#00449E]" />
            <span className="hidden lg:inline">{t.helpBtn}</span>
          </button>
        </div>
      </div>

      {/* Row 2: View Switcher, Convert & Undo/Redo or Simulator Transport */}
      <div className="flex items-center justify-between gap-2 overflow-x-auto ladder-scroll">
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center bg-white border border-slate-300 rounded-lg p-0.5">
            {(
              [
                ['ladder', t.viewLadder],
                ['mnemonic', t.viewMnemonic],
                ['comments', t.viewComments],
                ['usage', t.viewUsage],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveView(key)}
                className={`px-2.5 h-7 rounded-md text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                  activeView === key
                    ? 'bg-[#00449E] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={undo}
            disabled={historyPast.length === 0 || mode === 'simulator'}
            title={t.undo}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-white border border-slate-300 text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={historyFuture.length === 0 || mode === 'simulator'}
            title={t.redo}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-white border border-slate-300 text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => convertProgram()}
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
              compileResult.errorCount > 0
                ? 'bg-red-50 border-red-300 text-red-700'
                : dirtySinceConvert
                  ? 'bg-amber-50 border-amber-400 text-amber-800 animate-pulse'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-700'
            }`}
          >
            {compileResult.errorCount > 0 || compileResult.warningCount > 0 ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span>
              Convert
              {compileResult.errorCount > 0
                ? ` (${compileResult.errorCount}E)`
                : compileResult.warningCount > 0
                  ? ` (${compileResult.warningCount}W)`
                  : dirtySinceConvert
                    ? ' *'
                    : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => startGuidedPractice()}
            className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 text-[#00449E] hover:bg-blue-100 text-xs font-bold cursor-pointer"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{language === 'th' ? 'ฝึกเขียนตาม' : 'Practice'}</span>
          </button>
        </div>

        {/* Live Simulator Controls OR Project File Actions */}
        {isSim ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-plc font-bold border ${
                simSnapshot.runState === 'RUN'
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                  : simSnapshot.runState === 'PAUSE'
                    ? 'bg-amber-100 border-amber-400 text-amber-800'
                    : 'bg-slate-200 border-slate-400 text-slate-700'
              }`}
            >
              {simSnapshot.runState}
            </span>
            <button
              type="button"
              onClick={() => setSimRunState('RUN')}
              className={`h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                simSnapshot.runState === 'RUN'
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-emerald-50'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>RUN</span>
            </button>
            <button
              type="button"
              onClick={() => setSimRunState('PAUSE')}
              className={`h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                simSnapshot.runState === 'PAUSE'
                  ? 'bg-amber-500 border-amber-600 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-amber-50'
              }`}
            >
              <Pause className="w-3.5 h-3.5" />
              <span>PAUSE</span>
            </button>
            <button
              type="button"
              onClick={() => setSimRunState('PROG')}
              className={`h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                simSnapshot.runState === 'PROG'
                  ? 'bg-slate-700 border-slate-800 text-white'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Square className="w-3 h-3" />
              <span>PROG</span>
            </button>
            <button
              type="button"
              onClick={stepOneScan}
              title={t.stepScan}
              className="h-8 px-2 inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5 text-[#00449E]" />
              <span className="hidden xl:inline">1-Scan</span>
            </button>
            <button
              type="button"
              onClick={resetSimulation}
              title={t.resetSim}
              className="h-8 px-2 inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <span className="hidden md:inline-block text-[11px] font-plc text-slate-600 px-1.5">
              {simSnapshot.scanCount} sc · {simSnapshot.lastScanMs.toFixed(1)} ms
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={newBlankProject}
              title={t.newBlankProject}
              className="h-8 px-2 inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-[#00449E]" />
              <span className="hidden lg:inline">New</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t.importJson}
              className="h-8 px-2 inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#00449E]" />
              <span className="hidden lg:inline">Import</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `${program.name || 'kv-ladder'}.json`,
                  JSON.stringify(program, null, 2),
                  'application/json',
                )
              }
              title={t.exportJson}
              className="h-8 px-2 inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#00449E]" />
              <span className="hidden lg:inline">JSON</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `${program.name || 'kv-ladder'}.mne`,
                  ladderToMnemonic(program.rungs),
                )
              }
              title={t.exportMnemonic}
              className="h-8 px-2 inline-flex items-center gap-1 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#00449E]" />
              <span className="hidden lg:inline">.MNE</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        )}
      </div>
    </header>
  );
};
