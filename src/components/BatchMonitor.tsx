import React from 'react';
import { formatDevice, isWordDevice, parseOperand } from '../core/devices.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

const PRESET_STARTS = ['R000', 'R500', 'MR000', 'CR2000', 'T000', 'C000', 'DM0000', 'CM700', 'CM1500'];

export const BatchMonitor: React.FC = () => {
  const {
    batchStartAddress,
    setBatchStartAddress,
    simSnapshot,
    program,
    mode,
    forceBit,
    clearForceBit,
    setInputSwitch,
  } = usePlcStore();

  const parsed = parseOperand(batchStartAddress);
  const devType = parsed.valid && parsed.deviceType ? parsed.deviceType : 'R';
  const baseNum = parsed.valid && parsed.number !== undefined ? parsed.number : 0;
  const isWord = isWordDevice(devType) || devType === 'T' || devType === 'C';
  const isSim = mode === 'simulator' || mode === 'sim-edit';

  // Generate 16 consecutive items (channel-base 100 steps for bits or +1 for words)
  const items = Array.from({ length: 16 }, (_, idx) => {
    if (!isWord) {
      const chBase = Math.floor(baseNum / 100) * 100;
      const addr = formatDevice(devType, chBase + idx, false);
      return { addr, bitOn: Boolean(simSnapshot.bits[addr]), isWord: false, wordVal: 0 };
    }
    const addr = formatDevice(devType, baseNum + idx, false);
    const wordVal =
      devType === 'T'
        ? simSnapshot.timers[addr]?.current ?? 0
        : devType === 'C'
          ? simSnapshot.counters[addr]?.current ?? 0
          : simSnapshot.words[addr] ?? 0;
    const bitOn = Boolean(simSnapshot.bits[addr]);
    return { addr, bitOn, isWord: true, wordVal };
  });

  return (
    <div className="p-3 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-slate-600">Head:</span>
          <input
            type="text"
            value={batchStartAddress}
            onChange={(e) => setBatchStartAddress(e.target.value.toUpperCase())}
            className="h-8 w-28 px-2.5 rounded-lg border border-slate-300 bg-white font-plc text-xs font-bold"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {PRESET_STARTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setBatchStartAddress(p)}
              className={`px-2 h-7 rounded-md font-plc text-[11px] font-bold border cursor-pointer ${
                batchStartAddress === p
                  ? 'bg-[#00449E] border-[#00449E] text-white'
                  : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {!isWord ? (
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {items.map((item) => {
            const forced = item.addr in simSnapshot.forcedBits;
            return (
              <button
                key={item.addr}
                type="button"
                disabled={!isSim || devType === 'CR'}
                onClick={() => {
                  if (!isSim || devType === 'CR') return;
                  if (devType === 'R' && baseNum < 100) {
                    setInputSwitch(item.addr, !item.bitOn);
                  } else if (forced) {
                    clearForceBit(item.addr);
                  } else {
                    forceBit(item.addr, !item.bitOn);
                  }
                }}
                className={`p-2 rounded-xl border text-left transition cursor-pointer disabled:cursor-default ${
                  item.bitOn
                    ? 'bg-emerald-50 border-emerald-400'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-plc text-xs font-bold text-slate-800">{item.addr}</span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      item.bitOn ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>
                <div className="text-[10px] text-slate-500 truncate mt-1">
                  {program.comments[item.addr] ?? (item.bitOn ? 'ON' : 'OFF')}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {items.map((item) => (
            <div
              key={item.addr}
              className={`p-2 rounded-xl border ${
                item.bitOn ? 'bg-amber-50 border-amber-400' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-plc text-[11px] font-bold text-[#00449E]">{item.addr}</span>
                {(devType === 'T' || devType === 'C') && (
                  <span
                    className={`px-1 rounded text-[9px] font-plc font-bold ${
                      item.bitOn ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {item.bitOn ? 'ON' : 'OFF'}
                  </span>
                )}
              </div>
              <div className="font-plc text-sm font-bold text-slate-900 mt-1">{item.wordVal}</div>
              <div className="font-plc text-[10px] text-slate-400">
                ${(item.wordVal & 0xffff).toString(16).toUpperCase().padStart(4, '0')}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
