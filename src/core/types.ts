export type PlcModelId = 'KV-8000' | 'KV-7500' | 'KV-5500' | 'KV-N60' | 'KV-X550';

export type DeviceType = 'R' | 'MR' | 'LR' | 'CR' | 'T' | 'C' | 'DM' | 'EM' | 'CM';

export type CellKind =
  | 'empty'
  | 'hline'
  | 'contact_no'
  | 'contact_nc'
  | 'contact_p'
  | 'contact_f'
  | 'mep'
  | 'mef'
  | 'inv'
  | 'cmp_eq'
  | 'cmp_ne'
  | 'cmp_lt'
  | 'cmp_le'
  | 'cmp_gt'
  | 'cmp_ge'
  | 'coil_out'
  | 'coil_oub'
  | 'coil_set'
  | 'coil_res'
  | 'coil_difu'
  | 'coil_difd'
  | 'tmr'
  | 'tmh'
  | 'tms'
  | 'cnt'
  | 'mov'
  | 'fmov'
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'inc'
  | 'dec'
  | 'cmp'
  | 'mc'
  | 'mcr'
  | 'end';

export interface LadderCell {
  kind: CellKind;
  operand?: string;
  operand2?: string;
  operand3?: string;
  oneShot?: boolean;
}

export interface LadderRung {
  id: string;
  comment: string;
  disabled?: boolean;
  rows: LadderCell[][];
  verticals: boolean[][];
}

export interface IoSwitchConfig {
  address: string;
  mode: 'PB' | 'SW';
  labelTh: string;
  labelEn: string;
}

export interface LadderProgram {
  name: string;
  plcModel: PlcModelId;
  rungs: LadderRung[];
  comments: Record<string, string>;
  ioConfig: IoSwitchConfig[];
}

export interface CompileDiagnostic {
  severity: 'error' | 'warning' | 'info';
  code: string;
  messageKey: string;
  message: string;
  rungIndex?: number;
  row?: number;
  col?: number;
}

export interface DeviceUsageSite {
  rungIndex: number;
  row: number;
  col: number;
  kind: CellKind;
  access: 'read' | 'write' | 'readwrite';
}

export interface DeviceUsageEntry {
  address: string;
  deviceType: DeviceType;
  usages: DeviceUsageSite[];
}

export interface CompileResult {
  ok: boolean;
  errorCount: number;
  warningCount: number;
  diagnostics: CompileDiagnostic[];
  usage: DeviceUsageEntry[];
  doubleCoils: string[];
}

export interface PowerFlowSnapshot {
  nodePower: boolean[][];
  cellActive: boolean[][];
  verticalActive: boolean[][];
}

export interface TimerState {
  preset: number;
  current: number;
  bit: boolean;
  unitMs: number;
  accumMs: number;
  running: boolean;
}

export interface CounterState {
  preset: number;
  current: number;
  bit: boolean;
}

export type OperatingMode = 'edit' | 'simulator' | 'sim-edit';
export type SimRunState = 'RUN' | 'PROG' | 'PAUSE';
export type Language = 'th' | 'en';

export type InstructionCategory =
  | 'contact'
  | 'compare_inline'
  | 'coil'
  | 'timer_counter'
  | 'math_data'
  | 'control';

export interface InstructionSpec {
  kind: Exclude<CellKind, 'empty'>;
  mnemonic: string;
  aliases: string[];
  category: InstructionCategory;
  arity: 0 | 1 | 2 | 3;
  supportsOneShot: boolean;
  isOutput: boolean;
  unitMs?: number;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
  syntax: string;
  shortcut?: string;
}

export interface PlcModelProfile {
  id: PlcModelId;
  seriesName: string;
  taglineTh: string;
  taglineEn: string;
  defaultInputs: string[];
  defaultOutputs: string[];
  maxR: number;
  maxMR: number;
  maxLR: number;
  maxCR: number;
  maxT: number;
  maxC: number;
  maxDM: number;
  maxEM: number;
  maxCM: number;
  baseScanMs: number;
}

export interface ParsedOperand {
  raw: string;
  valid: boolean;
  kind: 'device' | 'const' | 'invalid';
  deviceType?: DeviceType;
  number?: number;
  bitIndex?: number;
  constValue?: number;
  normalized: string;
  errorReason?: string;
}

export interface SimSnapshot {
  runState: SimRunState;
  scanCount: number;
  lastScanMs: number;
  minScanMs: number;
  maxScanMs: number;
  bits: Record<string, boolean>;
  words: Record<string, number>;
  timers: Record<string, TimerState>;
  counters: Record<string, CounterState>;
  forcedBits: Record<string, boolean>;
  powerFlows: PowerFlowSnapshot[];
}

export interface TimingTraceSample {
  timestampMs: number;
  scanCount: number;
  bits: Record<string, boolean>;
  words: Record<string, number>;
}
