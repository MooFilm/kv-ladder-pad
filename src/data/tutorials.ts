import { parseOperand } from '../core/devices.ts';
import {
  createEmptyCell,
  createEmptyRung,
  insertOrBranchAtCell,
  OUTPUT_COL,
  RUNG_COLS,
  setCellInRung,
} from '../core/ladderUtils.ts';
import type { CellKind, LadderCell, LadderProgram, PlcModelId } from '../core/types.ts';
import { cloneProgram, SAMPLE_LESSONS } from './samples.ts';

export type GuidedToolId =
  | 'F5'
  | 'F6'
  | 'sF5'
  | 'sF6'
  | 'F7'
  | 'SET'
  | 'RES'
  | 'TMR'
  | 'CNT'
  | 'F8';

export interface GuidedStep {
  id: string;
  titleTh: string;
  titleEn: string;
  instructionTh: string;
  instructionEn: string;
  target: { rungIndex: number; row: number; col: number };
  highlightTool?: GuidedToolId;
  verify: (program: LadderProgram) => boolean;
  applyHint: (program: LadderProgram) => LadderProgram;
}

export interface GuidedLessonTutorial {
  lessonId: string;
  steps: GuidedStep[];
}

function norm(op: string | undefined): string {
  if (!op) return '';
  const p = parseOperand(op, { allowBareNumber: true });
  return p.valid ? p.normalized : op.trim().toUpperCase();
}

function rowHasCell(
  program: LadderProgram,
  rungIndex: number,
  rowIndex: number,
  kind: CellKind,
  op1?: string,
  op2?: string,
): boolean {
  const row = program.rungs[rungIndex]?.rows[rowIndex];
  if (!row) return false;
  return row.some((c) => {
    if (c.kind !== kind) return false;
    if (op1 !== undefined && norm(c.operand) !== norm(op1)) return false;
    if (op2 !== undefined && norm(c.operand2) !== norm(op2)) return false;
    return true;
  });
}

function ensureEditableRung(program: LadderProgram, rungIndex: number): LadderProgram {
  const next = cloneProgram(program);
  while (next.rungs.length <= rungIndex + 1) {
    const endIdx = next.rungs.findIndex(
      (r) => r.rows[0]?.[OUTPUT_COL]?.kind === 'end',
    );
    if (endIdx >= 0 && endIdx <= rungIndex) {
      next.rungs.splice(endIdx, 0, createEmptyRung());
    } else if (next.rungs.length <= rungIndex) {
      next.rungs.push(createEmptyRung());
    } else {
      break;
    }
  }
  return next;
}

function placeHintCell(
  program: LadderProgram,
  rungIndex: number,
  row: number,
  col: number,
  cell: LadderCell,
): LadderProgram {
  const next = ensureEditableRung(program, rungIndex);
  next.rungs[rungIndex] = setCellInRung(next.rungs[rungIndex], row, col, cell);
  return next;
}

export const GUIDED_TUTORIALS: GuidedLessonTutorial[] = [
  {
    lessonId: 'self-hold',
    steps: [
      {
        id: 'sh_step1',
        titleTh: 'วางหน้าสัมผัสปุ่ม Start (R000)',
        titleEn: 'Place Start Contact (R000)',
        instructionTh: 'กดปุ่มสัญลักษณ์ -| |- (F5) ด้านบน แล้วแตะ R00 -> 0 -> ✓ ตกลง',
        instructionEn: 'Tap -| |- (F5) above, then tap R00 -> 0 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 0 },
        highlightTool: 'F5',
        verify: (p) => rowHasCell(p, 0, 0, 'contact_no', 'R000'),
        applyHint: (p) =>
          placeHintCell(p, 0, 0, 0, { kind: 'contact_no', operand: 'R000' }),
      },
      {
        id: 'sh_step2',
        titleTh: 'วางหน้าสัมผัสตัดวงจร Stop (LDB R001)',
        titleEn: 'Place NC Stop Contact (LDB R001)',
        instructionTh: 'กดปุ่ม -|/|- (F6) แล้วแตะ R00 -> 1 -> ✓ ตกลง',
        instructionEn: 'Tap -|/|- (F6), then tap R00 -> 1 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 1 },
        highlightTool: 'F6',
        verify: (p) => rowHasCell(p, 0, 0, 'contact_nc', 'R001'),
        applyHint: (p) =>
          placeHintCell(p, 0, 0, 1, { kind: 'contact_nc', operand: 'R001' }),
      },
      {
        id: 'sh_step3',
        titleTh: 'วางคอยล์เอาต์พุตมอเตอร์ (OUT R500)',
        titleEn: 'Place Output Coil (OUT R500)',
        instructionTh: 'กดปุ่ม -( )- (F7) แล้วแตะ R50 -> 0 -> ✓ ตกลง เพื่อลงคอยล์ปลายทาง',
        instructionEn: 'Tap -( )- (F7), then tap R50 -> 0 -> ✓ Apply for the output coil',
        target: { rungIndex: 0, row: 0, col: 9 },
        highlightTool: 'F7',
        verify: (p) => p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_out' && norm(p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.operand) === 'R500',
        applyHint: (p) =>
          placeHintCell(p, 0, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R500' }),
      },
      {
        id: 'sh_step4',
        titleTh: 'เพิ่มสาขาขนานค้างสถานะ (OR R500)',
        titleEn: 'Add Self-Holding OR Branch (R500)',
        instructionTh: 'แตะช่อง R000 -> กดปุ่ม OR -| |- (sF5) -> แตะ R50 -> 0 -> ✓ ตกลง',
        instructionEn: 'Tap R000 cell -> tap OR -| |- (sF5) -> tap R50 -> 0 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 0 },
        highlightTool: 'sF5',
        verify: (p) => {
          const r = p.rungs[0];
          if (!r || r.rows.length < 2) return false;
          const hasBranch = r.rows.slice(1).some((row) =>
            row.some((c) => c.kind === 'contact_no' && norm(c.operand) === 'R500'),
          );
          const hasVert = r.verticals.some((vr) => vr.some(Boolean));
          return hasBranch && hasVert;
        },
        applyHint: (p) => {
          const next = ensureEditableRung(p, 0);
          next.rungs[0] = insertOrBranchAtCell(next.rungs[0], 0, 0, {
            kind: 'contact_no',
            operand: 'R500',
          }).rung;
          return next;
        },
      },
    ],
  },
  {
    lessonId: 'star-delta',
    steps: [
      {
        id: 'sd_step1',
        titleTh: 'วางหน้าสัมผัสเดินเครื่อง (LD R000)',
        titleEn: 'Place Run Switch (LD R000)',
        instructionTh: 'ที่ Rung 1 ช่องแรก กด -| |- (F5) แล้วใส่ R000 -> ✓ ตกลง',
        instructionEn: 'On Rung 1 col 1, tap -| |- (F5) -> R000 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 0 },
        highlightTool: 'F5',
        verify: (p) => rowHasCell(p, 0, 0, 'contact_no', 'R000'),
        applyHint: (p) =>
          placeHintCell(p, 0, 0, 0, { kind: 'contact_no', operand: 'R000' }),
      },
      {
        id: 'sd_step2',
        titleTh: 'วางไทม์เมอร์นับถอยหลัง 5.0 วินาที (TMR T000 #50)',
        titleEn: 'Place 5.0s Countdown Timer (TMR T000 #50)',
        instructionTh: 'กดปุ่ม [TMR] ด้านบน แล้วแตะ T00 -> 0 (ช่อง 2 ตั้งไว้ #50 แล้ว) -> ✓ ตกลง',
        instructionEn: 'Tap [TMR] above, then T00 -> 0 (#50 is prefilled) -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 9 },
        highlightTool: 'TMR',
        verify: (p) =>
          p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.kind === 'tmr' &&
          norm(p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.operand) === 'T000',
        applyHint: (p) =>
          placeHintCell(p, 0, 0, OUTPUT_COL, { kind: 'tmr', operand: 'T000', operand2: '#50' }),
      },
      {
        id: 'sd_step3',
        titleTh: 'เงื่อนไขสลับ Star ปิดเมื่อครบเวลา (LDB T000)',
        titleEn: 'Add Star NC Condition (LDB T000)',
        instructionTh: 'ที่ Rung 2 ช่อง 1 กด -|/|- (F6) แล้วใส่ T000 -> ✓ ตกลง',
        instructionEn: 'On Rung 2 col 1, tap -|/|- (F6) -> T000 -> ✓ Apply',
        target: { rungIndex: 1, row: 0, col: 0 },
        highlightTool: 'F6',
        verify: (p) => rowHasCell(p, 1, 0, 'contact_nc', 'T000'),
        applyHint: (p) => {
          let next = placeHintCell(p, 1, 0, 0, { kind: 'contact_no', operand: 'R000' });
          next = placeHintCell(next, 1, 0, 1, { kind: 'contact_nc', operand: 'T000' });
          return next;
        },
      },
      {
        id: 'sd_step4',
        titleTh: 'วางคอยล์เอาต์พุต Star (OUT R501)',
        titleEn: 'Place Star Contactor Coil (OUT R501)',
        instructionTh: 'กด -( )- (F7) แล้วใส่ R501 -> ✓ ตกลง',
        instructionEn: 'Tap -( )- (F7) -> R501 -> ✓ Apply',
        target: { rungIndex: 1, row: 0, col: 9 },
        highlightTool: 'F7',
        verify: (p) =>
          p.rungs[1]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_out' &&
          norm(p.rungs[1]?.rows[0]?.[OUTPUT_COL]?.operand) === 'R501',
        applyHint: (p) =>
          placeHintCell(p, 1, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R501' }),
      },
      {
        id: 'sd_step5',
        titleTh: 'สร้าง Rung คอนแทกเตอร์ Delta (LD T000 -> OUT R502)',
        titleEn: 'Add Delta Output Rung (LD T000 -> OUT R502)',
        instructionTh: 'ที่ Rung 3 วาง LD T000 ที่ช่อง 1 แล้วตามด้วย OUT R502 ที่คอยล์ (หรือกด ทำให้ดูขั้นนี้)',
        instructionEn: 'On Rung 3 place LD T000 then OUT R502 (or tap Show Step)',
        target: { rungIndex: 2, row: 0, col: 0 },
        highlightTool: 'F5',
        verify: (p) =>
          rowHasCell(p, 2, 0, 'contact_no', 'T000') &&
          p.rungs[2]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_out' &&
          norm(p.rungs[2]?.rows[0]?.[OUTPUT_COL]?.operand) === 'R502',
        applyHint: (p) => {
          let next = placeHintCell(p, 2, 0, 0, { kind: 'contact_no', operand: 'R000' });
          next = placeHintCell(next, 2, 0, 1, { kind: 'contact_no', operand: 'T000' });
          next = placeHintCell(next, 2, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R502' });
          return next;
        },
      },
    ],
  },
  {
    lessonId: 'traffic-light',
    steps: [
      {
        id: 'tl_step1',
        titleTh: 'วางสวิตช์เปิดระบบไฟจราจร (LD R000)',
        titleEn: 'Place Auto Run Switch (LD R000)',
        instructionTh: 'ที่ Rung 1 ช่อง 1 กด -| |- (F5) -> ใส่ R000 -> ✓ ตกลง',
        instructionEn: 'On Rung 1 col 1, tap -| |- (F5) -> R000 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 0 },
        highlightTool: 'F5',
        verify: (p) => rowHasCell(p, 0, 0, 'contact_no', 'R000'),
        applyHint: (p) =>
          placeHintCell(p, 0, 0, 0, { kind: 'contact_no', operand: 'R000' }),
      },
      {
        id: 'tl_step2',
        titleTh: 'จับเวลาไฟเขียว (TMR T000 #30)',
        titleEn: 'Add Green Timer (TMR T000 #30)',
        instructionTh: 'กด [TMR] -> ใส่ T000 -> แตะช่อง 2 ใส่ #30 -> ✓ ตกลง',
        instructionEn: 'Tap [TMR] -> T000 -> Slot 2 #30 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 9 },
        highlightTool: 'TMR',
        verify: (p) =>
          p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.kind === 'tmr' &&
          norm(p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.operand) === 'T000',
        applyHint: (p) =>
          placeHintCell(p, 0, 0, OUTPUT_COL, { kind: 'tmr', operand: 'T000', operand2: '#30' }),
      },
      {
        id: 'tl_step3',
        titleTh: 'เงื่อนไขไฟเขียว Rung 2 (LDB T000)',
        titleEn: 'Green Phase Condition (LDB T000)',
        instructionTh: 'ที่ Rung 2 ช่อง 1 กด -|/|- (F6) -> ใส่ T000 -> ✓ ตกลง',
        instructionEn: 'On Rung 2 col 1, tap -|/|- (F6) -> T000 -> ✓ Apply',
        target: { rungIndex: 1, row: 0, col: 0 },
        highlightTool: 'F6',
        verify: (p) => rowHasCell(p, 1, 0, 'contact_nc', 'T000'),
        applyHint: (p) => {
          let next = placeHintCell(p, 1, 0, 0, { kind: 'contact_no', operand: 'R000' });
          next = placeHintCell(next, 1, 0, 1, { kind: 'contact_nc', operand: 'T000' });
          return next;
        },
      },
      {
        id: 'tl_step4',
        titleTh: 'ต่อคอยล์หลอดไฟเขียว (OUT R500)',
        titleEn: 'Drive Green Lamp (OUT R500)',
        instructionTh: 'กด -( )- (F7) -> ใส่ R500 -> ✓ ตกลง',
        instructionEn: 'Tap -( )- (F7) -> R500 -> ✓ Apply',
        target: { rungIndex: 1, row: 0, col: 9 },
        highlightTool: 'F7',
        verify: (p) =>
          p.rungs[1]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_out' &&
          norm(p.rungs[1]?.rows[0]?.[OUTPUT_COL]?.operand) === 'R500',
        applyHint: (p) =>
          placeHintCell(p, 1, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R500' }),
      },
      {
        id: 'tl_step5',
        titleTh: 'สร้างไฟแดงกะพริบด้วยนาฬิกา 1 วิ (CR2006 -> OUT R502)',
        titleEn: 'Add Red + 1s Blink (CR2006 -> OUT R502)',
        instructionTh: 'ที่ Rung 3 วาง LD T000 + LD CR2006 -> OUT R502 (กด ขั้นสูง เพื่อใช้ CR2006)',
        instructionEn: 'On Rung 3 place LD T000 + LD CR2006 -> OUT R502',
        target: { rungIndex: 2, row: 0, col: 0 },
        highlightTool: 'F5',
        verify: (p) =>
          rowHasCell(p, 2, 0, 'contact_no', 'CR2006') &&
          p.rungs[2]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_out' &&
          norm(p.rungs[2]?.rows[0]?.[OUTPUT_COL]?.operand) === 'R502',
        applyHint: (p) => {
          let next = placeHintCell(p, 2, 0, 0, { kind: 'contact_no', operand: 'T000' });
          next = placeHintCell(next, 2, 0, 1, { kind: 'contact_no', operand: 'CR2006' });
          next = placeHintCell(next, 2, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R502' });
          return next;
        },
      },
    ],
  },
  {
    lessonId: 'conveyor-counter',
    steps: [
      {
        id: 'cc_step1',
        titleTh: 'วางเซนเซอร์นับชิ้นงาน (LD R000)',
        titleEn: 'Place Part Sensor Input (LD R000)',
        instructionTh: 'ที่ Rung 1 ช่อง 1 กด -| |- (F5) -> ใส่ R000 -> ✓ ตกลง',
        instructionEn: 'On Rung 1 col 1, tap -| |- (F5) -> R000 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 0 },
        highlightTool: 'F5',
        verify: (p) => rowHasCell(p, 0, 0, 'contact_no', 'R000'),
        applyHint: (p) =>
          placeHintCell(p, 0, 0, 0, { kind: 'contact_no', operand: 'R000' }),
      },
      {
        id: 'cc_step2',
        titleTh: 'วางเคาน์เตอร์นับ 5 ชิ้น (C C000 #5)',
        titleEn: 'Place Counter Preset 5 (C C000 #5)',
        instructionTh: 'กด [C] -> แตะ C00 -> 0 (ช่อง 2 ตั้ง #5 ให้แล้ว) -> ✓ ตกลง',
        instructionEn: 'Tap [C] -> C00 -> 0 (#5 prefilled) -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 9 },
        highlightTool: 'CNT',
        verify: (p) =>
          p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.kind === 'cnt' &&
          norm(p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.operand) === 'C000',
        applyHint: (p) =>
          placeHintCell(p, 0, 0, OUTPUT_COL, { kind: 'cnt', operand: 'C000', operand2: '#5' }),
      },
      {
        id: 'cc_step3',
        titleTh: 'สร้าง Rung รีเซ็ตตัวนับ (LD R001 -> RES C000)',
        titleEn: 'Add Counter Reset Rung (LD R001 -> RES C000)',
        instructionTh: 'ที่ Rung 2 วาง LD R001 แล้วกด -(R)- ใส่ C000',
        instructionEn: 'On Rung 2 place LD R001 then -(R)- C000',
        target: { rungIndex: 1, row: 0, col: 0 },
        highlightTool: 'RES',
        verify: (p) =>
          rowHasCell(p, 1, 0, 'contact_no', 'R001') &&
          p.rungs[1]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_res' &&
          norm(p.rungs[1]?.rows[0]?.[OUTPUT_COL]?.operand) === 'C000',
        applyHint: (p) => {
          let next = placeHintCell(p, 1, 0, 0, { kind: 'contact_no', operand: 'R001' });
          next = placeHintCell(next, 1, 0, OUTPUT_COL, { kind: 'coil_res', operand: 'C000' });
          return next;
        },
      },
      {
        id: 'cc_step4',
        titleTh: 'เพิ่มยอดผลิตรวมด้วย @INC DM0000',
        titleEn: 'Count Total Parts with @INC DM0000',
        instructionTh: 'ที่ Rung 3 วาง LD R000 -> กด FUN (F8) เลือก INC แล้วแตะ @ และใส่ DM0000',
        instructionEn: 'On Rung 3 place LD R000 -> FUN INC (@) -> DM0000',
        target: { rungIndex: 2, row: 0, col: 0 },
        highlightTool: 'F8',
        verify: (p) =>
          p.rungs[2]?.rows[0]?.[OUTPUT_COL]?.kind === 'inc' &&
          norm(p.rungs[2]?.rows[0]?.[OUTPUT_COL]?.operand) === 'DM0000',
        applyHint: (p) => {
          let next = placeHintCell(p, 2, 0, 0, { kind: 'contact_no', operand: 'R000' });
          next = placeHintCell(next, 2, 0, OUTPUT_COL, {
            kind: 'inc',
            operand: 'DM0000',
            oneShot: true,
          });
          return next;
        },
      },
      {
        id: 'cc_step5',
        titleTh: 'เปิดไฟครบจำนวนเมื่อ C000 ทำงาน (LD C000 -> OUT R501)',
        titleEn: 'Turn ON Batch Full Lamp (LD C000 -> OUT R501)',
        instructionTh: 'ที่ Rung 4 วาง LD C000 แล้วต่อคอยล์ OUT R501',
        instructionEn: 'On Rung 4 place LD C000 then OUT R501',
        target: { rungIndex: 3, row: 0, col: 0 },
        highlightTool: 'F7',
        verify: (p) =>
          rowHasCell(p, 3, 0, 'contact_no', 'C000') &&
          p.rungs[3]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_out' &&
          norm(p.rungs[3]?.rows[0]?.[OUTPUT_COL]?.operand) === 'R501',
        applyHint: (p) => {
          let next = placeHintCell(p, 3, 0, 0, { kind: 'contact_no', operand: 'C000' });
          next = placeHintCell(next, 3, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R501' });
          return next;
        },
      },
    ],
  },
  {
    lessonId: 'flip-flop-clock',
    steps: [
      {
        id: 'ff_step1',
        titleTh: 'วางปุ่มกดสลับ Toggle (LD R000)',
        titleEn: 'Place Toggle Button (LD R000)',
        instructionTh: 'ที่ Rung 1 ช่อง 1 กด -| |- (F5) -> ใส่ R000 -> ✓ ตกลง',
        instructionEn: 'On Rung 1 col 1, tap -| |- (F5) -> R000 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 0 },
        highlightTool: 'F5',
        verify: (p) => rowHasCell(p, 0, 0, 'contact_no', 'R000'),
        applyHint: (p) =>
          placeHintCell(p, 0, 0, 0, { kind: 'contact_no', operand: 'R000' }),
      },
      {
        id: 'ff_step2',
        titleTh: 'สร้างพัลส์ 1 สแกน (DIFU MR000)',
        titleEn: 'Add 1-Scan Pulse Coil (DIFU MR000)',
        instructionTh: 'กด FUN (F8) -> เลือก DIFU -> แตะ MR00 -> 0 -> ✓ ตกลง',
        instructionEn: 'Tap FUN (F8) -> DIFU -> MR00 -> 0 -> ✓ Apply',
        target: { rungIndex: 0, row: 0, col: 9 },
        highlightTool: 'F8',
        verify: (p) =>
          p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_difu' &&
          norm(p.rungs[0]?.rows[0]?.[OUTPUT_COL]?.operand) === 'MR000',
        applyHint: (p) =>
          placeHintCell(p, 0, 0, OUTPUT_COL, { kind: 'coil_difu', operand: 'MR000' }),
      },
      {
        id: 'ff_step3',
        titleTh: 'สร้างวงจรสลับสถานะ XOR Flip-Flop -> R500',
        titleEn: 'Build XOR Flip-Flop Driving R500',
        instructionTh: 'ที่ Rung 2 สร้างเงื่อนไข MR000 สลับ R500 (แนะนำกด "ทำให้ดูขั้นนี้" เพื่อวางสาขา XOR)',
        instructionEn: 'Build XOR toggle on Rung 2 -> OUT R500 (tap Show Step for branch layout)',
        target: { rungIndex: 1, row: 0, col: 0 },
        highlightTool: 'sF5',
        verify: (p) =>
          p.rungs[1]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_out' &&
          norm(p.rungs[1]?.rows[0]?.[OUTPUT_COL]?.operand) === 'R500',
        applyHint: (p) => {
          let next = placeHintCell(p, 1, 0, 0, { kind: 'contact_no', operand: 'MR000' });
          next = placeHintCell(next, 1, 0, 1, { kind: 'contact_nc', operand: 'R500' });
          next = placeHintCell(next, 1, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R500' });
          next = ensureEditableRung(next, 1);
          next.rungs[1].rows.push(
            Array.from({ length: RUNG_COLS }, (_, c) =>
              c === 0
                ? { kind: 'contact_nc', operand: 'MR000' }
                : c === 1
                  ? { kind: 'contact_no', operand: 'R500' }
                  : createEmptyCell(),
            ),
          );
          next.rungs[1].verticals = [
            Array.from({ length: RUNG_COLS }, (_, c) => c === 2),
          ];
          return next;
        },
      },
      {
        id: 'ff_step4',
        titleTh: 'ต่อไฟกะพริบ 1 วินาที (LD R500 + LD CR2006 -> OUT R502)',
        titleEn: 'Add 1s Heartbeat Lamp (CR2006 -> OUT R502)',
        instructionTh: 'ที่ Rung 3 วาง LD R500 + LD CR2006 -> OUT R502',
        instructionEn: 'On Rung 3 place LD R500 + LD CR2006 -> OUT R502',
        target: { rungIndex: 2, row: 0, col: 0 },
        highlightTool: 'F5',
        verify: (p) =>
          rowHasCell(p, 2, 0, 'contact_no', 'CR2006') &&
          p.rungs[2]?.rows[0]?.[OUTPUT_COL]?.kind === 'coil_out' &&
          norm(p.rungs[2]?.rows[0]?.[OUTPUT_COL]?.operand) === 'R502',
        applyHint: (p) => {
          let next = placeHintCell(p, 2, 0, 0, { kind: 'contact_no', operand: 'R500' });
          next = placeHintCell(next, 2, 0, 1, { kind: 'contact_no', operand: 'CR2006' });
          next = placeHintCell(next, 2, 0, OUTPUT_COL, { kind: 'coil_out', operand: 'R502' });
          return next;
        },
      },
    ],
  },
];

export function getTutorialForLesson(lessonId: string): GuidedLessonTutorial {
  return GUIDED_TUTORIALS.find((t) => t.lessonId === lessonId) ?? GUIDED_TUTORIALS[0];
}

export function createPracticeBlankProgram(
  lessonId: string,
  plcModel: PlcModelId,
): LadderProgram {
  const sample = SAMPLE_LESSONS.find((s) => s.id === lessonId) ?? SAMPLE_LESSONS[0];
  return {
    name: `${sample.program.name}_Practice`,
    plcModel,
    comments: { ...sample.program.comments },
    ioConfig: sample.program.ioConfig.map((io) => ({ ...io })),
    rungs: [
      createEmptyRung(undefined, sample.titleTh),
      {
        ...createEmptyRung(undefined, 'END'),
        rows: [
          Array.from({ length: RUNG_COLS }, (_, c) =>
            c === OUTPUT_COL ? { kind: 'end' } : createEmptyCell(),
          ),
        ],
      },
    ],
  };
}
