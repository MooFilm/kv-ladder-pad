import type { Language } from './core/types.ts';

export interface Translations {
  appTitle: string;
  appSubtitle: string;
  modeEdit: string;
  modeSimulator: string;
  modeSimEdit: string;
  runStateRun: string;
  runStateProg: string;
  runStatePause: string;
  convertBtn: string;
  convertedOk: string;
  needsConvert: string;
  undo: string;
  redo: string;
  plcModelLabel: string;
  zeroSuppress: string;
  helpBtn: string;
  viewLadder: string;
  viewMnemonic: string;
  viewComments: string;
  viewUsage: string;
  samplesHeading: string;
  paletteHeading: string;
  specialHeading: string;
  tabKeypad: string;
  tabIo: string;
  tabWatch: string;
  tabBatch: string;
  tabChart: string;
  tabOutput: string;
  tabGuide: string;
  addRung: string;
  deleteRung: string;
  addBranch: string;
  removeBranch: string;
  rungCommentPlaceholder: string;
  toggleVertHelp: string;
  directInputPlaceholder: string;
  applyBtn: string;
  clearCellBtn: string;
  cancelBtn: string;
  forceOn: string;
  forceOff: string;
  unforce: string;
  allUnforce: string;
  resetSim: string;
  stepScan: string;
  pbHint: string;
  swHint: string;
  applyMnemonic: string;
  syncFromLadder: string;
  importJson: string;
  exportJson: string;
  exportMnemonic: string;
  newBlankProject: string;
  openKeypad: string;
  quickSymbols: string;
  noErrorsFound: string;
  errorsLabel: string;
  warningsLabel: string;
  scanCount: string;
  scanTime: string;
  rtcClock: string;
  showPanel: string;
  hidePanel: string;
}

const TH: Translations = {
  appTitle: 'KV Ladder Pad',
  appSubtitle: 'จำลองและฝึกเขียนแลดเดอร์สไตล์ KV STUDIO (Clean-Room PWA)',
  modeEdit: 'โหมดแก้ไข (Edit)',
  modeSimulator: 'จำลองการทำงาน (Simulator)',
  modeSimEdit: 'แก้ไขออนไลน์ (Sim-Edit)',
  runStateRun: 'RUN',
  runStateProg: 'PROG',
  runStatePause: 'PAUSE',
  convertBtn: 'Convert (แปลง/ตรวจวงจร)',
  convertedOk: 'Convert ผ่าน',
  needsConvert: 'รอ Convert',
  undo: 'ย้อนกลับ',
  redo: 'ทำซ้ำ',
  plcModelLabel: 'รุ่น PLC',
  zeroSuppress: 'ซ่อนเลข 0 นำหน้า (R0)',
  helpBtn: 'คู่มือ iPad & คีย์ลัด',
  viewLadder: 'Ladder Diagram',
  viewMnemonic: 'Mnemonic (IL)',
  viewComments: 'Device Comments',
  viewUsage: 'Device Usage List',
  samplesHeading: 'บทเรียนตัวอย่าง (Samples)',
  paletteHeading: 'ชุดคำสั่ง KV (Instruction Palette)',
  specialHeading: 'รีเลย์พิเศษ CR / ข้อมูล CM',
  tabKeypad: 'แป้นพิมพ์ KV',
  tabIo: 'แผงจำลอง I/O',
  tabWatch: 'Registration Watch',
  tabBatch: 'Batch Monitor',
  tabChart: 'Timing Chart',
  tabOutput: 'Compile Output',
  tabGuide: 'คำอธิบายบทเรียน',
  addRung: '+ เพิ่ม Rung',
  deleteRung: 'ลบ Rung',
  addBranch: '+ แถวสาขา (OR)',
  removeBranch: '- ลบแถวสาขา',
  rungCommentPlaceholder: 'พิมพ์คำอธิบาย Rung...',
  toggleVertHelp: 'แตะเส้นประแนวตั้งระหว่างแถวเพื่อเชื่อม/ตัดสาขา OR',
  directInputPlaceholder: 'Direct Input เช่น LD R000, A R0, TMR T000 #50, @INC DM0000',
  applyBtn: 'ตกลง (Apply)',
  clearCellBtn: 'ลบเซลล์',
  cancelBtn: 'ยกเลิก',
  forceOn: 'Force ON',
  forceOff: 'Force OFF',
  unforce: 'ยกเลิก Force',
  allUnforce: 'ล้าง Force ทั้งหมด',
  resetSim: 'รีเซ็ตหน่วยความจำ',
  stepScan: '1 Scan Step',
  pbHint: 'ปุ่มกด (PB — กดค้างแล้วปล่อย)',
  swHint: 'สวิตช์ค้างสถานะ (SW — แตะสลับ)',
  applyMnemonic: 'แปลง Mnemonic -> Ladder',
  syncFromLadder: 'ดึงจาก Ladder ล่าสุด',
  importJson: 'นำเข้า JSON',
  exportJson: 'ส่งออก JSON',
  exportMnemonic: 'ส่งออก .MNE',
  newBlankProject: 'สร้างโปรเจกต์ใหม่',
  openKeypad: 'แก้ไข / คีย์แพด',
  quickSymbols: 'Quick Symbols',
  noErrorsFound: 'Convert สำเร็จ: ไม่พบ Error ในโปรแกรม',
  errorsLabel: 'Errors',
  warningsLabel: 'Warnings',
  scanCount: 'สแกน',
  scanTime: 'Scan Time',
  rtcClock: 'เวลา RTC',
  showPanel: 'แสดงแผงมอนิเตอร์',
  hidePanel: 'ซ่อนแผงมอนิเตอร์',
};

const EN: Translations = {
  appTitle: 'KV Ladder Pad',
  appSubtitle: 'Clean-Room KV-Series PLC Ladder Trainer & Simulator',
  modeEdit: 'Edit Mode',
  modeSimulator: 'Simulator',
  modeSimEdit: 'Online Sim-Edit',
  runStateRun: 'RUN',
  runStateProg: 'PROG',
  runStatePause: 'PAUSE',
  convertBtn: 'Convert',
  convertedOk: 'Converted OK',
  needsConvert: 'Modified',
  undo: 'Undo',
  redo: 'Redo',
  plcModelLabel: 'PLC Model',
  zeroSuppress: 'Zero-Suppress (R0)',
  helpBtn: 'iPad & Shortcut Guide',
  viewLadder: 'Ladder Diagram',
  viewMnemonic: 'Mnemonic (IL)',
  viewComments: 'Device Comments',
  viewUsage: 'Device Usage List',
  samplesHeading: 'Sample Lessons',
  paletteHeading: 'Instruction Palette',
  specialHeading: 'Special Relays CR / Data CM',
  tabKeypad: 'KV Keypad',
  tabIo: 'Virtual I/O Rig',
  tabWatch: 'Registration Watch',
  tabBatch: 'Batch Monitor',
  tabChart: 'Timing Chart',
  tabOutput: 'Compile Output',
  tabGuide: 'Lesson Guide',
  addRung: '+ Add Rung',
  deleteRung: 'Delete Rung',
  addBranch: '+ Branch Row (OR)',
  removeBranch: '- Remove Row',
  rungCommentPlaceholder: 'Enter rung comment...',
  toggleVertHelp: 'Tap vertical dashed link between rows to join/split OR branches',
  directInputPlaceholder: 'Direct Input e.g. LD R000, A R0, TMR T000 #50, @INC DM0000',
  applyBtn: 'Apply',
  clearCellBtn: 'Clear Cell',
  cancelBtn: 'Cancel',
  forceOn: 'Force ON',
  forceOff: 'Force OFF',
  unforce: 'Unforce',
  allUnforce: 'Clear All Forces',
  resetSim: 'Reset Memory',
  stepScan: '1 Scan Step',
  pbHint: 'Pushbutton (PB — momentary)',
  swHint: 'Toggle Switch (SW — maintained)',
  applyMnemonic: 'Apply Mnemonic -> Ladder',
  syncFromLadder: 'Reload from Ladder',
  importJson: 'Import JSON',
  exportJson: 'Export JSON',
  exportMnemonic: 'Export .MNE',
  newBlankProject: 'New Blank Project',
  openKeypad: 'Edit / Keypad',
  quickSymbols: 'Quick Symbols',
  noErrorsFound: 'Convert passed with zero errors.',
  errorsLabel: 'Errors',
  warningsLabel: 'Warnings',
  scanCount: 'Scans',
  scanTime: 'Scan Time',
  rtcClock: 'RTC Clock',
  showPanel: 'Show Monitor Dock',
  hidePanel: 'Hide Monitor Dock',
};

export function getTranslations(lang: Language): Translations {
  return lang === 'en' ? EN : TH;
}
