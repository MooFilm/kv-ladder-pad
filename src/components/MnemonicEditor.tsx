import React from 'react';
import { ArrowRightLeft, RefreshCw, AlertTriangle } from 'lucide-react';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

export const MnemonicEditor: React.FC = () => {
  const {
    mnemonicDraft,
    mnemonicErrors,
    setMnemonicDraft,
    syncMnemonicFromLadder,
    applyMnemonicToLadder,
    mode,
    language,
  } = usePlcStore();

  const t = getTranslations(language);

  return (
    <div className="flex-1 flex flex-col lg:flex-row bg-[#1E2430] text-slate-100 overflow-hidden">
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#161B24] border-b border-slate-700">
          <div className="flex items-center gap-2">
            <span className="font-plc text-xs font-bold text-blue-300">
              Mnemonic ListEdit (2-Way Sync)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={syncMnemonicFromLadder}
              className="h-8 px-3 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t.syncFromLadder}</span>
            </button>
            <button
              type="button"
              disabled={mode === 'simulator'}
              onClick={() => applyMnemonicToLadder()}
              className="h-8 px-3 rounded-lg bg-[#0052CC] hover:bg-blue-600 disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>{t.applyMnemonic}</span>
            </button>
          </div>
        </div>

        {mnemonicErrors.length > 0 && (
          <div className="px-3 py-2 bg-red-950/80 border-b border-red-800 text-xs text-red-200 space-y-0.5">
            {mnemonicErrors.map((err, i) => (
              <div key={i} className="flex items-center gap-1.5 font-plc">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>{err}</span>
              </div>
            ))}
          </div>
        )}

        <textarea
          value={mnemonicDraft}
          onChange={(e) => setMnemonicDraft(e.target.value)}
          spellCheck={false}
          className="flex-1 w-full p-4 bg-[#181C24] text-emerald-300 font-plc text-sm leading-relaxed focus:outline-none resize-none ladder-scroll"
        />
      </div>

      {/* Quick Mnemonic Reference */}
      <div className="w-full lg:w-72 bg-[#161B24] border-t lg:border-t-0 lg:border-l border-slate-700 p-3 overflow-y-auto ladder-scroll text-xs space-y-2.5">
        <div className="font-bold text-slate-300">
          {language === 'th' ? 'ตัวอย่างไวยากรณ์ Mnemonic' : 'Mnemonic Quick Reference'}
        </div>
        <pre className="p-2.5 rounded-lg bg-[#0F131A] border border-slate-800 font-plc text-[11px] text-sky-300 overflow-x-auto">{`; Self-Holding
LD R000
OR R500
ANI R001
OUT R500

; Countdown Timer & Counter
LD R000
TMR T000 #50
LD T000
@INC DM0000
END`}</pre>
        <div className="text-[11px] text-slate-400 space-y-1 leading-relaxed">
          <p>
            <strong className="text-slate-200 font-plc">LD / LDB / LDP / LDF</strong> — start rung branch (NO, NC, ↑, ↓)
          </p>
          <p>
            <strong className="text-slate-200 font-plc">AND / ANI / OR / ORI</strong> — series / parallel branch
          </p>
          <p>
            <strong className="text-slate-200 font-plc">ANB / ORB</strong> — block AND / block OR stacks
          </p>
          <p>
            <strong className="text-slate-200 font-plc">TMR / TMH / TMS</strong> — 100ms / 10ms / 1ms countdown timers
          </p>
        </div>
      </div>
    </div>
  );
};
