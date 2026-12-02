import React, { useEffect, useState } from 'react';
import { Check, Delete, Trash2, X, Zap } from 'lucide-react';
import {
  getInstructionSpec,
  INSTRUCTIONS_CATALOG,
  parseOperand,
} from '../core/devices.ts';
import { formatCellInstruction, parseDirectInput } from '../core/ladderUtils.ts';
import type { CellKind } from '../core/types.ts';
import { getTranslations } from '../i18n.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

const PREFIXES = ['R', 'MR', 'LR', 'CR', 'T', 'C', 'DM', 'EM', 'CM', '#'] as const;
const QUICK_KINDS: Exclude<CellKind, 'empty'>[] = [
  'contact_no',
  'contact_nc',
  'contact_p',
  'contact_f',
  'coil_out',
  'coil_set',
  'coil_res',
  'coil_difu',
  'tmr',
  'tmh',
  'cnt',
  'cmp_eq',
  'cmp_ge',
  'mov',
  'add',
  'sub',
  'inc',
  'dec',
  'hline',
  'end',
];

export const OperandEditorModal: React.FC = () => {
  const {
    operandModalOpen,
    setOperandModalOpen,
    program,
    selection,
    language,
    setCell,
  } = usePlcStore();

  const t = getTranslations(language);
  const currentCell =
    program.rungs[selection.rungIndex]?.rows[selection.row]?.[selection.col] ?? {
      kind: 'empty' as CellKind,
    };

  const [kind, setKind] = useState<Exclude<CellKind, 'empty'>>('contact_no');
  const [op1, setOp1] = useState('R000');
  const [op2, setOp2] = useState('#50');
  const [op3, setOp3] = useState('DM0000');
  const [oneShot, setOneShot] = useState(false);
  const [activeField, setActiveField] = useState<1 | 2 | 3>(1);
  const [directText, setDirectText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!operandModalOpen) return;
    if (currentCell.kind === 'empty') {
      setKind('contact_no');
      setOp1('R000');
      setOp2('');
      setOp3('');
      setOneShot(false);
      setDirectText('');
    } else {
      setKind(currentCell.kind);
      setOp1(currentCell.operand ?? '');
      setOp2(currentCell.operand2 ?? '');
      setOp3(currentCell.operand3 ?? '');
      setOneShot(Boolean(currentCell.oneShot));
      setDirectText(formatCellInstruction(currentCell));
    }
    setActiveField(1);
    setErrorMsg(null);
  }, [operandModalOpen, selection.rungIndex, selection.row, selection.col]);

  if (!operandModalOpen) return null;

  const spec = getInstructionSpec(kind);
  const activeValue = activeField === 1 ? op1 : activeField === 2 ? op2 : op3;
  const setActiveValue = (next: string) => {
    setErrorMsg(null);
    if (activeField === 1) setOp1(next);
    else if (activeField === 2) setOp2(next);
    else setOp3(next);
  };

  const appendToken = (tok: string) => {
    if (PREFIXES.includes(tok as (typeof PREFIXES)[number])) {
      // Replace existing prefix or set new prefix cleanly
      const digitsMatch = /(\d+(?:\.\d+)?)$/.exec(activeValue);
      setActiveValue(`${tok}${digitsMatch ? digitsMatch[1] : ''}`);
      return;
    }
    setActiveValue(`${activeValue}${tok}`);
  };

  const backspace = () => {
    setActiveValue(activeValue.slice(0, -1));
  };

  // Collect quick existing operands from current program
  const usedOperands = Array.from(
    new Set(
      program.rungs.flatMap((r) =>
        r.rows.flatMap((row) =>
          row
            .map((c) => c.operand)
            .filter((x): x is string => Boolean(x && !x.startsWith('#'))),
        ),
      ),
    ),
  ).slice(0, 14);

  const handleApplyDirect = () => {
    const res = parseDirectInput(directText, program.plcModel);
    if (!res.ok || !res.cell) {
      setErrorMsg(res.error ?? 'Invalid Direct Input command');
      return;
    }
    if (res.cell.kind !== 'empty' && res.cell.kind !== 'hline') {
      const checkOp = res.cell.operand;
      if (checkOp && !checkOp.startsWith('#') && !checkOp.startsWith('$')) {
        const parsed = parseOperand(checkOp, { allowBareNumber: true, plcModel: program.plcModel });
        if (!parsed.valid) {
          setErrorMsg(parsed.errorReason ?? 'Invalid operand');
          return;
        }
      }
    }
    setCell(selection.rungIndex, selection.row, selection.col, res.cell);
    setOperandModalOpen(false);
  };

  const handleApplyStructured = () => {
    if (!spec) return;
    if (spec.arity >= 1 && !op1.trim()) {
      setErrorMsg(language === 'th' ? 'กรุณาระบุ Operand 1' : 'Please enter Operand 1');
      return;
    }
    if (spec.arity >= 2 && !op2.trim()) {
      setErrorMsg(language === 'th' ? 'กรุณาระบุ Operand 2' : 'Please enter Operand 2');
      return;
    }
    if (spec.arity >= 3 && !op3.trim()) {
      setErrorMsg(language === 'th' ? 'กรุณาระบุ Operand 3' : 'Please enter Operand 3');
      return;
    }

    const command = [
      `${oneShot && spec.supportsOneShot ? '@' : ''}${spec.mnemonic}`,
      spec.arity >= 1 ? op1.trim() : '',
      spec.arity >= 2 ? op2.trim() : '',
      spec.arity >= 3 ? op3.trim() : '',
    ]
      .filter(Boolean)
      .join(' ');

    const res = parseDirectInput(command, program.plcModel);
    if (!res.ok || !res.cell) {
      setErrorMsg(res.error ?? 'Invalid instruction parameters');
      return;
    }

    // Extra Keyence address rule feedback before applying
    for (const op of [res.cell.operand, res.cell.operand2, res.cell.operand3]) {
      if (!op) continue;
      const p = parseOperand(op, { allowBareNumber: true, plcModel: program.plcModel });
      if (!p.valid) {
        setErrorMsg(p.errorReason ?? `Invalid address "${op}"`);
        return;
      }
    }

    setCell(selection.rungIndex, selection.row, selection.col, res.cell);
    setOperandModalOpen(false);
  };

  const handleClear = () => {
    setCell(selection.rungIndex, selection.row, selection.col, { kind: 'empty' });
    setOperandModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl bg-white rounded-t-2xl sm:rounded-2xl border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#00449E] text-white">
          <div className="flex items-center gap-2">
            <span className="font-plc font-bold text-sm">
              R{selection.rungIndex + 1} · Row {selection.row + 1} · Col {selection.col + 1}
            </span>
            <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded font-plc">
              {program.plcModel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOperandModalOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto ladder-scroll p-3 sm:p-4 space-y-3">
          {/* Direct Input Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1.5">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wide flex items-center justify-between">
              <span>Direct Input (KV STUDIO / Mitsu / Omron / AB aliases)</span>
              <span className="font-plc text-[#00449E]">A R0 · XIC R0 · TMR 0 50</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={directText}
                onChange={(e) => {
                  setDirectText(e.target.value);
                  setErrorMsg(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyDirect();
                }}
                placeholder={t.directInputPlaceholder}
                className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white font-plc text-sm focus:outline-none focus:ring-2 focus:ring-[#00449E]"
              />
              <button
                type="button"
                onClick={handleApplyDirect}
                className="h-10 px-4 rounded-lg bg-[#00449E] text-white text-xs font-bold hover:bg-blue-800 cursor-pointer shrink-0"
              >
                OK
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-300 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Instruction Picker Chips */}
          <div>
            <div className="text-[11px] font-bold text-slate-500 mb-1.5">
              {language === 'th' ? 'เลือกคำสั่ง (Instruction)' : 'Select Instruction'}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto ladder-scroll p-1 bg-slate-50 rounded-xl border border-slate-200">
              {INSTRUCTIONS_CATALOG.filter((s) => QUICK_KINDS.includes(s.kind) || s.kind === kind).map(
                (s) => (
                  <button
                    key={s.kind}
                    type="button"
                    onClick={() => {
                      setKind(s.kind);
                      setErrorMsg(null);
                      if (s.arity >= 1 && !op1) setOp1(s.kind === 'tmr' || s.kind === 'tmh' ? 'T000' : s.kind === 'cnt' ? 'C000' : 'R000');
                      if (s.arity >= 2 && !op2) setOp2(s.kind === 'mov' ? 'DM0000' : '#50');
                      if (s.arity >= 3 && !op3) setOp3('DM0002');
                    }}
                    className={`px-2.5 h-8 rounded-lg font-plc text-xs font-bold border transition cursor-pointer ${
                      kind === s.kind
                        ? 'bg-[#00449E] border-[#00449E] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-[#00449E]'
                    }`}
                  >
                    {s.mnemonic}
                  </button>
                ),
              )}
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as Exclude<CellKind, 'empty'>)}
                className="h-8 px-2 rounded-lg border border-slate-300 bg-white font-plc text-xs text-slate-700"
              >
                {INSTRUCTIONS_CATALOG.map((s) => (
                  <option key={s.kind} value={s.kind}>
                    {s.mnemonic} — {language === 'th' ? s.labelTh : s.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Structured Operand Fields */}
          {spec && spec.arity > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {spec.supportsOneShot && (
                  <button
                    type="button"
                    onClick={() => setOneShot(!oneShot)}
                    className={`h-9 px-3 rounded-lg border text-xs font-plc font-bold inline-flex items-center gap-1 cursor-pointer ${
                      oneShot
                        ? 'bg-amber-500 border-amber-600 text-white'
                        : 'bg-white border-slate-300 text-slate-600'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>@ Edge</span>
                  </button>
                )}

                {([1, 2, 3] as const).slice(0, spec.arity).map((idx) => {
                  const val = idx === 1 ? op1 : idx === 2 ? op2 : op3;
                  const setter = idx === 1 ? setOp1 : idx === 2 ? setOp2 : setOp3;
                  return (
                    <div key={idx} className="flex-1 min-w-[110px]">
                      <input
                        type="text"
                        value={val}
                        onFocus={() => setActiveField(idx)}
                        onClick={() => setActiveField(idx)}
                        onChange={(e) => {
                          setActiveField(idx);
                          setter(e.target.value.toUpperCase());
                        }}
                        placeholder={`Op ${idx}`}
                        className={`w-full h-10 px-2.5 rounded-lg font-plc text-sm font-bold border ${
                          activeField === idx
                            ? 'border-[#00449E] ring-2 ring-[#00449E]/25 bg-blue-50/40'
                            : 'border-slate-300 bg-white'
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Used Devices Quick Chips */}
              {usedOperands.length > 0 && (
                <div className="flex items-center gap-1 overflow-x-auto ladder-scroll py-0.5">
                  <span className="text-[10px] font-semibold text-slate-400 shrink-0 mr-1">
                    {language === 'th' ? 'ใช้บ่อย:' : 'Used:'}
                  </span>
                  {usedOperands.map((addr) => (
                    <button
                      key={addr}
                      type="button"
                      onClick={() => setActiveValue(addr)}
                      className="px-2 h-7 rounded-md bg-slate-100 hover:bg-blue-100 text-slate-700 font-plc text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      {addr}
                    </button>
                  ))}
                </div>
              )}

              {/* Custom iPad Keyence Operand Keypad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-100 p-2.5 rounded-xl border border-slate-200">
                <div className="grid grid-cols-5 gap-1.5">
                  {PREFIXES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => appendToken(p)}
                      className="h-11 rounded-lg bg-white border border-slate-300 font-plc font-bold text-sm text-[#00449E] active:bg-blue-100 cursor-pointer shadow-2xs"
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {['7', '8', '9', '.', '4', '5', '6', '-', '1', '2', '3', 'CLR', '0', '00', 'DEL'].map(
                    (k) => {
                      if (k === 'CLR') {
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setActiveValue('')}
                            className="h-11 rounded-lg bg-rose-50 border border-rose-200 font-plc font-bold text-xs text-rose-700 active:bg-rose-100 cursor-pointer"
                          >
                            CLR
                          </button>
                        );
                      }
                      if (k === 'DEL') {
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={backspace}
                            className="col-span-2 h-11 rounded-lg bg-amber-50 border border-amber-200 font-plc font-bold text-xs text-amber-800 inline-flex items-center justify-center gap-1 active:bg-amber-100 cursor-pointer"
                          >
                            <Delete className="w-4 h-4" />
                            <span>DEL</span>
                          </button>
                        );
                      }
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => appendToken(k)}
                          className="h-11 rounded-lg bg-white border border-slate-300 font-plc font-bold text-base text-slate-800 active:bg-slate-200 cursor-pointer shadow-2xs"
                        >
                          {k}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
            </div>
          )}

          {spec && (
            <div className="text-[11px] text-slate-600 bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-1.5">
              <strong className="font-plc text-[#00449E]">{spec.syntax}</strong> —{' '}
              {language === 'th' ? spec.descTh : spec.descEn}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={handleClear}
            className="h-11 px-3.5 rounded-xl border border-rose-300 bg-white text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.clearCellBtn}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOperandModalOpen(false)}
              className="h-11 px-4 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer"
            >
              {t.cancelBtn}
            </button>
            <button
              type="button"
              onClick={handleApplyStructured}
              className="h-11 px-5 rounded-xl bg-[#00449E] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-blue-800 cursor-pointer shadow-xs"
            >
              <Check className="w-4 h-4" />
              <span>{t.applyBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
