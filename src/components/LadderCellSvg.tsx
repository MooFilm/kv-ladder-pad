import React from 'react';
import { getInstructionSpec, isUnassignedOperand, parseOperand } from '../core/devices.ts';
import type { CounterState, LadderCell, TimerState } from '../core/types.ts';

interface LadderCellSvgProps {
  cell: LadderCell;
  leftHot: boolean;
  cellActive: boolean;
  isSim: boolean;
  zeroSuppress: boolean;
  selected: boolean;
  comment?: string;
  timerState?: TimerState;
  counterState?: CounterState;
  isForced?: boolean;
  forcedValue?: boolean;
}

function fmtOp(raw: string | undefined, zeroSuppress: boolean): string {
  if (!raw) return '';
  if (isUnassignedOperand(raw)) return '???';
  const p = parseOperand(raw, { allowBareNumber: true, zeroSuppress });
  return p.valid ? p.normalized : raw;
}

export const LadderCellSvg: React.FC<LadderCellSvgProps> = ({
  cell,
  leftHot,
  cellActive,
  isSim,
  zeroSuppress,
  selected,
  comment,
  timerState,
  counterState,
  isForced,
  forcedValue,
}) => {
  const hasUnassigned =
    isUnassignedOperand(cell.operand) ||
    isUnassignedOperand(cell.operand2) ||
    isUnassignedOperand(cell.operand3);

  const wireIdle = hasUnassigned ? '#e11d48' : '#334155';
  const wireHot = '#009944';
  const coilHot = '#d97706';

  const leftColor = isSim && leftHot ? wireHot : '#334155';
  const activeColor = isSim && cellActive ? wireHot : wireIdle;
  const coilColor = isSim && cellActive ? coilHot : wireIdle;

  const op1 = fmtOp(cell.operand, zeroSuppress);
  const op2 = fmtOp(cell.operand2, zeroSuppress);
  const op3 = fmtOp(cell.operand3, zeroSuppress);
  const spec = getInstructionSpec(cell.kind);
  const prefix = cell.oneShot ? '@' : '';

  if (cell.kind === 'empty') {
    return (
      <div className="w-full h-full flex items-center justify-center">
        {selected && <div className="w-2.5 h-2.5 rounded-full bg-[#00449E]/40" />}
      </div>
    );
  }

  const renderGraphic = () => {
    switch (cell.kind) {
      case 'hline':
        return (
          <svg viewBox="0 0 100 44" className="w-full h-9">
            <line
              x1="0"
              y1="22"
              x2="100"
              y2="22"
              stroke={activeColor}
              strokeWidth={isSim && cellActive ? 3.2 : 2.2}
            />
          </svg>
        );

      case 'contact_no':
      case 'contact_nc':
      case 'contact_p':
      case 'contact_f':
        return (
          <svg viewBox="0 0 100 44" className="w-full h-9">
            {isSim && cellActive && (
              <rect x="33" y="10" width="34" height="24" rx="4" fill="#10b981" fillOpacity="0.16" />
            )}
            <line x1="0" y1="22" x2="40" y2="22" stroke={leftColor} strokeWidth={isSim && leftHot ? 3 : 2.2} />
            <line x1="60" y1="22" x2="100" y2="22" stroke={activeColor} strokeWidth={isSim && cellActive ? 3 : 2.2} />
            <line x1="40" y1="9" x2="40" y2="35" stroke={activeColor} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="60" y1="9" x2="60" y2="35" stroke={activeColor} strokeWidth="2.8" strokeLinecap="round" />
            {cell.kind === 'contact_nc' && (
              <line x1="62" y1="10" x2="38" y2="34" stroke={activeColor} strokeWidth="2.4" strokeLinecap="round" />
            )}
            {cell.kind === 'contact_p' && (
              <text x="50" y="26" textAnchor="middle" fill={activeColor} className="font-plc text-[13px] font-bold">
                P
              </text>
            )}
            {cell.kind === 'contact_f' && (
              <text x="50" y="26" textAnchor="middle" fill={activeColor} className="font-plc text-[13px] font-bold">
                F
              </text>
            )}
          </svg>
        );

      case 'mep':
      case 'mef':
      case 'inv':
        return (
          <svg viewBox="0 0 100 44" className="w-full h-9">
            <line x1="0" y1="22" x2="40" y2="22" stroke={leftColor} strokeWidth={isSim && leftHot ? 3 : 2.2} />
            <line x1="60" y1="22" x2="100" y2="22" stroke={activeColor} strokeWidth={isSim && cellActive ? 3 : 2.2} />
            <rect x="38" y="10" width="24" height="24" rx="4" fill="#ffffff" stroke={activeColor} strokeWidth="2" />
            <text x="50" y="27" textAnchor="middle" fill={activeColor} className="font-plc text-[14px] font-bold">
              {cell.kind === 'mep' ? '↑' : cell.kind === 'mef' ? '↓' : '/'}
            </text>
          </svg>
        );

      case 'cmp_eq':
      case 'cmp_ne':
      case 'cmp_lt':
      case 'cmp_le':
      case 'cmp_gt':
      case 'cmp_ge': {
        const sym = cell.kind === 'cmp_eq' ? '=' : cell.kind === 'cmp_ne' ? '<>' : cell.kind === 'cmp_lt' ? '<' : cell.kind === 'cmp_le' ? '<=' : cell.kind === 'cmp_gt' ? '>' : '>=';
        return (
          <svg viewBox="0 0 100 44" className="w-full h-9">
            <line x1="0" y1="22" x2="14" y2="22" stroke={leftColor} strokeWidth="2.4" />
            <line x1="86" y1="22" x2="100" y2="22" stroke={activeColor} strokeWidth="2.4" />
            <rect
              x="14"
              y="6"
              width="72"
              height="32"
              rx="4"
              fill={isSim && cellActive ? '#dcfce7' : '#f8fafc'}
              stroke={activeColor}
              strokeWidth="2"
            />
            <text x="50" y="18" textAnchor="middle" fill="#0f172a" className="font-plc text-[10px] font-bold">
              {sym} {op1}
            </text>
            <text x="50" y="31" textAnchor="middle" fill="#475569" className="font-plc text-[10px]">
              {op2}
            </text>
          </svg>
        );
      }

      case 'coil_out':
      case 'coil_oub':
      case 'coil_set':
      case 'coil_res':
      case 'coil_difu':
      case 'coil_difd': {
        const tag =
          cell.kind === 'coil_set'
            ? 'S'
            : cell.kind === 'coil_res'
              ? 'R'
              : cell.kind === 'coil_difu'
                ? '↑'
                : cell.kind === 'coil_difd'
                  ? '↓'
                  : '';
        return (
          <svg viewBox="0 0 100 44" className="w-full h-9">
            {isSim && cellActive && (
              <circle cx="50" cy="22" r="16" fill="#f59e0b" fillOpacity="0.2" />
            )}
            <line x1="0" y1="22" x2="35" y2="22" stroke={leftColor} strokeWidth={isSim && leftHot ? 3 : 2.2} />
            <line x1="65" y1="22" x2="100" y2="22" stroke={coilColor} strokeWidth={isSim && cellActive ? 3 : 2.2} />
            <path d="M 41 10 A 13 13 0 0 0 41 34" stroke={coilColor} strokeWidth="2.8" fill="none" strokeLinecap="round" />
            <path d="M 59 10 A 13 13 0 0 1 59 34" stroke={coilColor} strokeWidth="2.8" fill="none" strokeLinecap="round" />
            {cell.kind === 'coil_oub' && (
              <line x1="58" y1="11" x2="42" y2="33" stroke={coilColor} strokeWidth="2.3" />
            )}
            {tag && (
              <text x="50" y="26" textAnchor="middle" fill={coilColor} className="font-plc text-[12px] font-bold">
                {tag}
              </text>
            )}
          </svg>
        );
      }

      default: {
        // Instruction boxes: TMR, TMH, TMS, C, MOV, FMOV, ADD, SUB, MUL, DIV, INC, DEC, CMP, MC, MCR, END
        const title = `${prefix}${spec?.mnemonic ?? cell.kind.toUpperCase()}`;
        const argsStr = [op1, op2, op3].filter(Boolean).join(' ');
        const isLit = isSim && (cellActive || timerState?.bit || counterState?.bit);
        return (
          <svg viewBox="0 0 100 44" className="w-full h-9">
            <line x1="0" y1="22" x2="8" y2="22" stroke={leftColor} strokeWidth="2.4" />
            <line x1="92" y1="22" x2="100" y2="22" stroke={isLit ? coilHot : wireIdle} strokeWidth="2.4" />
            <rect
              x="8"
              y="5"
              width="84"
              height="34"
              rx="4"
              fill={
                timerState?.bit || counterState?.bit
                  ? '#fef3c7'
                  : isSim && cellActive
                    ? '#dcfce7'
                    : '#f8fafc'
              }
              stroke={
                timerState?.bit || counterState?.bit
                  ? coilHot
                  : isSim && cellActive
                    ? wireHot
                    : '#334155'
              }
              strokeWidth="2"
            />
            <text
              x="50"
              y="18"
              textAnchor="middle"
              fill="#00449E"
              className="font-plc text-[10px] font-bold"
            >
              {title}
            </text>
            <text
              x="50"
              y="32"
              textAnchor="middle"
              fill="#1e293b"
              className="font-plc text-[9.5px] font-medium"
            >
              {argsStr.length > 13 ? `${argsStr.slice(0, 12)}…` : argsStr || '—'}
            </text>
          </svg>
        );
      }
    }
  };

  return (
    <div className="w-full flex flex-col items-center justify-center relative py-0.5">
      {/* Top Address Badge */}
      <div className="h-4 flex items-center justify-center gap-1 max-w-full px-1">
        {cell.kind !== 'hline' &&
          (isUnassignedOperand(cell.operand) ? (
            <span className="px-1.5 rounded bg-rose-100 border border-rose-400 text-rose-700 font-plc text-[10px] font-bold">
              ???
            </span>
          ) : (
            <span
              className={`font-plc text-[11px] font-bold truncate ${
                isSim && (cellActive || timerState?.bit || counterState?.bit)
                  ? 'text-emerald-700'
                  : 'text-[#00449E]'
              }`}
            >
              {spec?.category === 'math_data' || spec?.category === 'timer_counter'
                ? op1 || spec.mnemonic
                : op1 || `${prefix}${spec?.mnemonic ?? ''}`}
            </span>
          ))}
        {isForced && (
          <span
            className={`px-1 rounded text-[9px] font-plc font-bold ${
              forcedValue ? 'bg-amber-500 text-white' : 'bg-rose-600 text-white'
            }`}
          >
            F:{forcedValue ? '1' : '0'}
          </span>
        )}
      </div>

      {/* SVG Schematic */}
      {renderGraphic()}

      {/* Bottom Live Value / Device Comment */}
      <div className="h-4 flex items-center justify-center max-w-full px-1">
        {isSim && timerState ? (
          <span
            className={`font-plc text-[10px] font-bold px-1.5 rounded ${
              timerState.bit
                ? 'bg-amber-500 text-white'
                : timerState.running
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {timerState.current}/{timerState.preset}
          </span>
        ) : isSim && counterState ? (
          <span
            className={`font-plc text-[10px] font-bold px-1.5 rounded ${
              counterState.bit ? 'bg-amber-500 text-white' : 'bg-blue-50 text-blue-700'
            }`}
          >
            {counterState.current}/{counterState.preset}
          </span>
        ) : comment ? (
          <span className="text-[10px] text-slate-500 truncate max-w-[90px]" title={comment}>
            {comment}
          </span>
        ) : null}
      </div>
    </div>
  );
};
