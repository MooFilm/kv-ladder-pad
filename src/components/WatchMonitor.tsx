import React, { useState } from 'react';
import { Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { isWordDevice, parseOperand } from '../core/devices.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

export const WatchMonitor: React.FC = () => {
  const {
    watchList,
    simSnapshot,
    program,
    mode,
    language,
    addWatchDevice,
    removeWatchDevice,
    forceBit,
    clearForceBit,
    clearAllForces,
    setSimWord,
  } = usePlcStore();

  const [newDev, setNewDev] = useState('');
  const t = getTranslations(language);
  const isSim = mode === 'simulator' || mode === 'sim-edit';

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseOperand(newDev, { plcModel: program.plcModel });
    const norm = p.valid ? p.normalized : newDev.trim().toUpperCase();
    if (!norm) return;
    addWatchDevice(norm);
    setNewDev('');
  };

  return (
    <div className="p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <form onSubmit={handleAdd} className="flex items-center gap-1.5">
          <input
            type="text"
            value={newDev}
            onChange={(e) => setNewDev(e.target.value.toUpperCase())}
            placeholder="Add e.g. MR000, T000, DM0000"
            className="h-8 w-48 px-2.5 rounded-lg border border-slate-300 bg-white font-plc text-xs"
          />
          <button
            type="submit"
            className="h-8 px-3 rounded-lg bg-[#00449E] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Watch</span>
          </button>
        </form>

        {Object.keys(simSnapshot.forcedBits).length > 0 && (
          <button
            type="button"
            onClick={clearAllForces}
            className="h-8 px-3 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>
              {t.allUnforce} ({Object.keys(simSnapshot.forcedBits).length})
            </span>
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto ladder-scroll">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-3 py-2 font-bold">Device</th>
              <th className="px-3 py-2 font-bold">Comment</th>
              <th className="px-3 py-2 font-bold">Status / Value</th>
              <th className="px-3 py-2 font-bold">Hex / Preset</th>
              <th className="px-3 py-2 font-bold">Force / Edit</th>
              <th className="px-2 py-2 w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {watchList.map((addr) => {
              const p = parseOperand(addr);
              const isWord = p.valid && p.deviceType && isWordDevice(p.deviceType) && p.bitIndex === undefined;
              const isTimer = p.valid && p.deviceType === 'T';
              const isCounter = p.valid && p.deviceType === 'C';
              const timer = isTimer ? simSnapshot.timers[addr] : undefined;
              const counter = isCounter ? simSnapshot.counters[addr] : undefined;
              const bitOn = Boolean(simSnapshot.bits[addr]);
              const wordVal = isTimer
                ? timer?.current ?? 0
                : isCounter
                  ? counter?.current ?? 0
                  : simSnapshot.words[addr] ?? 0;
              const isForced = addr in simSnapshot.forcedBits;
              const hexStr = `$${(wordVal & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;

              return (
                <tr key={addr} className="hover:bg-slate-50">
                  <td className="px-3 py-1.5 font-plc font-bold text-[#00449E]">{addr}</td>
                  <td className="px-3 py-1.5 text-slate-600 max-w-[160px] truncate">
                    {program.comments[addr] ?? '—'}
                  </td>
                  <td className="px-3 py-1.5 font-plc font-bold">
                    {isWord ? (
                      <span className="text-slate-900">{wordVal}</span>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          bitOn ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {bitOn ? 'ON (1)' : 'OFF (0)'}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-1.5 font-plc text-slate-600">
                    {timer
                      ? `${timer.current} / ${timer.preset} (${timer.unitMs}ms)`
                      : counter
                        ? `${counter.current} / ${counter.preset}`
                        : isWord
                          ? hexStr
                          : '—'}
                  </td>
                  <td className="px-3 py-1.5">
                    {isWord && isSim && p.deviceType !== 'CM' ? (
                      <input
                        type="number"
                        value={wordVal}
                        onChange={(e) => {
                          const v = Number.parseInt(e.target.value || '0', 10);
                          if (!Number.isNaN(v)) setSimWord(addr, v);
                        }}
                        className="w-24 h-7 px-2 rounded border border-slate-300 font-plc text-xs"
                      />
                    ) : !isWord && isSim && !addr.startsWith('CR20') ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => forceBit(addr, true)}
                          className={`px-2 h-7 rounded font-plc text-[10px] font-bold border cursor-pointer ${
                            isForced && simSnapshot.forcedBits[addr]
                              ? 'bg-amber-500 border-amber-600 text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-amber-50'
                          }`}
                        >
                          {t.forceOn}
                        </button>
                        <button
                          type="button"
                          onClick={() => forceBit(addr, false)}
                          className={`px-2 h-7 rounded font-plc text-[10px] font-bold border cursor-pointer ${
                            isForced && !simSnapshot.forcedBits[addr]
                              ? 'bg-rose-600 border-rose-700 text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-rose-50'
                          }`}
                        >
                          {t.forceOff}
                        </button>
                        {isForced && (
                          <button
                            type="button"
                            onClick={() => clearForceBit(addr)}
                            className="px-2 h-7 rounded bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                          >
                            CLR
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        {isSim ? 'Read-only' : 'Run Sim'}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    <button
                      type="button"
                      onClick={() => removeWatchDevice(addr)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
