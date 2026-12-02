import type { LadderCell, LadderProgram, LadderRung } from '../core/types.ts';
import { createEmptyCell, OUTPUT_COL, RUNG_COLS } from '../core/ladderUtils.ts';

export interface SampleLesson {
  id: string;
  levelTh: string;
  levelEn: string;
  titleTh: string;
  titleEn: string;
  summaryTh: string;
  summaryEn: string;
  stepsTh: string[];
  stepsEn: string[];
  program: LadderProgram;
}

function makeRow(placements: [number, LadderCell][], bridgeIfLeftEmpty = true): LadderCell[] {
  const row: LadderCell[] = Array.from({ length: RUNG_COLS }, () => createEmptyCell());
  let maxContactCol = -1;
  let hasOutputAt9 = false;
  for (const [col, cell] of placements) {
    if (col >= 0 && col < RUNG_COLS) {
      row[col] = { ...cell };
      if (col === OUTPUT_COL) hasOutputAt9 = true;
      else if (col > maxContactCol) maxContactCol = col;
    }
  }
  if (hasOutputAt9 && (maxContactCol >= 0 || bridgeIfLeftEmpty)) {
    for (let c = 0; c < OUTPUT_COL; c += 1) {
      if (row[c].kind === 'empty') {
        row[c] = { kind: 'hline' };
      }
    }
  }
  return row;
}

function makeRung(
  id: string,
  comment: string,
  rows: LadderCell[][],
  verticalLinks: [number, number][] = [],
): LadderRung {
  const verticals =
    rows.length > 1
      ? Array.from({ length: rows.length - 1 }, () =>
          Array.from({ length: RUNG_COLS }, () => false),
        )
      : [];
  for (const [r, c] of verticalLinks) {
    if (verticals[r] && c >= 0 && c < RUNG_COLS) {
      verticals[r][c] = true;
    }
  }
  return { id, comment, rows, verticals };
}

export const SAMPLE_LESSONS: SampleLesson[] = [
  {
    id: 'self-hold',
    levelTh: 'บทที่ 1 · พื้นฐาน',
    levelEn: 'Lesson 1 · Basics',
    titleTh: 'วงจร Self-Holding (Start / Stop)',
    titleEn: 'Self-Holding Start / Stop Circuit',
    summaryTh:
      'เรียนรู้วงจรค้างสถานะมาตรฐานของ PLC: กดปุ่ม Start (R000) เพื่อเดินมอเตอร์ R500 แล้วล็อกสถานะผ่านหน้าสัมผัสขนานของ R500 เอง จนกว่าจะกดปุ่ม Stop (R001)',
    summaryEn:
      'Classic PLC latching circuit: pressing Start (R000) energizes output R500, which seals in around R000 via a parallel OR branch until Stop (R001) opens the path.',
    stepsTh: [
      'กดปุ่ม Simulator ด้านบน แล้วเปลี่ยนสถานะเป็น RUN',
      'แตะปุ่ม R000 (PB Start) 1 ครั้ง — จะเห็นเส้นไฟสีเขียวไหลผ่าน R000 และ R500 ค้างเป็นสีเหลือง/เขียวแม้ปล่อยนิ้ว',
      'แตะปุ่ม R001 (PB Stop) 1 ครั้ง — หน้าสัมผัส LDB R001 จะตัดวงจรทำให้ R500 หยุดทำงานทันที',
    ],
    stepsEn: [
      'Click Simulator on the top bar and switch PLC state to RUN.',
      'Tap R000 (PB Start) once — green power flows and R500 stays latched ON after release.',
      'Tap R001 (PB Stop) once — NC contact LDB R001 breaks power and releases the latch.',
    ],
    program: {
      name: '01_SelfHolding_StartStop',
      plcModel: 'KV-8000',
      comments: {
        R000: 'PB_START (NO)',
        R001: 'PB_STOP (NC logic)',
        R500: 'MOTOR_MC1',
      },
      ioConfig: [
        { address: 'R000', mode: 'PB', labelTh: 'ปุ่ม Start', labelEn: 'PB Start' },
        { address: 'R001', mode: 'PB', labelTh: 'ปุ่ม Stop', labelEn: 'PB Stop' },
      ],
      rungs: [
        makeRung(
          'sh_1',
          'Self-Holding Motor Latch: R000 Start / R001 Stop -> R500',
          [
            makeRow([
              [0, { kind: 'contact_no', operand: 'R000' }],
              [1, { kind: 'contact_nc', operand: 'R001' }],
              [9, { kind: 'coil_out', operand: 'R500' }],
            ]),
            makeRow([[0, { kind: 'contact_no', operand: 'R500' }]]),
          ],
          [[0, 1]],
        ),
        makeRung('sh_2', 'End of Program Scan', [makeRow([[9, { kind: 'end' }]])]),
      ],
    },
  },
  {
    id: 'star-delta',
    levelTh: 'บทที่ 2 · ไทม์เมอร์ Keyence',
    levelEn: 'Lesson 2 · Countdown Timer',
    titleTh: 'สตาร์ทมอเตอร์ Star-Delta (TMR T000 5.0s)',
    titleEn: 'Star-Delta Motor Starter (TMR T000 5.0s)',
    summaryTh:
      'สาธิตจุดเด่นไทม์เมอร์ของ KEYENCE แบบนับถอยหลัง (TMR T000 #50 = 5.0 วินาที): เมื่อ T000 นับจาก 50 ลงถึง 0 บิต T000 จะ ON เพื่อสลับจาก Star (R501) ไปเป็น Delta (R502) พร้อม Interlock ป้องกันการลัดวงจร',
    summaryEn:
      'Demonstrates authentic Keyence countdown timing (TMR T000 #50 = 5.0s). As T000 counts down from 50 to 0, it transitions the motor cleanly from Star (R501) to Delta (R502) with mutual interlocks.',
    stepsTh: [
      'เข้าโหมด Simulator -> RUN แล้วแตะ R000 (PB Start)',
      'สังเกต R500 (Main) และ R501 (Star) ติดทันที พร้อมดูค่า T000 บน Ladder ที่นับถอยหลัง 50 -> 49 -> ... -> 0',
      'เมื่อครบ 5.0 วินาที R501 (Star) จะดับและ R502 (Delta) จะติดแทนโดยอัตโนมัติ แตะ R001 เพื่อหยุดมอเตอร์',
    ],
    stepsEn: [
      'Enter Simulator -> RUN and press R000 (PB Start).',
      'Observe Main (R500) and Star (R501) energize while TMR T000 counts down from 50 toward 0.',
      'When T000 hits 0 after 5.0s, R501 drops out and R502 (Delta) engages cleanly.',
    ],
    program: {
      name: '02_StarDelta_Starter',
      plcModel: 'KV-8000',
      comments: {
        R000: 'PB_START',
        R001: 'PB_STOP',
        MR000: 'RUN_LATCH',
        T000: 'STAR_DELTA_5S',
        R500: 'KM_MAIN',
        R501: 'KY_STAR',
        R502: 'KD_DELTA',
      },
      ioConfig: [
        { address: 'R000', mode: 'PB', labelTh: 'Start มอเตอร์', labelEn: 'Motor Start' },
        { address: 'R001', mode: 'PB', labelTh: 'Stop มอเตอร์', labelEn: 'Motor Stop' },
      ],
      rungs: [
        makeRung(
          'sd_1',
          'Main Run Latch Relay (MR000)',
          [
            makeRow([
              [0, { kind: 'contact_no', operand: 'R000' }],
              [1, { kind: 'contact_nc', operand: 'R001' }],
              [9, { kind: 'coil_out', operand: 'MR000' }],
            ]),
            makeRow([[0, { kind: 'contact_no', operand: 'MR000' }]]),
          ],
          [[0, 1]],
        ),
        makeRung('sd_2', 'Main Contactor KM (R500)', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'MR000' }],
            [9, { kind: 'coil_out', operand: 'R500' }],
          ]),
        ]),
        makeRung('sd_3', 'Countdown Timer 5.0 sec (100ms x 50)', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'MR000' }],
            [9, { kind: 'tmr', operand: 'T000', operand2: '#50' }],
          ]),
        ]),
        makeRung('sd_4', 'Star Contactor KY (R501) with Delta Interlock', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'MR000' }],
            [1, { kind: 'contact_nc', operand: 'T000' }],
            [2, { kind: 'contact_nc', operand: 'R502' }],
            [9, { kind: 'coil_out', operand: 'R501' }],
          ]),
        ]),
        makeRung('sd_5', 'Delta Contactor KD (R502) with Star Interlock', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'MR000' }],
            [1, { kind: 'contact_no', operand: 'T000' }],
            [2, { kind: 'contact_nc', operand: 'R501' }],
            [9, { kind: 'coil_out', operand: 'R502' }],
          ]),
        ]),
        makeRung('sd_6', 'Program End', [makeRow([[9, { kind: 'end' }]])]),
      ],
    },
  },
  {
    id: 'traffic-light',
    levelTh: 'บทที่ 3 · ลำดับเวลา + CR2006',
    levelEn: 'Lesson 3 · Sequence + CR2006',
    titleTh: 'ไฟจราจร 3 สี + ไฟคนข้ามกะพริบ (CR2006)',
    titleEn: '3-Color Traffic Light + CR2006 Walk Blink',
    summaryTh:
      'วนลูปเวลา 3 ช่วงต่อเนื่อง (เขียว R500 4s -> เหลือง R501 2s -> แดง R502 4s) พร้อมใช้รีเลย์พิเศษ CR2006 (สัญญาณนาฬิกา 1 วินาที) กะพริบไฟคนข้ามทางม้าลาย R503',
    summaryEn:
      'Cascaded countdown timers drive Green (4s) -> Yellow (2s) -> Red (4s) continuously while CR2006 (1-second clock relay) blinks pedestrian walk lamp R503 during Red.',
    stepsTh: [
      'เข้าโหมด Simulator -> RUN แล้วแตะสวิตช์ R000 (SW Auto Run) ให้เป็น ON',
      'ดูการทำงานวนซ้ำ เขียว -> เหลือง -> แดง และเปิดแท็บ Timing Chart เพื่อดูกราฟสัญญาณแบบ Real-Time',
      'สังเกตเมื่อถึงช่วงไฟแดง R502 ไฟคนข้าม R503 จะกะพริบตามจังหวะของ CR2006',
    ],
    stepsEn: [
      'Switch to Simulator -> RUN and turn ON toggle switch R000 (SW Auto Run).',
      'Watch R500 -> R501 -> R502 cycle repeatedly; open the Timing Chart tab for live traces.',
      'During the Red phase, R503 blinks at 1 Hz driven by special system relay CR2006.',
    ],
    program: {
      name: '03_Traffic_Light_CR2006',
      plcModel: 'KV-8000',
      comments: {
        R000: 'AUTO_RUN_SW',
        T000: 'GREEN_4S',
        T001: 'YELLOW_2S',
        T002: 'RED_4S',
        R500: 'GREEN_LAMP',
        R501: 'YELLOW_LAMP',
        R502: 'RED_LAMP',
        R503: 'WALK_BLINK_LAMP',
        CR2006: '1S_CLOCK_PULSE',
      },
      ioConfig: [
        { address: 'R000', mode: 'SW', labelTh: 'สวิตช์ Auto Run', labelEn: 'SW Auto Run' },
      ],
      rungs: [
        makeRung('tl_1', 'Step 1 Timer: Green 4.0s (resets when cycle T002 ends)', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R000' }],
            [1, { kind: 'contact_nc', operand: 'T002' }],
            [9, { kind: 'tmr', operand: 'T000', operand2: '#40' }],
          ]),
        ]),
        makeRung('tl_2', 'Step 2 Timer: Yellow 2.0s', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R000' }],
            [1, { kind: 'contact_no', operand: 'T000' }],
            [9, { kind: 'tmr', operand: 'T001', operand2: '#20' }],
          ]),
        ]),
        makeRung('tl_3', 'Step 3 Timer: Red 4.0s', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R000' }],
            [1, { kind: 'contact_no', operand: 'T001' }],
            [9, { kind: 'tmr', operand: 'T002', operand2: '#40' }],
          ]),
        ]),
        makeRung('tl_4', 'Green Lamp R500', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R000' }],
            [1, { kind: 'contact_nc', operand: 'T000' }],
            [9, { kind: 'coil_out', operand: 'R500' }],
          ]),
        ]),
        makeRung('tl_5', 'Yellow Lamp R501', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R000' }],
            [1, { kind: 'contact_no', operand: 'T000' }],
            [2, { kind: 'contact_nc', operand: 'T001' }],
            [9, { kind: 'coil_out', operand: 'R501' }],
          ]),
        ]),
        makeRung('tl_6', 'Red Lamp R502', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R000' }],
            [1, { kind: 'contact_no', operand: 'T001' }],
            [2, { kind: 'contact_nc', operand: 'T002' }],
            [9, { kind: 'coil_out', operand: 'R502' }],
          ]),
        ]),
        makeRung('tl_7', 'Pedestrian Walk Lamp R503 (CR2006 1s Blink)', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R502' }],
            [1, { kind: 'contact_no', operand: 'CR2006' }],
            [9, { kind: 'coil_out', operand: 'R503' }],
          ]),
        ]),
        makeRung('tl_8', 'End of Program', [makeRow([[9, { kind: 'end' }]])]),
      ],
    },
  },
  {
    id: 'conveyor-counter',
    levelTh: 'บทที่ 4 · Counter & Data Math',
    levelEn: 'Lesson 4 · Counter & @INC',
    titleTh: 'นับชิ้นงานบนสายพาน (C000 + @INC + LD>= + MOV)',
    titleEn: 'Conveyor Batch Counter (C000 + @INC + LD>= + MOV)',
    summaryTh:
      'ฝึกใช้เคาน์เตอร์ C000 ตั้งเป้า 5 ชิ้น พร้อมคำสั่งขอบขาขึ้น @INC DM0000 นับยอดผลิตรวมทั้งหมด, ใช้การเปรียบเทียบ LD>= C000 #5 สั่งไฟ Batch Full (R501), และส่งรหัสสถานะด้วย MOV',
    summaryEn:
      'Combines counter C000 (preset 5), one-shot @INC DM0000 for total pieces produced, inline comparison LD>= C000 #5 to illuminate Batch Full (R501), and MOV status reporting.',
    stepsTh: [
      'เปิด Simulator -> RUN และสลับ R000 (สายพาน) เป็น ON เพื่อเดินสายพาน R500',
      'กด R001 (เซนเซอร์ชิ้นงาน) ทีละครั้ง 5 ครั้ง — ดูค่า C000 และ DM0000 ใน Watch Monitor',
      'เมื่อครบ 5 ชิ้น สายพาน R500 จะหยุด ไฟเต็มกล่อง R501 จะติด และ DM0010 = 100 จากนั้นกด R002 (Reset Batch) เพื่อเริ่มกล่องใหม่',
    ],
    stepsEn: [
      'Switch to Simulator -> RUN and turn ON R000 (Conveyor Switch).',
      'Tap R001 (Part Sensor PB) 5 times — watch C000 count to 5 while DM0000 tracks total.',
      'At 5 parts, conveyor R500 stops, R501 illuminates, and MOV writes #100 to DM0010. Press R002 to reset the batch.',
    ],
    program: {
      name: '04_Conveyor_Counter_Math',
      plcModel: 'KV-8000',
      comments: {
        R000: 'CONVEYOR_SW',
        R001: 'PART_SENSOR_PB',
        R002: 'RESET_BATCH_PB',
        C000: 'BATCH_CNT_5',
        R500: 'CONVEYOR_MOTOR',
        R501: 'BATCH_FULL_LAMP',
        DM0000: 'TOTAL_PARTS_PRODUCED',
        DM0010: 'BATCH_STATUS_CODE',
      },
      ioConfig: [
        { address: 'R000', mode: 'SW', labelTh: 'สวิตช์สายพาน', labelEn: 'Conveyor SW' },
        { address: 'R001', mode: 'PB', labelTh: 'เซนเซอร์ชิ้นงาน', labelEn: 'Part Sensor' },
        { address: 'R002', mode: 'PB', labelTh: 'รีเซ็ตล็อต', labelEn: 'Reset Batch' },
      ],
      rungs: [
        makeRung('cc_1', 'Run Conveyor while R000 ON and Batch not Full', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R000' }],
            [1, { kind: 'contact_nc', operand: 'C000' }],
            [9, { kind: 'coil_out', operand: 'R500' }],
          ]),
        ]),
        makeRung('cc_2', 'Batch Counter C000 Preset = #5', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R001' }],
            [9, { kind: 'cnt', operand: 'C000', operand2: '#5' }],
          ]),
        ]),
        makeRung('cc_3', 'Increment Total Produced DM0000 on Rising Edge (@INC)', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R001' }],
            [9, { kind: 'inc', operand: 'DM0000', oneShot: true }],
          ]),
        ]),
        makeRung('cc_4', 'Inline Compare C000 >= #5 -> Batch Full Lamp R501', [
          makeRow([
            [0, { kind: 'cmp_ge', operand: 'C000', operand2: '#5' }],
            [9, { kind: 'coil_out', operand: 'R501' }],
          ]),
        ]),
        makeRung('cc_5', 'Write Status Code #100 into DM0010 when Full', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'C000' }],
            [9, { kind: 'mov', operand: '#100', operand2: 'DM0010', oneShot: true }],
          ]),
        ]),
        makeRung(
          'cc_6',
          'Reset Counter C000 & Clear DM0010 on R002',
          [
            makeRow([
              [0, { kind: 'contact_no', operand: 'R002' }],
              [9, { kind: 'coil_res', operand: 'C000' }],
            ]),
            makeRow([[9, { kind: 'mov', operand: '#0', operand2: 'DM0010' }]], false),
          ],
          [[0, 9]],
        ),
        makeRung('cc_7', 'Program End', [makeRow([[9, { kind: 'end' }]])]),
      ],
    },
  },
  {
    id: 'flip-flop-clock',
    levelTh: 'บทที่ 5 · พัลส์ & รีเลย์พิเศษ',
    levelEn: 'Lesson 5 · Edge Pulse & CR Clocks',
    titleTh: 'ปุ่มเดียวสลับเปิด-ปิด (DIFU Flip-Flop) + CR2005/CR2006',
    titleEn: '1-Button Flip-Flop (DIFU) & CR2005/CR2006 Clock',
    summaryTh:
      'วงจรยอดฮิตสำหรับปุ่มกดเดียวสลับสถานะ Toggle ด้วย DIFU MR000 (พัลส์ขอบขาขึ้น 1 สแกน) พร้อมสาธิตความเร็วของรีเลย์พิเศษ CR2005 (100ms) และ CR2006 (1s)',
    summaryEn:
      'Industrial 1-button toggle flip-flop using 1-scan pulse coil DIFU MR000, plus visual heartbeat outputs driven by CR2005 (100 ms) and CR2006 (1 s).',
    stepsTh: [
      'เข้าโหมด Simulator -> RUN แล้วกดปุ่ม R000 1 ครั้ง — R500 จะสลับเป็น ON และไฟ R501 (100ms) / R502 (1s) จะเริ่มกะพริบ',
      'กดปุ่ม R000 ซ้ำอีกครั้ง — R500 จะสลับกลับเป็น OFF ทันที',
      'ทดลองเปลี่ยนไปที่แท็บ Timing Chart เพื่อเปรียบเทียบความถี่ CR2005 กับ CR2006',
    ],
    stepsEn: [
      'Switch to Simulator -> RUN and press R000 once — R500 toggles ON and clock lamps R501/R502 begin blinking.',
      'Press R000 a second time — R500 toggles back OFF cleanly.',
      'Open Timing Chart to compare CR2005 (100ms) vs CR2006 (1s) pulse frequencies.',
    ],
    program: {
      name: '05_FlipFlop_DIFU_Clocks',
      plcModel: 'KV-8000',
      comments: {
        R000: 'PB_TOGGLE',
        MR000: 'EDGE_PULSE_1SCAN',
        R500: 'TOGGLED_STATE',
        R501: 'FAST_BLINK_100MS',
        R502: 'SLOW_BLINK_1S',
      },
      ioConfig: [
        { address: 'R000', mode: 'PB', labelTh: 'ปุ่ม Toggle ปุ่มเดียว', labelEn: 'Single Toggle PB' },
      ],
      rungs: [
        makeRung('ff_1', '1-Scan Rising Edge Pulse via DIFU MR000', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R000' }],
            [9, { kind: 'coil_difu', operand: 'MR000' }],
          ]),
        ]),
        makeRung(
          'ff_2',
          'XOR Flip-Flop: Toggle R500 on each MR000 pulse',
          [
            makeRow([
              [0, { kind: 'contact_no', operand: 'MR000' }],
              [1, { kind: 'contact_nc', operand: 'R500' }],
              [9, { kind: 'coil_out', operand: 'R500' }],
            ]),
            makeRow([
              [0, { kind: 'contact_nc', operand: 'MR000' }],
              [1, { kind: 'contact_no', operand: 'R500' }],
            ]),
          ],
          [[0, 2]],
        ),
        makeRung('ff_3', 'Fast Blink 100ms (CR2005)', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R500' }],
            [1, { kind: 'contact_no', operand: 'CR2005' }],
            [9, { kind: 'coil_out', operand: 'R501' }],
          ]),
        ]),
        makeRung('ff_4', 'Slow Blink 1s (CR2006)', [
          makeRow([
            [0, { kind: 'contact_no', operand: 'R500' }],
            [1, { kind: 'contact_no', operand: 'CR2006' }],
            [9, { kind: 'coil_out', operand: 'R502' }],
          ]),
        ]),
        makeRung('ff_5', 'Program End', [makeRow([[9, { kind: 'end' }]])]),
      ],
    },
  },
];

export function cloneProgram(p: LadderProgram): LadderProgram {
  return JSON.parse(JSON.stringify(p)) as LadderProgram;
}
