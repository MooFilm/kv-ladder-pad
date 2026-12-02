import { create } from 'zustand';
import type {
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
import { compileProgram } from '../core/compiler.ts';
import {
  cloneRung,
  createEmptyCell,
  createEmptyRung,
  insertRowInRung,
  OUTPUT_COL,
  removeRowFromRung,
  RUNG_COLS,
  setCellInRung,
} from '../core/ladderUtils.ts';
import { ladderToMnemonic, mnemonicToLadder } from '../core/mnemonic.ts';
import { PlcSimulator } from '../core/simulator.ts';
import { cloneProgram, SAMPLE_LESSONS } from '../data/samples.ts';

export type WorkspaceView = 'ladder' | 'mnemonic' | 'comments' | 'usage';
export type MonitorTab = 'io' | 'watch' | 'batch' | 'chart' | 'output' | 'guide';

const STORAGE_KEY = 'kv_ladder_pad_v1';
const MAX_HISTORY = 40;
const MAX_CHART_POINTS = 160;

const simulator = new PlcSimulator();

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

interface PlcStoreState {
  program: LadderProgram;
  activeSampleId: string;
  mode: OperatingMode;
  language: Language;
  zeroSuppress: boolean;
  selection: CellSelection;
  activeView: WorkspaceView;
  bottomTab: MonitorTab;
  bottomOpen: boolean;
  sidebarOpen: boolean;
  operandModalOpen: boolean;
  helpModalOpen: boolean;
  quickSymbolOpen: boolean;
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

  // Navigation & UI
  setLanguage: (lang: Language) => void;
  setZeroSuppress: (val: boolean) => void;
  setActiveView: (view: WorkspaceView) => void;
  setBottomTab: (tab: MonitorTab) => void;
  setBottomOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  setOperandModalOpen: (open: boolean) => void;
  setHelpModalOpen: (open: boolean) => void;
  setQuickSymbolOpen: (open: boolean) => void;
  selectCell: (rungIndex: number, row: number, col: number, openModal?: boolean) => void;
  moveSelection: (dr: number, dc: number) => void;
  clearToast: () => void;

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
  language: initial.language,
  zeroSuppress: initial.zeroSuppress,
  selection: { rungIndex: 0, row: 0, col: 0 },
  activeView: 'ladder',
  bottomTab: 'io',
  bottomOpen: true,
  sidebarOpen: true,
  operandModalOpen: false,
  helpModalOpen: false,
  quickSymbolOpen: false,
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
  setOperandModalOpen: (operandModalOpen) => set({ operandModalOpen }),
  setHelpModalOpen: (helpModalOpen) => set({ helpModalOpen }),
  setQuickSymbolOpen: (quickSymbolOpen) => set({ quickSymbolOpen }),
  clearToast: () => set({ statusToast: null }),

  selectCell: (rungIndex, row, col, openModal = false) => {
    const { program } = get();
    const safeRung = Math.max(0, Math.min(rungIndex, program.rungs.length - 1));
    const maxRow = program.rungs[safeRung].rows.length - 1;
    const safeRow = Math.max(0, Math.min(row, maxRow));
    const safeCol = Math.max(0, Math.min(col, OUTPUT_COL));
    set({
      selection: { rungIndex: safeRung, row: safeRow, col: safeCol },
      operandModalOpen: openModal,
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
    set({ selection: { rungIndex, row, col } });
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
    set({
      program: nextProgram,
      activeSampleId: sample.id,
      selection: { rungIndex: 0, row: 0, col: 0 },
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
      rungs: [createEmptyRung(undefined, 'Rung 1'), { ...createEmptyRung(undefined, 'END'), rows: [Array.from({ length: RUNG_COLS }, (_, c) => (c === 9 ? { kind: 'end' } : createEmptyCell()))] }],
    };
    simulator.resetMemory(false);
    const compileResult = compileProgram(nextProgram);
    set({
      program: nextProgram,
      activeSampleId: 'custom',
      selection: { rungIndex: 0, row: 0, col: 0 },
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
      set({
        program: parsed,
        activeSampleId: 'custom',
        selection: { rungIndex: 0, row: 0, col: 0 },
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
    });
  },

  deleteRung: (rungIndex) => {
    const st = get();
    if (st.mode === 'simulator' || st.program.rungs.length <= 1) return;
    const nextProgram = cloneProgram(st.program);
    nextProgram.rungs.splice(rungIndex, 1);
    const nextSelRung = Math.max(0, Math.min(rungIndex, nextProgram.rungs.length - 1));
    set({
      ...commitProgramMutation(st, nextProgram),
      selection: { rungIndex: nextSelRung, row: 0, col: 0 },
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
    set({
      ...commitProgramMutation(st, nextProgram),
      compileResult,
      dirtySinceConvert: false,
      mnemonicErrors: res.warnings,
      activeView: 'ladder',
      selection: { rungIndex: 0, row: 0, col: 0 },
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
        operandModalOpen: false,
      });
    } else {
      simulator.setRunState('PROG');
      set({
        mode: 'edit',
        simSnapshot: simulator.stepScan(st.program, 0),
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
