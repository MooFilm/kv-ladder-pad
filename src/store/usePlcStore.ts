import { create } from 'zustand';
import type {
  CellKind,
  CompileResult,
  IoSwitchConfig,
  LadderCell,
  LadderProgram,
  Language,
  OperatingMode,
  PlcModelId,
  SimRunState,
  SimSnapshot,
  TimingTraceSample,
} from '../core/types.ts';
import {
  getInstructionSpec,
  isOutputCellKind,
  isReadOnlySystemDevice,
  isUnassignedOperand,
  parseOperand,
  UNASSIGNED_OPERAND,
} from '../core/devices.ts';
import { compileProgram } from '../core/compiler.ts';
import {
  addParallelOutputAtRung,
  cloneRung,
  createEmptyCell,
  createEmptyRung,
  createPlaceholderCell,
  insertOrBranchAtCell,
  insertRowInRung,
  OUTPUT_COL,
  parseDirectInput,
  removeRowFromRung,
  RUNG_COLS,
  setCellInRung,
  toggleVerticalAtCursor,
} from '../core/ladderUtils.ts';
import { ladderToMnemonic, mnemonicToLadder } from '../core/mnemonic.ts';
import { PlcSimulator } from '../core/simulator.ts';
import { cloneProgram, SAMPLE_LESSONS } from '../data/samples.ts';
import { createPracticeBlankProgram, getTutorialForLesson } from '../data/tutorials.ts';

export type WorkspaceView = 'ladder' | 'mnemonic' | 'comments' | 'usage';
export type MonitorTab = 'keypad' | 'io' | 'watch' | 'batch' | 'chart' | 'output' | 'guide';

const STORAGE_KEY = 'kv_ladder_pad_v1';
const MAX_HISTORY = 40;
const MAX_CHART_POINTS = 160;

const simulator = new PlcSimulator();

const FULL_DEVICE_MACROS = new Set(['CR2002', 'CR2005', 'CR2006']);
const FAST_PREFIX_MACROS = new Set(['R00', 'R50', 'MR00', 'T00', 'C00', 'DM00']);
const PURE_DEVICE_PREFIXES = new Set(['R', 'MR', 'LR', 'CR', 'T', 'C', 'DM', 'EM', 'CM', '#']);

interface PersistedState {
  program: LadderProgram;
  activeSampleId: string;
  language: Language;
  zeroSuppress: boolean;
  watchList: string[];
  chartChannels: string[];
  batchStartAddress: string;
}

function loadInitialPersistedState(): PersistedState {
  const fallback: PersistedState = {
    program: cloneProgram(SAMPLE_LESSONS[0].program),
    activeSampleId: SAMPLE_LESSONS[0].id,
    language: 'th',
    zeroSuppress: false,
    watchList: ['R000', 'R001', 'R500', 'MR000', 'T000', 'C000', 'DM0000', 'CR2005', 'CR2006'],
    chartChannels: ['R000', 'R001', 'R500', 'T000'],
    batchStartAddress: 'R000',
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      parsed.program &&
      Array.isArray(parsed.program.rungs) &&
      parsed.program.rungs.length > 0
    ) {
      return {
        ...fallback,
        ...parsed,
      };
    }
  } catch {
    // Ignore corrupt storage cleanly
  }
  return fallback;
}

function saveToStorage(state: {
  program: LadderProgram;
  activeSampleId: string;
  language: Language;
  zeroSuppress: boolean;
  watchList: string[];
  chartChannels: string[];
  batchStartAddress: string;
}) {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedState = {
      program: state.program,
      activeSampleId: state.activeSampleId,
      language: state.language,
      zeroSuppress: state.zeroSuppress,
      watchList: state.watchList,
      chartChannels: state.chartChannels,
      batchStartAddress: state.batchStartAddress,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage quota or private mode
  }
}

export interface CellSelection {
  rungIndex: number;
  row: number;
  col: number;
}

function deriveEntryFromCell(
  program: LadderProgram,
  sel: CellSelection,
): {
  entryKind: Exclude<CellKind, 'empty'>;
  entryOp1: string;
  entryOp2: string;
  entryOp3: string;
  entryOneShot: boolean;
} {
  const cell = program.rungs[sel.rungIndex]?.rows[sel.row]?.[sel.col];
  if (cell && cell.kind !== 'empty' && cell.kind !== 'hline') {
    return {
      entryKind: cell.kind,
      entryOp1: isUnassignedOperand(cell.operand) ? '' : cell.operand ?? '',
      entryOp2: isUnassignedOperand(cell.operand2) ? '' : cell.operand2 ?? '',
      entryOp3: isUnassignedOperand(cell.operand3) ? '' : cell.operand3 ?? '',
      entryOneShot: Boolean(cell.oneShot),
    };
  }
  return {
    entryKind: sel.col === OUTPUT_COL ? 'coil_out' : 'contact_no',
    entryOp1: '',
    entryOp2: '',
    entryOp3: '',
    entryOneShot: false,
  };
}

export type TutorialMode = 'banner' | 'practice' | 'hidden';

interface PlcStoreState {
  program: LadderProgram;
  activeSampleId: string;
  mode: OperatingMode;
  tutorialMode: TutorialMode;
  language: Language;
  zeroSuppress: boolean;
  selection: CellSelection;
  activeView: WorkspaceView;
  bottomTab: MonitorTab;
  bottomOpen: boolean;
  sidebarOpen: boolean;
  helpModalOpen: boolean;
  dirtySinceConvert: boolean;
  compileResult: CompileResult;
  simSnapshot: SimSnapshot;
  watchList: string[];
  batchStartAddress: string;
  chartChannels: string[];
  chartHistory: TimingTraceSample[];
  historyPast: LadderProgram[];
  historyFuture: LadderProgram[];
  mnemonicDraft: string;
  mnemonicErrors: string[];
  statusToast: string | null;

  // Live KV Entry Console Draft (zero OS keyboard needed on iPad)
  entryKind: Exclude<CellKind, 'empty'>;
  entryOrBranch: boolean;
  entryOp1: string;
  entryOp2: string;
  entryOp3: string;
  entryOneShot: boolean;
  entryActiveSlot: 1 | 2 | 3;
  entryError: string | null;
  entryFunExpanded: boolean;

  // Navigation & UI
  setLanguage: (lang: Language) => void;
  setZeroSuppress: (val: boolean) => void;
  setActiveView: (view: WorkspaceView) => void;
  setBottomTab: (tab: MonitorTab) => void;
  setBottomOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  setHelpModalOpen: (open: boolean) => void;
  selectCell: (rungIndex: number, row: number, col: number) => void;
  moveSelection: (dr: number, dc: number) => void;
  clearToast: () => void;

  // Live KV Entry Console Actions
  syncEntryFromSelection: () => void;
  startEntryCommand: (
    kind: Exclude<CellKind, 'empty'>,
    options?: { orBranch?: boolean },
  ) => void;
  setEntryActiveSlot: (slot: 1 | 2 | 3) => void;
  nextEntrySlot: () => void;
  toggleEntryOrBranch: () => void;
  toggleEntryOneShot: () => void;
  setEntryFunExpanded: (open: boolean) => void;
  entryAppendToken: (token: string) => void;
  entrySetSlotValue: (val: string) => void;
  entryBackspace: () => void;
  entryClearSlot: () => void;
  commitEntry: () => boolean;
  toggleVerticalAtSelection: () => void;

  // Guided Practice Tutorial Actions
  startGuidedPractice: (lessonId?: string) => void;
  setTutorialMode: (mode: TutorialMode) => void;
  applyTutorialHint: (stepIndex: number) => void;

  // Program / Ladder editing
  setPlcModel: (model: PlcModelId) => void;
  loadSample: (sampleId: string) => void;
  newBlankProject: () => void;
  importProgramJson: (raw: string) => boolean;
  setCell: (rungIndex: number, row: number, col: number, cell: LadderCell) => void;
  setCellAtSelection: (cell: LadderCell) => void;
  clearSelectedCell: () => void;
  toggleVerticalLink: (rungIndex: number, rowIndex: number, colIndex: number) => void;
  addRung: (afterIndex?: number) => void;
  deleteRung: (rungIndex: number) => void;
  setRungComment: (rungIndex: number, comment: string) => void;
  addBranchRow: (rungIndex: number, afterRowIndex?: number) => void;
  removeBranchRow: (rungIndex: number, rowIndex: number) => void;
  setDeviceComment: (address: string, comment: string) => void;
  updateIoConfig: (config: IoSwitchConfig[]) => void;
  undo: () => void;
  redo: () => void;

  // Mnemonic 2-way sync
  setMnemonicDraft: (text: string) => void;
  syncMnemonicFromLadder: () => void;
  applyMnemonicToLadder: () => boolean;

  // Compile & Simulator
  convertProgram: () => CompileResult;
  setOperatingMode: (nextMode: OperatingMode) => void;
  setSimRunState: (state: SimRunState) => void;
  tickSimulation: (dtMs?: number) => void;
  stepOneScan: () => void;
  resetSimulation: () => void;
  setInputSwitch: (address: string, val: boolean) => void;
  forceBit: (address: string, val: boolean) => void;
  clearForceBit: (address: string) => void;
  clearAllForces: () => void;
  setSimWord: (address: string, val: number) => void;
  addWatchDevice: (address: string) => void;
  removeWatchDevice: (address: string) => void;
  setBatchStartAddress: (address: string) => void;
  setChartChannels: (channels: string[]) => void;
  clearChartHistory: () => void;
}

const initial = loadInitialPersistedState();
const initialCompile = compileProgram(initial.program);
const initialSimSnapshot = simulator.stepScan(initial.program, 0);
const initialEntry = deriveEntryFromCell(initial.program, { rungIndex: 0, row: 0, col: 0 });

function commitProgramMutation(
  state: PlcStoreState,
  nextProgram: LadderProgram,
  autoConvertIfOnline = true,
): Partial<PlcStoreState> {
  const past = [...state.historyPast, cloneProgram(state.program)].slice(-MAX_HISTORY);
  let compileResult = state.compileResult;
  let dirtySinceConvert = true;
  if (autoConvertIfOnline && state.mode === 'sim-edit') {
    compileResult = compileProgram(nextProgram);
    dirtySinceConvert = false;
  }
  saveToStorage({
    program: nextProgram,
    activeSampleId: state.activeSampleId,
    language: state.language,
    zeroSuppress: state.zeroSuppress,
    watchList: state.watchList,
    chartChannels: state.chartChannels,
    batchStartAddress: state.batchStartAddress,
  });

  return {
    program: nextProgram,
    historyPast: past,
    historyFuture: [],
    compileResult,
    dirtySinceConvert,
    mnemonicDraft: ladderToMnemonic(nextProgram.rungs),
  };
}

export const usePlcStore = create<PlcStoreState>((set, get) => ({
  program: initial.program,
  activeSampleId: initial.activeSampleId,
  mode: 'edit',
  tutorialMode: 'banner',
  language: initial.language,
  zeroSuppress: initial.zeroSuppress,
  selection: { rungIndex: 0, row: 0, col: 0 },
  activeView: 'ladder',
  bottomTab: 'keypad',
  bottomOpen: true,
  sidebarOpen: true,
  helpModalOpen: false,
  dirtySinceConvert: false,
  compileResult: initialCompile,
  simSnapshot: initialSimSnapshot,
  watchList: initial.watchList,
  batchStartAddress: initial.batchStartAddress,
  chartChannels: initial.chartChannels,
  chartHistory: [],
  historyPast: [],
  historyFuture: [],
  mnemonicDraft: ladderToMnemonic(initial.program.rungs),
  mnemonicErrors: [],
  statusToast: null,

  entryKind: initialEntry.entryKind,
  entryOrBranch: false,
  entryOp1: initialEntry.entryOp1,
  entryOp2: initialEntry.entryOp2,
  entryOp3: initialEntry.entryOp3,
  entryOneShot: initialEntry.entryOneShot,
  entryActiveSlot: 1,
  entryError: null,
  entryFunExpanded: false,

  setLanguage: (language) => {
    set({ language });
    saveToStorage({ ...get(), language });
  },

  setZeroSuppress: (zeroSuppress) => {
    set({ zeroSuppress });
    saveToStorage({ ...get(), zeroSuppress });
  },

  setActiveView: (activeView) => {
    if (activeView === 'mnemonic') {
      const text = ladderToMnemonic(get().program.rungs);
      set({ activeView, mnemonicDraft: text, mnemonicErrors: [] });
    } else {
      set({ activeView });
    }
  },

  setBottomTab: (bottomTab) => set({ bottomTab, bottomOpen: true }),
  setBottomOpen: (bottomOpen) => set({ bottomOpen }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setHelpModalOpen: (helpModalOpen) => set({ helpModalOpen }),
  clearToast: () => set({ statusToast: null }),

  selectCell: (rungIndex, row, col) => {
    const { program } = get();
    const safeRung = Math.max(0, Math.min(rungIndex, program.rungs.length - 1));
    const maxRow = program.rungs[safeRung].rows.length - 1;
    const safeRow = Math.max(0, Math.min(row, maxRow));
    const safeCol = Math.max(0, Math.min(col, OUTPUT_COL));
    const nextSel = { rungIndex: safeRung, row: safeRow, col: safeCol };
    const derived = deriveEntryFromCell(program, nextSel);
    set({
      selection: nextSel,
      ...derived,
      entryOrBranch: false,
      entryActiveSlot: 1,
      entryError: null,
    });
  },

  moveSelection: (dr, dc) => {
    const { selection, program } = get();
    let { rungIndex, row, col } = selection;
    col += dc;
    if (col < 0) {
      col = OUTPUT_COL;
      row -= 1;
    } else if (col > OUTPUT_COL) {
      col = 0;
      row += 1;
    }
    row += dr;

    while (row < 0 && rungIndex > 0) {
      rungIndex -= 1;
      row = program.rungs[rungIndex].rows.length - 1;
    }
    while (
      rungIndex < program.rungs.length - 1 &&
      row >= program.rungs[rungIndex].rows.length
    ) {
      row -= program.rungs[rungIndex].rows.length;
      rungIndex += 1;
    }

    row = Math.max(0, Math.min(row, program.rungs[rungIndex].rows.length - 1));
    const nextSel = { rungIndex, row, col };
    const derived = deriveEntryFromCell(program, nextSel);
    set({
      selection: nextSel,
      ...derived,
      entryOrBranch: false,
      entryActiveSlot: 1,
      entryError: null,
    });
  },

  syncEntryFromSelection: () => {
    const { program, selection } = get();
    const derived = deriveEntryFromCell(program, selection);
    set({
      ...derived,
      entryOrBranch: false,
      entryActiveSlot: 1,
      entryError: null,
    });
  },

  startEntryCommand: (kind, options) => {
    const st = get();
    if (st.mode === 'simulator') return;
    const spec = getInstructionSpec(kind);
    if (!spec) return;

    const nextProgram = cloneProgram(st.program);
    const rungIdx = st.selection.rungIndex;
    const rung = nextProgram.rungs[rungIdx];
    if (!rung) return;

    if (spec.arity === 0) {
      // Immediate placement for 0-operand wires/instructions (HLINE, MEP, MEF, INV, MC, MCR, END)
      nextProgram.rungs[rungIdx] = setCellInRung(
        rung,
        st.selection.row,
        st.selection.col,
        { kind },
      );

      let nextSel = st.selection;
      if (isOutputCellKind(kind)) {
        const nextRungIdx = rungIdx + 1;
        if (nextRungIdx < nextProgram.rungs.length) {
          nextSel = { rungIndex: nextRungIdx, row: 0, col: 0 };
        }
      } else {
        nextSel = {
          rungIndex: rungIdx,
          row: st.selection.row,
          col: Math.min(st.selection.col + 1, OUTPUT_COL),
        };
      }

      const derived = deriveEntryFromCell(nextProgram, nextSel);
      set({
        ...commitProgramMutation(st, nextProgram),
        selection: nextSel,
        ...derived,
        entryOrBranch: false,
        entryActiveSlot: 1,
        entryError: null,
        entryFunExpanded: false,
        bottomTab: 'keypad',
        bottomOpen: true,
      });
      return;
    }

    // Authentic KV STUDIO click-to-place: immediately drop symbol with ??? onto worksheet!
    const placeholder = createPlaceholderCell(kind);
    let targetSel: CellSelection;

    if (options?.orBranch && !isOutputCellKind(kind)) {
      const branched = insertOrBranchAtCell(
        rung,
        st.selection.row,
        st.selection.col,
        placeholder,
      );
      nextProgram.rungs[rungIdx] = branched.rung;
      targetSel = {
        rungIndex: rungIdx,
        row: branched.targetRow,
        col: branched.targetCol,
      };
    } else if (options?.orBranch && isOutputCellKind(kind)) {
      const parallelOut = addParallelOutputAtRung(
        rung,
        st.selection.row,
        placeholder,
      );
      nextProgram.rungs[rungIdx] = parallelOut.rung;
      targetSel = {
        rungIndex: rungIdx,
        row: parallelOut.targetRow,
        col: OUTPUT_COL,
      };
    } else if (isOutputCellKind(kind)) {
      nextProgram.rungs[rungIdx] = setCellInRung(
        rung,
        st.selection.row,
        OUTPUT_COL,
        placeholder,
      );
      targetSel = {
        rungIndex: rungIdx,
        row: st.selection.row,
        col: OUTPUT_COL,
      };
    } else {
      nextProgram.rungs[rungIdx] = setCellInRung(
        rung,
        st.selection.row,
        st.selection.col,
        placeholder,
      );
      targetSel = {
        rungIndex: rungIdx,
        row: st.selection.row,
        col: st.selection.col,
      };
    }

    set({
      ...commitProgramMutation(st, nextProgram),
      selection: targetSel,
      entryKind: kind,
      entryOrBranch: false,
      entryOp1: '',
      entryOp2: placeholder.operand2 ?? '',
      entryOp3: placeholder.operand3 ?? '',
      entryOneShot: false,
      entryActiveSlot: 1,
      entryError: null,
      entryFunExpanded: false,
      bottomTab: 'keypad',
      bottomOpen: true,
    });
  },

  setEntryActiveSlot: (entryActiveSlot) => set({ entryActiveSlot, entryError: null }),

  nextEntrySlot: () => {
    const st = get();
    const arity = getInstructionSpec(st.entryKind)?.arity ?? 1;
    if (arity <= 1) return;
    const next = (st.entryActiveSlot % arity) + 1;
    set({ entryActiveSlot: next as 1 | 2 | 3, entryError: null });
  },

  toggleEntryOrBranch: () =>
    set((s) => ({ entryOrBranch: !s.entryOrBranch, entryError: null })),

  toggleEntryOneShot: () =>
    set((s) => ({ entryOneShot: !s.entryOneShot, entryError: null })),

  setEntryFunExpanded: (entryFunExpanded) =>
    set({ entryFunExpanded, bottomTab: 'keypad', bottomOpen: true }),

  entryAppendToken: (token) => {
    const st = get();
    const up = token.toUpperCase();
    const cur =
      st.entryActiveSlot === 1
        ? st.entryOp1
        : st.entryActiveSlot === 2
          ? st.entryOp2
          : st.entryOp3;

    let next = cur;
    if (FULL_DEVICE_MACROS.has(up) || FAST_PREFIX_MACROS.has(up)) {
      next = up;
    } else if (PURE_DEVICE_PREFIXES.has(up)) {
      const suffix = cur.replace(/^[A-Z#$]+/, '');
      next = `${up}${suffix}`;
    } else if (up === '.') {
      if (!cur.includes('.') && cur.length > 0) {
        next = `${cur}.`;
      }
    } else if (up === '-') {
      if (cur === '' || cur === '#') {
        next = `${cur}-`;
      }
    } else {
      next = `${cur}${up}`;
    }

    set({
      entryError: null,
      ...(st.entryActiveSlot === 1
        ? { entryOp1: next }
        : st.entryActiveSlot === 2
          ? { entryOp2: next }
          : { entryOp3: next }),
    });
  },

  entrySetSlotValue: (val) => {
    const st = get();
    const norm = val.trim().toUpperCase();
    set({
      entryError: null,
      ...(st.entryActiveSlot === 1
        ? { entryOp1: norm }
        : st.entryActiveSlot === 2
          ? { entryOp2: norm }
          : { entryOp3: norm }),
    });
  },

  entryBackspace: () => {
    const st = get();
    if (st.entryActiveSlot === 1) {
      set({ entryOp1: st.entryOp1.slice(0, -1), entryError: null });
    } else if (st.entryActiveSlot === 2) {
      set({ entryOp2: st.entryOp2.slice(0, -1), entryError: null });
    } else {
      set({ entryOp3: st.entryOp3.slice(0, -1), entryError: null });
    }
  },

  entryClearSlot: () => {
    const st = get();
    set({
      entryError: null,
      ...(st.entryActiveSlot === 1
        ? { entryOp1: '' }
        : st.entryActiveSlot === 2
          ? { entryOp2: '' }
          : { entryOp3: '' }),
    });
  },

  commitEntry: () => {
    const st = get();
    if (st.mode === 'simulator') return false;
    const spec = getInstructionSpec(st.entryKind);
    if (!spec) return false;

    // Allow confirming with blank address -> falls back to UNASSIGNED_OPERAND ('???')
    const rawOp1 = spec.arity >= 1 ? st.entryOp1.trim() || UNASSIGNED_OPERAND : '';
    const rawOp2 = spec.arity >= 2 ? st.entryOp2.trim() || UNASSIGNED_OPERAND : '';
    const rawOp3 = spec.arity >= 3 ? st.entryOp3.trim() || UNASSIGNED_OPERAND : '';

    const command = [
      `${st.entryOneShot && spec.supportsOneShot ? '@' : ''}${spec.mnemonic}`,
      rawOp1,
      rawOp2,
      rawOp3,
    ]
      .filter(Boolean)
      .join(' ');

    const parsed = parseDirectInput(command, st.program.plcModel);
    if (!parsed.ok || !parsed.cell) {
      set({ entryError: parsed.error ?? 'Invalid instruction syntax' });
      return false;
    }

    for (const op of [parsed.cell.operand, parsed.cell.operand2, parsed.cell.operand3]) {
      if (!op || isUnassignedOperand(op)) continue;
      const p = parseOperand(op, { allowBareNumber: true, plcModel: st.program.plcModel });
      if (!p.valid) {
        set({ entryError: p.errorReason ?? `Invalid address "${op}"` });
        return false;
      }
    }

    // Immediate guard against driving read-only system bits (CR2002..CR2012, CM*)
    if (
      (parsed.cell.kind === 'coil_out' ||
        parsed.cell.kind === 'coil_oub' ||
        parsed.cell.kind === 'coil_set' ||
        parsed.cell.kind === 'coil_res' ||
        parsed.cell.kind === 'coil_difu' ||
        parsed.cell.kind === 'coil_difd') &&
      !isUnassignedOperand(parsed.cell.operand) &&
      isReadOnlySystemDevice(parsed.cell.operand)
    ) {
      set({
        entryError:
          st.language === 'th'
            ? `${parsed.cell.operand} เป็นรีเลย์ระบบอ่านอย่างเดียว (ห้ามใช้เป็น Coil)`
            : `${parsed.cell.operand} is read-only and cannot be driven as an output coil`,
      });
      return false;
    }

    const nextProgram = cloneProgram(st.program);
    const rungIdx = st.selection.rungIndex;
    const rung = nextProgram.rungs[rungIdx];
    if (!rung) return false;

    let nextSel: CellSelection;

    if (st.entryOrBranch && !isOutputCellKind(parsed.cell.kind)) {
      const branched = insertOrBranchAtCell(
        rung,
        st.selection.row,
        st.selection.col,
        parsed.cell,
      );
      nextProgram.rungs[rungIdx] = branched.rung;
      nextSel = {
        rungIndex: rungIdx,
        row: branched.targetRow,
        col: Math.min(branched.targetCol + 1, OUTPUT_COL - 1),
      };
    } else if (st.entryOrBranch && isOutputCellKind(parsed.cell.kind)) {
      const parallelOut = addParallelOutputAtRung(
        rung,
        st.selection.row,
        parsed.cell,
      );
      nextProgram.rungs[rungIdx] = parallelOut.rung;
      nextSel = {
        rungIndex: rungIdx,
        row: parallelOut.targetRow,
        col: OUTPUT_COL,
      };
    } else if (isOutputCellKind(parsed.cell.kind)) {
      nextProgram.rungs[rungIdx] = setCellInRung(
        rung,
        st.selection.row,
        OUTPUT_COL,
        parsed.cell,
      );
      const nextRungIdx = rungIdx + 1;
      const nextRung = nextProgram.rungs[nextRungIdx];
      const nextIsEnd = nextRung?.rows[0]?.[OUTPUT_COL]?.kind === 'end';
      if (!nextRung || nextIsEnd) {
        nextProgram.rungs.splice(nextRungIdx, 0, createEmptyRung());
      }
      nextSel = { rungIndex: nextRungIdx, row: 0, col: 0 };
    } else {
      nextProgram.rungs[rungIdx] = setCellInRung(
        rung,
        st.selection.row,
        st.selection.col,
        parsed.cell,
      );
      nextSel = {
        rungIndex: rungIdx,
        row: st.selection.row,
        col: Math.min(st.selection.col + 1, OUTPUT_COL),
      };
    }

    const derived = deriveEntryFromCell(nextProgram, nextSel);
    set({
      ...commitProgramMutation(st, nextProgram),
      selection: nextSel,
      ...derived,
      entryOrBranch: false,
      entryActiveSlot: 1,
      entryError: null,
      entryFunExpanded: false,
    });
    return true;
  },

  toggleVerticalAtSelection: () => {
    const st = get();
    if (st.mode === 'simulator') return;
    const nextProgram = cloneProgram(st.program);
    const rung = nextProgram.rungs[st.selection.rungIndex];
    if (!rung) return;
    nextProgram.rungs[st.selection.rungIndex] = toggleVerticalAtCursor(
      rung,
      st.selection.row,
      st.selection.col,
    );
    set(commitProgramMutation(st, nextProgram));
  },

  startGuidedPractice: (lessonId) => {
    const st = get();
    const targetLessonId =
      lessonId ??
      (SAMPLE_LESSONS.some((s) => s.id === st.activeSampleId)
        ? st.activeSampleId
        : SAMPLE_LESSONS[0].id);
    const blankProg = createPracticeBlankProgram(targetLessonId, st.program.plcModel);
    simulator.setRunState('PROG');
    simulator.resetMemory(false);
    const compileResult = compileProgram(blankProg);
    const simSnapshot = simulator.stepScan(blankProg, 0);
    set({
      program: blankProg,
      activeSampleId: targetLessonId,
      mode: 'edit',
      activeView: 'ladder',
      tutorialMode: 'practice',
      selection: { rungIndex: 0, row: 0, col: 0 },
      entryKind: 'contact_no',
      entryOrBranch: false,
      entryOp1: '',
      entryOp2: '',
      entryOp3: '',
      entryOneShot: false,
      entryActiveSlot: 1,
      entryError: null,
      entryFunExpanded: false,
      bottomTab: 'keypad',
      bottomOpen: true,
      compileResult,
      dirtySinceConvert: false,
      simSnapshot,
      chartHistory: [],
      historyPast: [],
      historyFuture: [],
      mnemonicDraft: ladderToMnemonic(blankProg.rungs),
      statusToast: null,
    });
    saveToStorage({ ...get(), program: blankProg, activeSampleId: targetLessonId });
  },

  setTutorialMode: (tutorialMode) => set({ tutorialMode }),

  applyTutorialHint: (stepIndex) => {
    const st = get();
    if (st.mode === 'simulator') return;
    const tutorial = getTutorialForLesson(st.activeSampleId);
    const step = tutorial.steps[stepIndex];
    if (!step) return;
    const nextProgram = step.applyHint(st.program);
    const nextStep = tutorial.steps[stepIndex + 1];
    const nextSel = nextStep ? { ...nextStep.target } : { ...st.selection };
    const safeRung = Math.max(0, Math.min(nextSel.rungIndex, nextProgram.rungs.length - 1));
    const safeSel: CellSelection = {
      rungIndex: safeRung,
      row: Math.max(0, Math.min(nextSel.row, nextProgram.rungs[safeRung].rows.length - 1)),
      col: Math.max(0, Math.min(nextSel.col, OUTPUT_COL)),
    };
    const derived = deriveEntryFromCell(nextProgram, safeSel);
    set({
      ...commitProgramMutation(st, nextProgram),
      selection: safeSel,
      ...derived,
      entryOrBranch: false,
      entryActiveSlot: 1,
      entryError: null,
    });
  },

  setPlcModel: (plcModel) => {
    const nextProgram: LadderProgram = { ...cloneProgram(get().program), plcModel };
    const compileResult = compileProgram(nextProgram);
    set({ ...commitProgramMutation(get(), nextProgram), compileResult, dirtySinceConvert: false });
  },

  loadSample: (sampleId) => {
    const sample = SAMPLE_LESSONS.find((s) => s.id === sampleId);
    if (!sample) return;
    const nextProgram = cloneProgram(sample.program);
    simulator.resetMemory(false);
    const compileResult = compileProgram(nextProgram);
    const simSnapshot = simulator.stepScan(nextProgram, 0);
    const nextSel = { rungIndex: 0, row: 0, col: 0 };
    const derived = deriveEntryFromCell(nextProgram, nextSel);
    set({
      program: nextProgram,
      activeSampleId: sample.id,
      selection: nextSel,
      ...derived,
      entryOrBranch: false,
      entryActiveSlot: 1,
      entryError: null,
      compileResult,
      dirtySinceConvert: false,
      simSnapshot,
      chartHistory: [],
      historyPast: [],
      historyFuture: [],
      mnemonicDraft: ladderToMnemonic(nextProgram.rungs),
      mnemonicErrors: [],
      statusToast: null,
    });
    saveToStorage({ ...get(), program: nextProgram, activeSampleId: sample.id });
  },

  newBlankProject: () => {
    const nextProgram: LadderProgram = {
      name: 'New_Project',
      plcModel: get().program.plcModel,
      comments: {},
      ioConfig: [
        { address: 'R000', mode: 'PB', labelTh: 'Input R000', labelEn: 'Input R000' },
        { address: 'R001', mode: 'PB', labelTh: 'Input R001', labelEn: 'Input R001' },
        { address: 'R002', mode: 'SW', labelTh: 'Switch R002', labelEn: 'Switch R002' },
        { address: 'R003', mode: 'SW', labelTh: 'Switch R003', labelEn: 'Switch R003' },
      ],
      rungs: [
        createEmptyRung(undefined, 'Rung 1'),
        {
          ...createEmptyRung(undefined, 'END'),
          rows: [
            Array.from({ length: RUNG_COLS }, (_, c) =>
              c === 9 ? { kind: 'end' } : createEmptyCell(),
            ),
          ],
        },
      ],
    };
    simulator.resetMemory(false);
    const compileResult = compileProgram(nextProgram);
    set({
      program: nextProgram,
      activeSampleId: 'custom',
      selection: { rungIndex: 0, row: 0, col: 0 },
      entryKind: 'contact_no',
      entryOrBranch: false,
      entryOp1: '',
      entryOp2: '',
      entryOp3: '',
      entryOneShot: false,
      entryActiveSlot: 1,
      entryError: null,
      entryFunExpanded: false,
      compileResult,
      dirtySinceConvert: false,
      simSnapshot: simulator.stepScan(nextProgram, 0),
      chartHistory: [],
      historyPast: [],
      historyFuture: [],
      mnemonicDraft: ladderToMnemonic(nextProgram.rungs),
    });
    saveToStorage({ ...get(), program: nextProgram, activeSampleId: 'custom' });
  },

  importProgramJson: (raw) => {
    try {
      const parsed = JSON.parse(raw) as LadderProgram;
      if (!parsed || !Array.isArray(parsed.rungs) || parsed.rungs.length === 0) {
        return false;
      }
      simulator.resetMemory(false);
      const compileResult = compileProgram(parsed);
      const nextSel = { rungIndex: 0, row: 0, col: 0 };
      const derived = deriveEntryFromCell(parsed, nextSel);
      set({
        program: parsed,
        activeSampleId: 'custom',
        selection: nextSel,
        ...derived,
        entryOrBranch: false,
        entryActiveSlot: 1,
        entryError: null,
        compileResult,
        dirtySinceConvert: false,
        simSnapshot: simulator.stepScan(parsed, 0),
        chartHistory: [],
        historyPast: [],
        historyFuture: [],
        mnemonicDraft: ladderToMnemonic(parsed.rungs),
      });
      saveToStorage({ ...get(), program: parsed, activeSampleId: 'custom' });
      return true;
    } catch {
      return false;
    }
  },

  setCell: (rungIndex, row, col, cell) => {
    const st = get();
    if (st.mode === 'simulator') return;
    const nextProgram = cloneProgram(st.program);
    const targetRung = nextProgram.rungs[rungIndex];
    if (!targetRung) return;
    nextProgram.rungs[rungIndex] = setCellInRung(targetRung, row, col, cell);
    set(commitProgramMutation(st, nextProgram));
  },

  setCellAtSelection: (cell) => {
    const { selection, setCell } = get();
    setCell(selection.rungIndex, selection.row, selection.col, cell);
  },

  clearSelectedCell: () => {
    const { selection, setCell } = get();
    setCell(selection.rungIndex, selection.row, selection.col, createEmptyCell());
    set({
      entryKind: selection.col === OUTPUT_COL ? 'coil_out' : 'contact_no',
      entryOp1: '',
      entryOp2: '',
      entryOp3: '',
      entryOneShot: false,
      entryOrBranch: false,
      entryError: null,
    });
  },

  toggleVerticalLink: (rungIndex, rowIndex, colIndex) => {
    const st = get();
    if (st.mode === 'simulator') return;
    const nextProgram = cloneProgram(st.program);
    const rung = nextProgram.rungs[rungIndex];
    if (!rung || !rung.verticals[rowIndex]) return;
    const copy = cloneRung(rung);
    copy.verticals[rowIndex][colIndex] = !copy.verticals[rowIndex][colIndex];
    nextProgram.rungs[rungIndex] = copy;
    set(commitProgramMutation(st, nextProgram));
  },

  addRung: (afterIndex) => {
    const st = get();
    if (st.mode === 'simulator') return;
    const nextProgram = cloneProgram(st.program);
    const insertAt =
      afterIndex !== undefined
        ? Math.max(0, Math.min(afterIndex + 1, nextProgram.rungs.length))
        : Math.max(0, nextProgram.rungs.length - 1);
    nextProgram.rungs.splice(insertAt, 0, createEmptyRung());
    set({
      ...commitProgramMutation(st, nextProgram),
      selection: { rungIndex: insertAt, row: 0, col: 0 },
      entryKind: 'contact_no',
      entryOp1: '',
      entryOp2: '',
      entryOp3: '',
      entryOrBranch: false,
      entryError: null,
    });
  },

  deleteRung: (rungIndex) => {
    const st = get();
    if (st.mode === 'simulator' || st.program.rungs.length <= 1) return;
    const nextProgram = cloneProgram(st.program);
    nextProgram.rungs.splice(rungIndex, 1);
    const nextSelRung = Math.max(0, Math.min(rungIndex, nextProgram.rungs.length - 1));
    const nextSel = { rungIndex: nextSelRung, row: 0, col: 0 };
    const derived = deriveEntryFromCell(nextProgram, nextSel);
    set({
      ...commitProgramMutation(st, nextProgram),
      selection: nextSel,
      ...derived,
      entryOrBranch: false,
      entryError: null,
    });
  },

  setRungComment: (rungIndex, comment) => {
    const st = get();
    const nextProgram = cloneProgram(st.program);
    if (!nextProgram.rungs[rungIndex]) return;
    nextProgram.rungs[rungIndex].comment = comment;
    set(commitProgramMutation(st, nextProgram));
  },

  addBranchRow: (rungIndex, afterRowIndex) => {
    const st = get();
    if (st.mode === 'simulator') return;
    const nextProgram = cloneProgram(st.program);
    const rung = nextProgram.rungs[rungIndex];
    if (!rung) return;
    const rowIdx = afterRowIndex ?? rung.rows.length - 1;
    nextProgram.rungs[rungIndex] = insertRowInRung(rung, rowIdx);
    set({
      ...commitProgramMutation(st, nextProgram),
      selection: { rungIndex, row: rowIdx + 1, col: 0 },
      entryKind: 'contact_no',
      entryOp1: '',
      entryOp2: '',
      entryOp3: '',
      entryOrBranch: false,
      entryError: null,
    });
  },

  removeBranchRow: (rungIndex, rowIndex) => {
    const st = get();
    if (st.mode === 'simulator') return;
    const nextProgram = cloneProgram(st.program);
    const rung = nextProgram.rungs[rungIndex];
    if (!rung || rung.rows.length <= 1) return;
    nextProgram.rungs[rungIndex] = removeRowFromRung(rung, rowIndex);
    set({
      ...commitProgramMutation(st, nextProgram),
      selection: {
        rungIndex,
        row: Math.max(0, Math.min(rowIndex, nextProgram.rungs[rungIndex].rows.length - 1)),
        col: 0,
      },
    });
  },

  setDeviceComment: (address, comment) => {
    const st = get();
    const nextProgram = cloneProgram(st.program);
    const norm = address.trim().toUpperCase();
    if (!comment.trim()) {
      delete nextProgram.comments[norm];
    } else {
      nextProgram.comments[norm] = comment;
    }
    set(commitProgramMutation(st, nextProgram));
  },

  updateIoConfig: (ioConfig) => {
    const st = get();
    const nextProgram = { ...cloneProgram(st.program), ioConfig };
    set(commitProgramMutation(st, nextProgram));
  },

  undo: () => {
    const st = get();
    if (st.historyPast.length === 0) return;
    const prev = st.historyPast[st.historyPast.length - 1];
    const past = st.historyPast.slice(0, -1);
    const future = [cloneProgram(st.program), ...st.historyFuture].slice(0, MAX_HISTORY);
    set({
      program: prev,
      historyPast: past,
      historyFuture: future,
      dirtySinceConvert: true,
      mnemonicDraft: ladderToMnemonic(prev.rungs),
    });
  },

  redo: () => {
    const st = get();
    if (st.historyFuture.length === 0) return;
    const next = st.historyFuture[0];
    const future = st.historyFuture.slice(1);
    const past = [...st.historyPast, cloneProgram(st.program)].slice(-MAX_HISTORY);
    set({
      program: next,
      historyPast: past,
      historyFuture: future,
      dirtySinceConvert: true,
      mnemonicDraft: ladderToMnemonic(next.rungs),
    });
  },

  setMnemonicDraft: (mnemonicDraft) => set({ mnemonicDraft }),

  syncMnemonicFromLadder: () => {
    set({
      mnemonicDraft: ladderToMnemonic(get().program.rungs),
      mnemonicErrors: [],
    });
  },

  applyMnemonicToLadder: () => {
    const st = get();
    const res = mnemonicToLadder(st.mnemonicDraft, st.program.plcModel);
    if (!res.ok) {
      set({ mnemonicErrors: res.errors });
      return false;
    }
    const nextProgram: LadderProgram = {
      ...cloneProgram(st.program),
      rungs: res.rungs,
    };
    const compileResult = compileProgram(nextProgram);
    const nextSel = { rungIndex: 0, row: 0, col: 0 };
    const derived = deriveEntryFromCell(nextProgram, nextSel);
    set({
      ...commitProgramMutation(st, nextProgram),
      compileResult,
      dirtySinceConvert: false,
      mnemonicErrors: res.warnings,
      activeView: 'ladder',
      selection: nextSel,
      ...derived,
      entryOrBranch: false,
      entryError: null,
    });
    return true;
  },

  convertProgram: () => {
    const st = get();
    const compileResult = compileProgram(st.program);
    const msg =
      compileResult.errorCount === 0
        ? st.language === 'th'
          ? `Convert ผ่าน (${compileResult.warningCount} Warnings)`
          : `Convert OK (${compileResult.warningCount} warnings)`
        : st.language === 'th'
          ? `พบ ${compileResult.errorCount} Errors`
          : `Found ${compileResult.errorCount} errors`;
    set({
      compileResult,
      dirtySinceConvert: false,
      statusToast: msg,
    });
    return compileResult;
  },

  setOperatingMode: (nextMode) => {
    const st = get();
    if (nextMode === 'simulator' || nextMode === 'sim-edit') {
      const compileResult = compileProgram(st.program);
      if (compileResult.errorCount > 0) {
        set({
          compileResult,
          dirtySinceConvert: false,
          bottomTab: 'output',
          bottomOpen: true,
          statusToast:
            st.language === 'th'
              ? `พบ ${compileResult.errorCount} Errors กรุณาแก้ไขก่อนจำลองการทำงาน`
              : `Fix ${compileResult.errorCount} errors before starting simulator.`,
        });
        return;
      }
      simulator.setRunState('RUN');
      const snap = simulator.stepScan(st.program, 0);
      set({
        mode: nextMode,
        compileResult,
        dirtySinceConvert: false,
        simSnapshot: snap,
        bottomTab: nextMode === 'simulator' ? 'io' : 'keypad',
        bottomOpen: true,
      });
    } else {
      simulator.setRunState('PROG');
      set({
        mode: 'edit',
        simSnapshot: simulator.stepScan(st.program, 0),
        bottomTab: 'keypad',
        bottomOpen: true,
      });
    }
  },

  setSimRunState: (state) => {
    simulator.setRunState(state);
    const snap = simulator.stepScan(get().program, 0);
    set({ simSnapshot: snap });
  },

  tickSimulation: (dtMs = 50) => {
    const st = get();
    if (st.mode === 'edit') return;
    if (simulator.getRunState() !== 'RUN') return;
    const snap = simulator.stepScan(st.program, dtMs);
    const traceBits: Record<string, boolean> = {};
    const traceWords: Record<string, number> = {};
    for (const ch of st.chartChannels) {
      traceBits[ch] = Boolean(snap.bits[ch]);
      if (snap.words[ch] !== undefined) traceWords[ch] = snap.words[ch];
      if (snap.timers[ch] !== undefined) traceWords[ch] = snap.timers[ch].current;
      if (snap.counters[ch] !== undefined) traceWords[ch] = snap.counters[ch].current;
    }
    const point: TimingTraceSample = {
      timestampMs: snap.scanCount * dtMs,
      scanCount: snap.scanCount,
      bits: traceBits,
      words: traceWords,
    };
    const chartHistory = [...st.chartHistory, point].slice(-MAX_CHART_POINTS);
    set({ simSnapshot: snap, chartHistory });
  },

  stepOneScan: () => {
    const st = get();
    const prevState = simulator.getRunState();
    simulator.setRunState('RUN');
    const snap = simulator.stepScan(st.program, 100);
    simulator.setRunState(prevState === 'RUN' ? 'PAUSE' : prevState);
    set({ simSnapshot: { ...snap, runState: prevState === 'RUN' ? 'PAUSE' : prevState } });
  },

  resetSimulation: () => {
    simulator.resetMemory(true);
    const snap = simulator.stepScan(get().program, 0);
    set({ simSnapshot: snap, chartHistory: [] });
  },

  setInputSwitch: (address, val) => {
    simulator.setInputBit(address, val);
    const snap = simulator.stepScan(get().program, 0);
    set({ simSnapshot: snap });
  },

  forceBit: (address, val) => {
    simulator.forceBit(address, val);
    const snap = simulator.stepScan(get().program, 0);
    set({ simSnapshot: snap });
  },

  clearForceBit: (address) => {
    simulator.clearForce(address);
    const snap = simulator.stepScan(get().program, 0);
    set({ simSnapshot: snap });
  },

  clearAllForces: () => {
    simulator.clearAllForces();
    const snap = simulator.stepScan(get().program, 0);
    set({ simSnapshot: snap });
  },

  setSimWord: (address, val) => {
    simulator.setWord(address, val);
    set({ simSnapshot: simulator.getSnapshot() });
  },

  addWatchDevice: (address) => {
    const norm = address.trim().toUpperCase();
    if (!norm) return;
    const st = get();
    if (st.watchList.includes(norm)) return;
    const watchList = [...st.watchList, norm];
    set({ watchList });
    saveToStorage({ ...st, watchList });
  },

  removeWatchDevice: (address) => {
    const st = get();
    const watchList = st.watchList.filter((w) => w !== address);
    set({ watchList });
    saveToStorage({ ...st, watchList });
  },

  setBatchStartAddress: (batchStartAddress) => {
    const norm = batchStartAddress.trim().toUpperCase() || 'R000';
    set({ batchStartAddress: norm });
    saveToStorage({ ...get(), batchStartAddress: norm });
  },

  setChartChannels: (chartChannels) => {
    set({ chartChannels });
    saveToStorage({ ...get(), chartChannels });
  },

  clearChartHistory: () => set({ chartHistory: [] }),
}));
