import React, { useState } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { usePlcStore } from '../store/usePlcStore.ts';

const CHANNEL_COLORS = ['#34d399', '#fbbf24', '#38bdf8', '#f472b6', '#a78bfa', '#fb7185'];

export const TimingChartMonitor: React.FC = () => {
  const { chartChannels, chartHistory, setChartChannels, clearChartHistory } = usePlcStore();
  const [newCh, setNewCh] = useState('');

  const handleAddChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const norm = newCh.trim().toUpperCase();
    if (!norm || chartChannels.includes(norm)) return;
    setChartChannels([...chartChannels, norm]);
    setNewCh('');
  };

  const width = 760;
  const rowH = 38;
  const height = Math.max(110, chartChannels.length * rowH + 18);

  return (
    <div className="p-3 space-y-2.5 bg-[#181C24] text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-sky-300 font-plc mr-1">RTCM Traces:</span>
          {chartChannels.map((ch, idx) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChartChannels(chartChannels.filter((c) => c !== ch))}
              className="px-2 h-7 rounded-md bg-slate-800 border border-slate-700 font-plc text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-700"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: CHANNEL_COLORS[idx % CHANNEL_COLORS.length] }}
              />
              <span>{ch}</span>
              <span className="text-slate-400 text-[10px]">×</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <form onSubmit={handleAddChannel} className="flex items-center gap-1">
            <input
              type="text"
              value={newCh}
              onChange={(e) => setNewCh(e.target.value.toUpperCase())}
              placeholder="e.g. CR2006"
              className="h-7 w-28 px-2 rounded bg-slate-900 border border-slate-700 font-plc text-xs text-white"
            />
            <button
              type="submit"
              className="h-7 px-2 rounded bg-[#0052CC] text-white text-xs font-bold inline-flex items-center cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>
          <button
            type="button"
            onClick={clearChartHistory}
            className="h-7 px-2.5 rounded bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-[#0F131A] border border-slate-800 p-2 overflow-x-auto ladder-scroll">
        {chartHistory.length < 2 ? (
          <div className="h-28 flex items-center justify-center text-xs text-slate-400 font-plc">
            Switch to Simulator -&gt; RUN to stream real-time PLC waveforms...
          </div>
        ) : (
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[640px]">
            {/* Vertical Grid lines */}
            {Array.from({ length: 10 }, (_, i) => {
              const x = 70 + ((width - 80) / 9) * i;
              return (
                <line
                  key={i}
                  x1={x}
                  y1={8}
                  x2={x}
                  y2={height - 10}
                  stroke="#1e293b"
                  strokeDasharray="3 3"
                />
              );
            })}

            {chartChannels.map((ch, idx) => {
              const yBase = idx * rowH + 34;
              const yHigh = idx * rowH + 12;
              const color = CHANNEL_COLORS[idx % CHANNEL_COLORS.length];
              const latest = chartHistory[chartHistory.length - 1];
              const curBit = Boolean(latest.bits[ch]);
              const curWord = latest.words[ch];

              const stepX = (width - 86) / Math.max(1, chartHistory.length - 1);
              let pathD = '';
              chartHistory.forEach((pt, i) => {
                const x = 70 + i * stepX;
                const y = pt.bits[ch] ? yHigh : yBase;
                if (i === 0) {
                  pathD += `M ${x} ${y}`;
                } else {
                  const prevY = chartHistory[i - 1].bits[ch] ? yHigh : yBase;
                  if (prevY !== y) {
                    pathD += ` L ${x} ${prevY} L ${x} ${y}`;
                  } else {
                    pathD += ` L ${x} ${y}`;
                  }
                }
              });

              return (
                <g key={ch}>
                  <line x1={70} y1={yBase} x2={width - 10} y2={yBase} stroke="#1f2937" />
                  <text x={8} y={yBase - 4} fill={color} className="font-plc text-[11px] font-bold">
                    {ch}
                  </text>
                  <text x={8} y={yBase + 8} fill="#94a3b8" className="font-plc text-[9px]">
                    {curWord !== undefined ? `V:${curWord}` : curBit ? 'ON' : 'OFF'}
                  </text>
                  <path d={pathD} fill="none" stroke={color} strokeWidth="2.2" />
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
};
