import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Delete,
  SlidersHorizontal,
  Trash2,
  Zap,
} from 'lucide-react';
import { getInstructionSpec, INSTRUCTIONS_CATALOG, parseOperand } from '../core/devices.ts';
import type { CellKind } from '../core/types.ts';
import { usePlcStore } from '../store/usePlcStore.ts';

const FUN_KINDS: Exclude<CellKind, 'empty'>[] = [
  'contact_p',
  'contact_f',
  'mep',
  'mef',
  'inv',
  'coil_oub',
  'coil_difu',
  'coil_difd',
  'tmh',
  'tms',
  'cmp_eq',
  'cmp_ne',
  'cmp_lt',
  'cmp_le',
  'cmp_gt',
  'cmp_ge',
  'mov',
  'fmov',
  'add',
  'sub',
  'mul',
  'div',
  'inc',
  'dec',
  'cmp',
  'mc',
  'mcr',
  'end',
];

const BASIC_CHIPS_OP1 = ['R000', 'R001', 'R002', 'R500', 'R501', 'R502', 'MR000', 'T000', 'C000', 'DM0000'];
const ADV_CHIPS_OP1 = ['CR2002', 'CR2005', 'CR2006', 'LR000', 'EM0000'];
const PRESET_DEST_CHIPS = ['#0', '#1', '#5', '#10', '#20', '#50', '#100', 'DM0000', 'DM0002', 'DM0010'];

export const KvKeypadDeck: React.FC = () => {
  const {
    program,
    mode,
    language,
    selection,
    entryKind,
    entryOp1,
    entryOp2,
    entryOp3,
    entryOneShot,
    entryActiveSlot,
    entryError,
    entryFunExpanded,
    startEntryCommand,
    setEntryActiveSlot,
    nextEntrySlot,
    toggleEntryOneShot,
    setEntryFunExpanded,
    entryAppendToken,
    entrySetSlotValue,
    entryBackspace,
    entryClearSlot,
    commitEntry,
    moveSelection,
    clearSelectedCell,
  } = usePlcStore();

  const [showAdvanced, setShowAdvanced] = useState(false);

  const spec = getInstructionSpec(entryKind);
  const arity = spec?.arity ?? 1;
  const disabled = mode === 'simulator';

  const usedInProgram = Array.from(
    new Set(
      program.rungs.flatMap((r) =>
        r.rows.flatMap((row) =>
          row
            .flatMap((c) => [c.operand, c.operand2, c.operand3])
            .filter(
              (op): op is string =>
                Boolean(op && !op.startsWith('#') && !op.startsWith('$') && op !== '???'),
            )
            .map((op) => parseOperand(op).normalized || op),
        ),
      ),
    ),
  );

  const slot1Chips = Array.from(
    new Set([
      ...usedInProgram,
      ...BASIC_CHIPS_OP1,
      ...(showAdvanced ? ADV_CHIPS_OP1 : []),
    ]),
  ).slice(0, 14);
  const suggestionChips = entryActiveSlot === 1 ? slot1Chips : PRESET_DEST_CHIPS;

  const prefixBtn =
    'h-10 rounded-lg bg-white border border-slate-300 font-plc font-bold text-xs text-[#00449E] hover:bg-blue-50 active:bg-blue-100 active:scale-95 transition cursor-pointer shadow-2xs disabled:opacity-45';
  const macroBtn =
    'h-10 rounded-lg bg-blue-50 border border-blue-200 font-plc font-bold text-xs text-[#00449E] hover:bg-blue-100 active:scale-95 transition cursor-pointer shadow-2xs disabled:opacity-45';
  const numBtn =
    'h-10 rounded-lg bg-white border border-slate-300 font-plc font-bold text-sm text-slate-900 hover:bg-slate-50 active:bg-slate-200 active:scale-95 transition cursor-pointer shadow-2xs disabled:opacity-45';

  return (
    <div className="bg-[#ECEFF4] select-none">
      {/* Top Strip: High-Contrast KV LCD Entry Bar (ZERO <input> tags) */}
      <div className="bg-[#161E2E] text-white px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-plc text-[11px] font-bold text-sky-300 shrink-0">
            R{selection.rungIndex + 1}·R{selection.row + 1}C{selection.col + 1}
          </span>

          {spec?.supportsOneShot && (
            <button
              type="button"
              disabled={disabled}
              onClick={toggleEntryOneShot}
              className={`h-7 px-2 rounded font-plc text-[11px] font-bold inline-flex items-center gap-0.5 cursor-pointer border ${
                entryOneShot
                  ? 'bg-amber-500 border-amber-400 text-slate-950'
                  : 'bg-slate-800 border-slate-600 text-slate-300'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>@</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setEntryFunExpanded(!entryFunExpanded)}
            className="h-7 px-2.5 rounded bg-[#0052CC] hover:bg-blue-600 font-plc text-xs font-bold text-white shrink-0 cursor-pointer"
          >
            {spec?.mnemonic ?? 'LD'}
          </button>

          {([1, 2, 3] as const).slice(0, arity).map((slotIdx) => {
            const val = slotIdx === 1 ? entryOp1 : slotIdx === 2 ? entryOp2 : entryOp3;
            const active = entryActiveSlot === slotIdx;
            return (
              <button
                key={slotIdx}
                type="button"
                disabled={disabled}
                onClick={() => setEntryActiveSlot(slotIdx)}
                className={`h-8 min-w-[80px] px-2.5 rounded-md font-plc text-xs font-bold inline-flex items-center justify-between gap-1 border transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 border-emerald-400 text-emerald-300 ring-1 ring-emerald-400/50'
                    : 'bg-slate-800/90 border-slate-600 text-slate-200 hover:border-slate-400'
                }`}
              >
                <span className="text-[9px] text-slate-400 mr-0.5">Op{slotIdx}</span>
                <span className="flex-1 text-left tracking-wide">
                  {val ? val : <span className="text-rose-400">???</span>}
                  {active && <span className="animate-pulse text-emerald-400 ml-0.5">▌</span>}
                </span>
              </button>
            );
          })}

          {entryError ? (
            <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-500 text-rose-200 text-[11px] font-medium">
              {entryError}
            </span>
          ) : (
            <span className="hidden lg:inline text-[11px] text-slate-400 truncate">
              {language === 'th'
                ? 'แตะแอดเดรสด้านล่าง หรือกด ✓ ตกลง เพื่อวาง ???'
                : 'Tap device below or ✓ Apply to leave ???'}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => commitEntry()}
          className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-plc text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-xs active:scale-95"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{language === 'th' ? '✓ ตกลง (Enter)' : '✓ Apply'}</span>
        </button>
      </div>

      {/* 1-Tap Quick Suggestion Chips */}
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border-b border-slate-200 overflow-x-auto ladder-scroll">
        <span className="text-[10px] font-bold text-slate-400 shrink-0 uppercase">
          {entryActiveSlot === 1 ? (language === 'th' ? 'แตะเลือก:' : 'Quick:') : 'Presets:'}
        </span>
        {suggestionChips.map((chip) => {
          const comment = program.comments[chip];
          return (
            <button
              key={chip}
              type="button"
              disabled={disabled}
              onClick={() => entrySetSlotValue(chip)}
              className="h-8 px-2.5 rounded-md bg-slate-100 hover:bg-blue-100 border border-slate-200 font-plc text-xs font-bold text-[#00449E] shrink-0 inline-flex items-center gap-1 cursor-pointer active:scale-95"
            >
              <span>{chip}</span>
              {comment && (
                <span className="text-[10px] font-sans font-normal text-slate-500 max-w-[74px] truncate">
                  {comment}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Expandable FUN Drawer OR Simplified 2-Zone KV Touch Keypad */}
      {entryFunExpanded ? (
        <div className="p-2.5 space-y-2 bg-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#00449E]">
              {language === 'th'
                ? 'ชุดคำสั่งประยุกต์ FUN (แตะเลือกเพื่อวางลงแลดเดอร์)'
                : 'Applied Instructions FUN (Tap to place)'}
            </span>
            <button
              type="button"
              onClick={() => setEntryFunExpanded(false)}
              className="h-7 px-2.5 rounded bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
            >
              {language === 'th' ? 'ปิด FUN' : 'Close'}
            </button>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
            {FUN_KINDS.map((k) => {
              const s = INSTRUCTIONS_CATALOG.find((x) => x.kind === k);
              if (!s) return null;
              return (
                <button
                  key={k}
                  type="button"
                  disabled={disabled}
                  onClick={() => startEntryCommand(s.kind)}
                  className={`p-1.5 rounded-lg border text-left transition cursor-pointer ${
                    entryKind === k
                      ? 'bg-[#00449E] border-[#00449E] text-white'
                      : 'bg-white border-slate-300 text-slate-800 hover:border-[#00449E]'
                  }`}
                >
                  <div className="font-plc text-xs font-bold">{s.mnemonic}</div>
                  <div className="text-[9px] opacity-80 truncate">
                    {language === 'th' ? s.labelTh : s.labelEn}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-2 grid grid-cols-1 md:grid-cols-12 gap-2">
          {/* Left Zone: Basic/Advanced Device Prefixes & D-Pad */}
          <div className="md:col-span-6 space-y-1.5">
            {/* Row 1: Core Basic Devices */}
            <div className="grid grid-cols-6 gap-1.5">
              {['R', 'MR', 'T', 'C', 'DM', '#'].map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={disabled}
                  onClick={() => entryAppendToken(p)}
                  className={prefixBtn}
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Row 2: Fast 2-Tap Prefixes OR Advanced System Prefixes */}
            {showAdvanced ? (
              <div className="grid grid-cols-6 gap-1.5">
                {['LR', 'CR', 'EM', 'CM', '.', 'CR2006'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={disabled}
                    onClick={() => entryAppendToken(p)}
                    className={macroBtn}
                  >
                    {p}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-6 gap-1.5">
                {['R00', 'R50', 'MR00', 'T00', 'C00', 'DM00'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={disabled}
                    onClick={() => entryAppendToken(m)}
                    className={macroBtn}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}

            {/* Row 3: D-Pad + Advanced Toggle + DEL */}
            <div className="grid grid-cols-6 gap-1.5">
              <button
                type="button"
                onClick={() => moveSelection(0, -1)}
                aria-label="Move Left"
                className="h-10 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 inline-flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => moveSelection(-1, 0)}
                aria-label="Move Up"
                className="h-10 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 inline-flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => moveSelection(1, 0)}
                aria-label="Move Down"
                className="h-10 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 inline-flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => moveSelection(0, 1)}
                aria-label="Move Right"
                className="h-10 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 inline-flex items-center justify-center cursor-pointer active:scale-95"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className={`h-10 rounded-lg text-[10px] font-bold inline-flex items-center justify-center gap-0.5 border cursor-pointer active:scale-95 ${
                  showAdvanced
                    ? 'bg-[#00449E] border-[#00449E] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{language === 'th' ? 'ขั้นสูง' : 'Adv'}</span>
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={clearSelectedCell}
                className="h-10 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-plc text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-rose-100 cursor-pointer active:scale-95"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>DEL</span>
              </button>
            </div>
          </div>

          {/* Right Zone: Clean 4x4 Tactile Numpad */}
          <div className="md:col-span-6 grid grid-cols-4 gap-1.5">
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('7')} className={numBtn}>7</button>
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('8')} className={numBtn}>8</button>
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('9')} className={numBtn}>9</button>
            <button
              type="button"
              disabled={disabled}
              onClick={entryBackspace}
              aria-label="Backspace"
              className="h-10 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-plc text-xs font-bold inline-flex items-center justify-center gap-1 hover:bg-amber-100 cursor-pointer active:scale-95"
            >
              <Delete className="w-4 h-4" />
              <span>⌫</span>
            </button>

            <button type="button" disabled={disabled} onClick={() => entryAppendToken('4')} className={numBtn}>4</button>
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('5')} className={numBtn}>5</button>
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('6')} className={numBtn}>6</button>
            <button
              type="button"
              disabled={disabled}
              onClick={entryClearSlot}
              className="h-10 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-plc text-xs font-bold hover:bg-rose-100 cursor-pointer active:scale-95"
            >
              CLR
            </button>

            <button type="button" disabled={disabled} onClick={() => entryAppendToken('1')} className={numBtn}>1</button>
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('2')} className={numBtn}>2</button>
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('3')} className={numBtn}>3</button>
            <button
              type="button"
              disabled={disabled || arity <= 1}
              onClick={nextEntrySlot}
              className="h-10 rounded-lg bg-white border border-slate-300 text-[#00449E] font-plc text-[11px] font-bold hover:bg-blue-50 disabled:opacity-40 cursor-pointer active:scale-95"
            >
              {language === 'th' ? 'ถัดไป ⇥' : 'Slot ⇥'}
            </button>

            <button type="button" disabled={disabled} onClick={() => entryAppendToken('0')} className={numBtn}>0</button>
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('00')} className={numBtn}>00</button>
            <button type="button" disabled={disabled} onClick={() => entryAppendToken('-')} className={numBtn}>-</button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => commitEntry()}
              className="h-10 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-plc text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer shadow-xs active:scale-95"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{language === 'th' ? 'ตกลง' : 'Apply'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
