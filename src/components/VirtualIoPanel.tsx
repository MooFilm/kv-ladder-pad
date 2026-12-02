import React from 'react';
import { Power, ToggleLeft } from 'lucide-react';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

const INPUT_ADDRS = ['R000', 'R001', 'R002', 'R003', 'R004', 'R005', 'R006', 'R007'];
const OUTPUT_ADDRS = ['R500', 'R501', 'R502', 'R503', 'R504', 'R505', 'R506', 'R507'];

export const VirtualIoPanel: React.FC = () => {
  const {
    program,
    simSnapshot,
    mode,
    language,
    setInputSwitch,
    updateIoConfig,
  } = usePlcStore();

  const t = getTranslations(language);
  const isSim = mode === 'simulator' || mode === 'sim-edit';

  const getModeFor = (addr: string): 'PB' | 'SW' => {
    const found = program.ioConfig.find((c) => c.address === addr);
    return found?.mode ?? (addr === 'R000' || addr === 'R001' ? 'PB' : 'SW');
  };

  const toggleModeFor = (addr: string) => {
    const curMode = getModeFor(addr);
    const nextMode: 'PB' | 'SW' = curMode === 'PB' ? 'SW' : 'PB';
    const existing = program.ioConfig.filter((c) => c.address !== addr);
    const prevItem = program.ioConfig.find((c) => c.address === addr);
    updateIoConfig([
      ...existing,
      {
        address: addr,
        mode: nextMode,
        labelTh: prevItem?.labelTh ?? program.comments[addr] ?? addr,
        labelEn: prevItem?.labelEn ?? program.comments[addr] ?? addr,
      },
    ]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 p-3">
      {/* Inputs Block R000..R007 */}
      <div className="bg-white border border-slate-200 rounded-xl p-2.5">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <ToggleLeft className="w-4 h-4 text-[#00449E]" />
            <span>Inputs (R000 – R007)</span>
          </div>
          <span className="text-[10px] text-slate-500">
            {isSim ? `${t.pbHint} · ${t.swHint}` : language === 'th' ? 'เปิด Simulator เพื่อกดใช้งาน' : 'Start Simulator to toggle'}
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-4 gap-2">
          {INPUT_ADDRS.map((addr) => {
            const ioMode = getModeFor(addr);
            const active = Boolean(simSnapshot.bits[addr]);
            const label =
              program.ioConfig.find((c) => c.address === addr)?.[
                language === 'th' ? 'labelTh' : 'labelEn'
              ] ??
              program.comments[addr] ??
              '';

            return (
              <div
                key={addr}
                className={`rounded-xl border p-1.5 flex flex-col gap-1 transition ${
                  active ? 'bg-emerald-50 border-emerald-400' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-plc text-[11px] font-bold text-slate-800">{addr}</span>
                  <button
                    type="button"
                    onClick={() => toggleModeFor(addr)}
                    className="px-1.5 py-0.5 rounded text-[9px] font-plc font-bold bg-white border border-slate-300 text-slate-600 hover:border-[#00449E] cursor-pointer"
                  >
                    {ioMode}
                  </button>
                </div>

                {ioMode === 'PB' ? (
                  <button
                    type="button"
                    disabled={!isSim}
                    onPointerDown={(e) => {
                      if (!isSim) return;
                      e.currentTarget.setPointerCapture?.(e.pointerId);
                      setInputSwitch(addr, true);
                    }}
                    onPointerUp={() => {
                      if (!isSim) return;
                      setInputSwitch(addr, false);
                    }}
                    onPointerCancel={() => {
                      if (!isSim) return;
                      setInputSwitch(addr, false);
                    }}
                    className={`h-11 rounded-lg font-plc text-xs font-bold transition select-none cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-emerald-600 text-white shadow-inner scale-[0.98]'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {active ? 'PUSHED' : 'PUSH'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!isSim}
                    onClick={() => setInputSwitch(addr, !active)}
                    className={`h-11 rounded-lg font-plc text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {active ? 'ON' : 'OFF'}
                  </button>
                )}

                {label && (
                  <div className="text-[10px] text-slate-500 truncate text-center" title={label}>
                    {label}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Outputs LED Block R500..R507 */}
      <div className="bg-white border border-slate-200 rounded-xl p-2.5">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Power className="w-4 h-4 text-amber-600" />
            <span>Outputs LED (R500 – R507)</span>
          </div>
          <span className="text-[10px] font-plc text-slate-500">
            {OUTPUT_ADDRS.filter((a) => simSnapshot.bits[a]).length} / 8 ON
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-4 gap-2">
          {OUTPUT_ADDRS.map((addr) => {
            const on = Boolean(simSnapshot.bits[addr]);
            const forced = addr in simSnapshot.forcedBits;
            const comment = program.comments[addr] ?? '';
            return (
              <div
                key={addr}
                className={`rounded-xl border p-2 flex flex-col items-center justify-center gap-1.5 transition ${
                  on
                    ? 'bg-amber-50 border-amber-400 shadow-xs'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-1">
                  <span className="font-plc text-[11px] font-bold text-slate-800">{addr}</span>
                  {forced && (
                    <span className="px-1 rounded bg-rose-600 text-white font-plc text-[9px] font-bold">
                      F
                    </span>
                  )}
                </div>
                <div
                  className={`w-7 h-7 rounded-full border-2 transition ${
                    on
                      ? 'bg-emerald-500 border-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.75)]'
                      : 'bg-slate-300 border-slate-200'
                  }`}
                />
                <div className="text-[10px] text-slate-600 truncate max-w-full text-center" title={comment}>
                  {comment || (on ? 'ON' : 'OFF')}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
