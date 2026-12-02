import React, { useState } from 'react';
import { ArrowUpRight, Plus, Tag } from 'lucide-react';
import { parseOperand } from '../core/devices.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

interface DeviceCommentsViewProps {
  modeView: 'comments' | 'usage';
}

export const DeviceCommentsView: React.FC<DeviceCommentsViewProps> = ({ modeView }) => {
  const {
    program,
    compileResult,
    language,
    setDeviceComment,
    selectCell,
    setActiveView,
  } = usePlcStore();

  const [newAddr, setNewAddr] = useState('');
  const [newComment, setNewComment] = useState('');
  const t = getTranslations(language);

  // Merge all used devices + commented devices
  const allAddresses = Array.from(
    new Set([
      ...compileResult.usage.map((u) => u.address),
      ...Object.keys(program.comments),
    ]),
  ).sort();

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseOperand(newAddr, { plcModel: program.plcModel });
    const key = p.valid ? p.normalized : newAddr.trim().toUpperCase();
    if (!key) return;
    setDeviceComment(key, newComment);
    setNewAddr('');
    setNewComment('');
  };

  if (modeView === 'usage') {
    return (
      <div className="flex-1 overflow-auto ladder-scroll bg-white p-3 sm:p-5">
        <div className="max-w-5xl mx-auto space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t.viewUsage}</h2>
            <span className="text-xs text-slate-500">
              {compileResult.usage.length} {language === 'th' ? 'อุปกรณ์ที่ถูกใช้งาน' : 'active devices'}
            </span>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-bold">Device</th>
                  <th className="px-3 py-2 font-bold">Comment</th>
                  <th className="px-3 py-2 font-bold">References (Click to Jump)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {compileResult.usage.map((entry) => (
                  <tr key={entry.address} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2 font-plc font-bold text-[#00449E] whitespace-nowrap">
                      {entry.address}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {program.comments[entry.address] ?? '—'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {entry.usages.map((u, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              selectCell(u.rungIndex, u.row, u.col, false);
                              setActiveView('ladder');
                            }}
                            className={`px-2 py-0.5 rounded-md font-plc text-[11px] font-semibold inline-flex items-center gap-1 border cursor-pointer ${
                              u.access === 'write'
                                ? 'bg-amber-50 border-amber-300 text-amber-800'
                                : u.access === 'readwrite'
                                  ? 'bg-purple-50 border-purple-300 text-purple-800'
                                  : 'bg-blue-50 border-blue-200 text-blue-800'
                            }`}
                          >
                            <span>
                              Rung {u.rungIndex + 1} [{u.kind.toUpperCase()}]
                            </span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto ladder-scroll bg-white p-3 sm:p-5">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-[#00449E]" />
            <h2 className="text-sm font-bold text-slate-900">{t.viewComments}</h2>
          </div>
        </div>

        <form onSubmit={handleAddComment} className="flex flex-wrap gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <input
            type="text"
            value={newAddr}
            onChange={(e) => setNewAddr(e.target.value.toUpperCase())}
            placeholder="R000 / DM0000"
            className="w-32 h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-plc text-xs font-bold"
          />
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder={language === 'th' ? 'คำอธิบายอุปกรณ์...' : 'Device label comment...'}
            className="flex-1 min-w-[160px] h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
          />
          <button
            type="submit"
            className="h-9 px-3.5 rounded-lg bg-[#00449E] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{language === 'th' ? 'เพิ่ม/แก้' : 'Save'}</span>
          </button>
        </form>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-bold w-32">Device</th>
                <th className="px-3 py-2 font-bold">Comment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allAddresses.map((addr) => (
                <tr key={addr}>
                  <td className="px-3 py-1.5 font-plc font-bold text-[#00449E]">{addr}</td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      value={program.comments[addr] ?? ''}
                      onChange={(e) => setDeviceComment(addr, e.target.value)}
                      placeholder="—"
                      className="w-full h-8 px-2 rounded border border-transparent hover:border-slate-200 focus:border-[#00449E] focus:outline-none text-xs"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
