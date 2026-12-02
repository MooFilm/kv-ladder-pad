import React from 'react';
import { AlertCircle, AlertTriangle, ArrowUpRight, CheckCircle2, Info } from 'lucide-react';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

export const OutputPanel: React.FC = () => {
  const { compileResult, language, selectCell, setActiveView } = usePlcStore();
  const t = getTranslations(language);

  return (
    <div className="p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 font-plc font-bold">
          <span className={compileResult.errorCount > 0 ? 'text-red-600' : 'text-emerald-700'}>
            {t.errorsLabel}: {compileResult.errorCount}
          </span>
          <span className={compileResult.warningCount > 0 ? 'text-amber-600' : 'text-slate-600'}>
            {t.warningsLabel}: {compileResult.warningCount}
          </span>
          {compileResult.doubleCoils.length > 0 && (
            <span className="text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
              Double-Coil: {compileResult.doubleCoils.join(', ')}
            </span>
          )}
        </div>
      </div>

      {compileResult.diagnostics.length === 0 ? (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{t.noErrorsFound}</span>
        </div>
      ) : (
        <div className="space-y-1.5">
          {compileResult.diagnostics.map((d, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs ${
                d.severity === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : d.severity === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {d.severity === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                ) : d.severity === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <Info className="w-4 h-4 text-blue-600 shrink-0" />
                )}
                <span className="font-plc font-bold shrink-0">{d.code}</span>
                <span className="truncate">{d.message}</span>
              </div>
              {d.rungIndex !== undefined && (
                <button
                  type="button"
                  onClick={() => {
                    selectCell(d.rungIndex!, d.row ?? 0, d.col ?? 0, false);
                    setActiveView('ladder');
                  }}
                  className="shrink-0 px-2 py-1 rounded bg-white border border-current/25 font-plc text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Rung {d.rungIndex + 1}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
