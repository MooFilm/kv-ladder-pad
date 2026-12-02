import React, { useRef, useState } from 'react';
import { ArrowRightLeft, AlertTriangle, Keyboard, RefreshCw } from 'lucide-react';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

const MNE_OPS = [
  'LD ',
  'LDB ',
  'AND ',
  'ANI ',
  'OR ',
  'ORI ',
  'OUT ',
  'SET ',
  'RES ',
  'TMR ',
  'C ',
  'MOV ',
  '@INC ',
  'END\n',
];

const MNE_DEVICES = [
  'R000',
  'R001',
  'R500',
  'MR000',
  'T000 ',
  'C000 ',
  'DM0000',
  '#50',
  '#5',
  '#10',
  '\n',
];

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

  const [useInAppKeys, setUseInAppKeys] = useState(true);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const t = getTranslations(language);

  const insertTokenAtCursor = (token: string) => {
    const el = areaRef.current;
    if (!el) {
      setMnemonicDraft(`${mnemonicDraft}${token}`);
      return;
    }
    const start = el.selectionStart ?? mnemonicDraft.length;
    const end = el.selectionEnd ?? mnemonicDraft.length;
    const next = `${mnemonicDraft.slice(0, start)}${token}${mnemonicDraft.slice(end)}`;
    setMnemonicDraft(next);
    window.requestAnimationFrame(() => {
      if (!areaRef.current) return;
      const pos = start + token.length;
      areaRef.current.selectionStart = pos;
      areaRef.current.selectionEnd = pos;
    });
  };

  const backspaceAtCursor = () => {
    const el = areaRef.current;
    if (!el) {
      setMnemonicDraft(mnemonicDraft.slice(0, -1));
      return;
    }
    const start = el.selectionStart ?? mnemonicDraft.length;
    const end = el.selectionEnd ?? mnemonicDraft.length;
    if (start === 0 && end === 0) return;
    const next =
      start !== end
        ? `${mnemonicDraft.slice(0, start)}${mnemonicDraft.slice(end)}`
        : `${mnemonicDraft.slice(0, start - 1)}${mnemonicDraft.slice(end)}`;
    const nextPos = start !== end ? start : Math.max(0, start - 1);
    setMnemonicDraft(next);
    window.requestAnimationFrame(() => {
      if (!areaRef.current) return;
      areaRef.current.selectionStart = nextPos;
      areaRef.current.selectionEnd = nextPos;
    });
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row bg-[#1E2430] text-slate-100 overflow-hidden">
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#161B24] border-b border-slate-700">
          <div className="flex items-center gap-2">
            <span className="font-plc text-xs font-bold text-blue-300">
              Mnemonic ListEdit (2-Way Sync)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setUseInAppKeys(!useInAppKeys)}
              className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                useInAppKeys
                  ? 'bg-emerald-900/60 border-emerald-500 text-emerald-200'
                  : 'bg-slate-800 border-slate-600 text-slate-300'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>{useInAppKeys ? 'In-App Keys' : 'OS Keyboard'}</span>
            </button>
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
          ref={areaRef}
          value={mnemonicDraft}
          inputMode={useInAppKeys ? 'none' : 'text'}
          onChange={(e) => setMnemonicDraft(e.target.value)}
          spellCheck={false}
          className="flex-1 w-full p-4 bg-[#181C24] text-emerald-300 font-plc text-sm leading-relaxed focus:outline-none resize-none ladder-scroll"
        />

        {useInAppKeys && mode !== 'simulator' && (
          <div className="bg-[#141820] border-t border-slate-700 p-2 space-y-1.5 select-none">
            <div className="flex items-center gap-1 overflow-x-auto ladder-scroll">
              {MNE_OPS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => insertTokenAtCursor(tok)}
                  className="h-8 px-2.5 rounded bg-[#00449E] hover:bg-blue-600 text-white font-plc text-xs font-bold shrink-0 cursor-pointer"
                >
                  {tok.trim()}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 overflow-x-auto ladder-scroll">
              {MNE_DEVICES.map((tok, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => insertTokenAtCursor(tok)}
                  className="h-8 px-2.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-300 font-plc text-xs font-bold shrink-0 cursor-pointer"
                >
                  {tok === '\n' ? '↵ New Line' : tok.trim()}
                </button>
              ))}
              <button
                type="button"
                onClick={backspaceAtCursor}
                className="h-8 px-2.5 rounded bg-rose-950 border border-rose-700 text-rose-200 font-plc text-xs font-bold shrink-0 cursor-pointer"
              >
                ⌫ DEL
              </button>
            </div>
          </div>
        )}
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
