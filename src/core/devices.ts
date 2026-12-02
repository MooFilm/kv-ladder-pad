import type {
  CellKind,
  DeviceType,
  InstructionSpec,
  ParsedOperand,
  PlcModelId,
} from './types.ts';
import { getPlcModelProfile } from './plcModels.ts';

export const CHANNEL_BIT_DEVICES = new Set<DeviceType>(['R', 'MR', 'LR', 'CR']);
export const LINEAR_BIT_DEVICES = new Set<DeviceType>(['T', 'C']);
export const WORD_DEVICES = new Set<DeviceType>(['DM', 'EM', 'CM']);

export const ALL_DEVICE_TYPES: DeviceType[] = ['R', 'MR', 'LR', 'CR', 'T', 'C', 'DM', 'EM', 'CM'];

export const UNASSIGNED_OPERAND = '???';

export function isUnassignedOperand(raw: string | undefined): boolean {
  return (raw ?? '').trim() === UNASSIGNED_OPERAND;
}

export function isChannelBitDevice(type: DeviceType): boolean {
  return CHANNEL_BIT_DEVICES.has(type);
}

export function isWordDevice(type: DeviceType): boolean {
  return WORD_DEVICES.has(type);
}

export function isReadOnlySystemDevice(operand: string | undefined): boolean {
  if (!operand) return false;
  const parsed = parseOperand(operand);
  if (!parsed.valid || parsed.kind !== 'device' || !parsed.deviceType) return false;
  if (parsed.deviceType === 'CR') {
    return (parsed.number ?? 0) >= 2000;
  }
  if (parsed.deviceType === 'CM') {
    return true;
  }
  return false;
}

export function formatDevice(
  type: DeviceType,
  num: number,
  zeroSuppress = false,
  bitIndex?: number,
): string {
  let numStr: string;
  if (zeroSuppress) {
    numStr = String(num);
  } else if (type === 'DM' || type === 'EM') {
    numStr = String(num).padStart(4, '0');
  } else {
    numStr = String(num).padStart(3, '0');
  }
  const base = `${type}${numStr}`;
  return bitIndex !== undefined ? `${base}.${bitIndex}` : base;
}

export function getModelMaxForDevice(model: PlcModelId, type: DeviceType): number {
  const p = getPlcModelProfile(model);
  switch (type) {
    case 'R':
      return p.maxR;
    case 'MR':
      return p.maxMR;
    case 'LR':
      return p.maxLR;
    case 'CR':
      return p.maxCR;
    case 'T':
      return p.maxT;
    case 'C':
      return p.maxC;
    case 'DM':
      return p.maxDM;
    case 'EM':
      return p.maxEM;
    case 'CM':
      return p.maxCM;
  }
}

export interface ParseOperandOptions {
  allowBareNumber?: boolean;
  plcModel?: PlcModelId;
  zeroSuppress?: boolean;
}

export function parseOperand(
  rawInput: string | undefined,
  options: ParseOperandOptions = {},
): ParsedOperand {
  const raw = (rawInput ?? '').trim();
  const upper = raw.toUpperCase();
  if (!upper) {
    return {
      raw,
      valid: false,
      kind: 'invalid',
      normalized: '',
      errorReason: 'Empty operand',
    };
  }

  // Constants: #10, #-5, K10, $FF, or bare numbers when enabled
  if (upper.startsWith('#') || upper.startsWith('K')) {
    const body = upper.slice(1);
    if (/^[+-]?\d+$/.test(body)) {
      const val = Number.parseInt(body, 10);
      if (val >= -32768 && val <= 65535) {
        return {
          raw,
          valid: true,
          kind: 'const',
          constValue: val,
          normalized: `#${val}`,
        };
      }
      return {
        raw,
        valid: false,
        kind: 'invalid',
        normalized: upper,
        errorReason: 'Constant out of 16-bit range (-32768..65535)',
      };
    }
    return {
      raw,
      valid: false,
      kind: 'invalid',
      normalized: upper,
      errorReason: 'Invalid decimal constant',
    };
  }

  if (upper.startsWith('$') || upper.startsWith('H')) {
    const body = upper.slice(1);
    if (/^[0-9A-F]+$/.test(body)) {
      const val = Number.parseInt(body, 16);
      if (val >= 0 && val <= 0xffff) {
        return {
          raw,
          valid: true,
          kind: 'const',
          constValue: val,
          normalized: `$${body}`,
        };
      }
      return {
        raw,
        valid: false,
        kind: 'invalid',
        normalized: upper,
        errorReason: 'Hex constant out of 16-bit range ($0..$FFFF)',
      };
    }
  }

  if (options.allowBareNumber && /^[+-]?\d+$/.test(upper)) {
    const val = Number.parseInt(upper, 10);
    if (val >= -32768 && val <= 65535) {
      return {
        raw,
        valid: true,
        kind: 'const',
        constValue: val,
        normalized: `#${val}`,
      };
    }
    return {
      raw,
      valid: false,
      kind: 'invalid',
      normalized: upper,
      errorReason: 'Number out of 16-bit range',
    };
  }

  // Keyence Device match: MR, LR, CR, DM, EM, CM, R, T, C (longest prefix first)
  const match = /^(MR|LR|CR|DM|EM|CM|R|T|C)(\d+)(?:\.(\d+))?$/.exec(upper);
  if (!match) {
    return {
      raw,
      valid: false,
      kind: 'invalid',
      normalized: upper,
      errorReason: `Unrecognized device syntax "${upper}"`,
    };
  }

  const deviceType = match[1] as DeviceType;
  const num = Number.parseInt(match[2], 10);
  const bitStr = match[3];
  const bitIndex = bitStr !== undefined ? Number.parseInt(bitStr, 10) : undefined;

  if (CHANNEL_BIT_DEVICES.has(deviceType)) {
    if (bitIndex !== undefined) {
      return {
        raw,
        valid: false,
        kind: 'invalid',
        deviceType,
        number: num,
        normalized: upper,
        errorReason: `Bit device ${deviceType} does not take .bit suffix`,
      };
    }
    // Authentic Keyence channel+bit rule: bit offset within channel must be 00..15!
    if (num % 100 > 15) {
      return {
        raw,
        valid: false,
        kind: 'invalid',
        deviceType,
        number: num,
        normalized: upper,
        errorReason: `Invalid Keyence channel bit offset (${num % 100}): must be 00..15`,
      };
    }
  } else if (LINEAR_BIT_DEVICES.has(deviceType)) {
    if (bitIndex !== undefined) {
      return {
        raw,
        valid: false,
        kind: 'invalid',
        deviceType,
        number: num,
        normalized: upper,
        errorReason: `Device ${deviceType} does not take .bit suffix`,
      };
    }
  } else if (WORD_DEVICES.has(deviceType)) {
    if (bitIndex !== undefined && (bitIndex < 0 || bitIndex > 15)) {
      return {
        raw,
        valid: false,
        kind: 'invalid',
        deviceType,
        number: num,
        bitIndex,
        normalized: upper,
        errorReason: `Word bit index must be 0..15`,
      };
    }
  }

  if (options.plcModel) {
    const maxAllowed = getModelMaxForDevice(options.plcModel, deviceType);
    if (maxAllowed === 0 && deviceType === 'EM') {
      return {
        raw,
        valid: false,
        kind: 'invalid',
        deviceType,
        number: num,
        normalized: upper,
        errorReason: `${options.plcModel} does not support ${deviceType} devices`,
      };
    }
    if (num > maxAllowed) {
      return {
        raw,
        valid: false,
        kind: 'invalid',
        deviceType,
        number: num,
        normalized: upper,
        errorReason: `${deviceType}${num} exceeds ${options.plcModel} limit (${maxAllowed})`,
      };
    }
  }

  const normalized = formatDevice(deviceType, num, Boolean(options.zeroSuppress), bitIndex);
  return {
    raw,
    valid: true,
    kind: 'device',
    deviceType,
    number: num,
    bitIndex,
    normalized,
  };
}

export function normalizeDevice(raw: string, zeroSuppress = false): string {
  const parsed = parseOperand(raw, { allowBareNumber: true, zeroSuppress });
  return parsed.valid ? parsed.normalized : raw.trim().toUpperCase();
}

export function normalizeBitOperand(raw: string, zeroSuppress = false): string {
  const parsed = parseOperand(raw, { allowBareNumber: false, zeroSuppress });
  return parsed.valid ? parsed.normalized : raw.trim().toUpperCase();
}

export function isValidBitOperand(raw: string | undefined, plcModel?: PlcModelId): boolean {
  const parsed = parseOperand(raw, { allowBareNumber: false, plcModel });
  if (!parsed.valid || parsed.kind !== 'device' || !parsed.deviceType) return false;
  if (WORD_DEVICES.has(parsed.deviceType)) {
    return parsed.bitIndex !== undefined;
  }
  return true;
}

export function isValidWordOrConstOperand(
  raw: string | undefined,
  plcModel?: PlcModelId,
): boolean {
  const parsed = parseOperand(raw, { allowBareNumber: true, plcModel });
  if (!parsed.valid) return false;
  if (parsed.kind === 'const') return true;
  if (parsed.deviceType && parsed.bitIndex === undefined) {
    return (
      WORD_DEVICES.has(parsed.deviceType) ||
      LINEAR_BIT_DEVICES.has(parsed.deviceType) ||
      CHANNEL_BIT_DEVICES.has(parsed.deviceType)
    );
  }
  return false;
}

export function isValidWordDestination(
  raw: string | undefined,
  plcModel?: PlcModelId,
): boolean {
  const parsed = parseOperand(raw, { allowBareNumber: false, plcModel });
  if (!parsed.valid || parsed.kind !== 'device' || !parsed.deviceType) return false;
  if (isReadOnlySystemDevice(parsed.normalized)) return false;
  return WORD_DEVICES.has(parsed.deviceType) && parsed.bitIndex === undefined;
}

export const INSTRUCTIONS_CATALOG: InstructionSpec[] = [
  // Wiring & Contacts
  {
    kind: 'hline',
    mnemonic: 'HLINE',
    aliases: ['-', 'LINE'],
    category: 'contact',
    arity: 0,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'เส้นต่อวงจร',
    labelEn: 'Horizontal Wire',
    descTh: 'เส้นเชื่อมส่งไฟจากซ้ายไปขวาในเซลล์',
    descEn: 'Horizontal continuity link across the cell',
    syntax: 'HLINE',
  },
  {
    kind: 'contact_no',
    mnemonic: 'LD',
    aliases: ['A', 'X', 'XIC', 'AND', 'OR'],
    category: 'contact',
    arity: 1,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'หน้าสัมผัสปกติเปิด (A)',
    labelEn: 'NO Contact (LD)',
    descTh: 'ไฟผ่านเมื่อบิตเป็น ON (ตรงกับ A / X / XIC)',
    descEn: 'Passes power when target bit is ON',
    syntax: 'LD R000',
    shortcut: 'F5',
  },
  {
    kind: 'contact_nc',
    mnemonic: 'LDB',
    aliases: ['B', 'LDI', 'XIO', 'ANI', 'ANB', 'ORI', 'ORB'],
    category: 'contact',
    arity: 1,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'หน้าสัมผัสปกติปิด (B)',
    labelEn: 'NC Contact (LDB)',
    descTh: 'ไฟผ่านเมื่อบิตเป็น OFF (ตรงกับ B / LDI / XIO)',
    descEn: 'Passes power when target bit is OFF',
    syntax: 'LDB R001',
    shortcut: 'F6',
  },
  {
    kind: 'contact_p',
    mnemonic: 'LDP',
    aliases: ['P', 'ANP', 'ORP'],
    category: 'contact',
    arity: 1,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'ขอบขาขึ้น (P)',
    labelEn: 'Rising Edge Contact (LDP)',
    descTh: 'ส่งสัญญาณ 1 สแกนเมื่อบิตเปลี่ยนจาก OFF เป็น ON',
    descEn: 'Passes power for 1 scan on OFF -> ON transition',
    syntax: 'LDP R000',
  },
  {
    kind: 'contact_f',
    mnemonic: 'LDF',
    aliases: ['F', 'ANF', 'ORF'],
    category: 'contact',
    arity: 1,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'ขอบขาลง (F)',
    labelEn: 'Falling Edge Contact (LDF)',
    descTh: 'ส่งสัญญาณ 1 สแกนเมื่อบิตเปลี่ยนจาก ON เป็น OFF',
    descEn: 'Passes power for 1 scan on ON -> OFF transition',
    syntax: 'LDF R000',
  },
  {
    kind: 'mep',
    mnemonic: 'MEP',
    aliases: ['ONS'],
    category: 'contact',
    arity: 0,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'พัลส์ขอบขาขึ้นของเส้นไฟ',
    labelEn: 'Leading Edge Pulse (MEP)',
    descTh: 'สร้างพัลส์ 1 สแกนเมื่อไฟด้านหน้าเปลี่ยนเป็น ON',
    descEn: 'Emits 1-scan pulse when incoming power turns ON',
    syntax: 'MEP',
  },
  {
    kind: 'mef',
    mnemonic: 'MEF',
    aliases: [],
    category: 'contact',
    arity: 0,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'พัลส์ขอบขาลงของเส้นไฟ',
    labelEn: 'Trailing Edge Pulse (MEF)',
    descTh: 'สร้างพัลส์ 1 สแกนเมื่อไฟด้านหน้าเปลี่ยนเป็น OFF',
    descEn: 'Emits 1-scan pulse when incoming power turns OFF',
    syntax: 'MEF',
  },
  {
    kind: 'inv',
    mnemonic: 'INV',
    aliases: ['NOT'],
    category: 'contact',
    arity: 0,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'กลับสถานะลอจิก (INV)',
    labelEn: 'Invert Power (INV)',
    descTh: 'กลับสถานะไฟด้านหน้าจาก ON เป็น OFF และ OFF เป็น ON',
    descEn: 'Inverts the incoming power-flow state',
    syntax: 'INV',
  },

  // Inline Compare Contacts
  {
    kind: 'cmp_eq',
    mnemonic: 'LD=',
    aliases: ['AND=', 'OR=', '=', 'EQU'],
    category: 'compare_inline',
    arity: 2,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'เปรียบเทียบเท่ากับ (=)',
    labelEn: 'Inline Compare = (LD=)',
    descTh: 'ไฟผ่านเมื่อ S1 = S2',
    descEn: 'Passes power when S1 == S2',
    syntax: 'LD= DM0000 #10',
  },
  {
    kind: 'cmp_ne',
    mnemonic: 'LD<>',
    aliases: ['AND<>', 'OR<>', '<>', 'NEQ'],
    category: 'compare_inline',
    arity: 2,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'เปรียบเทียบไม่เท่ากับ (<>)',
    labelEn: 'Inline Compare <> (LD<>)',
    descTh: 'ไฟผ่านเมื่อ S1 ≠ S2',
    descEn: 'Passes power when S1 != S2',
    syntax: 'LD<> DM0000 #0',
  },
  {
    kind: 'cmp_lt',
    mnemonic: 'LD<',
    aliases: ['AND<', 'OR<', '<', 'LES'],
    category: 'compare_inline',
    arity: 2,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'เปรียบเทียบน้อยกว่า (<)',
    labelEn: 'Inline Compare < (LD<)',
    descTh: 'ไฟผ่านเมื่อ S1 < S2',
    descEn: 'Passes power when S1 < S2',
    syntax: 'LD< C000 #5',
  },
  {
    kind: 'cmp_le',
    mnemonic: 'LD<=',
    aliases: ['AND<=', 'OR<=', '<=', 'LEQ'],
    category: 'compare_inline',
    arity: 2,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'เปรียบเทียบน้อยกว่าหรือเท่ากับ (<=)',
    labelEn: 'Inline Compare <= (LD<=)',
    descTh: 'ไฟผ่านเมื่อ S1 <= S2',
    descEn: 'Passes power when S1 <= S2',
    syntax: 'LD<= DM0000 #100',
  },
  {
    kind: 'cmp_gt',
    mnemonic: 'LD>',
    aliases: ['AND>', 'OR>', '>', 'GRT'],
    category: 'compare_inline',
    arity: 2,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'เปรียบเทียบมากกว่า (>)',
    labelEn: 'Inline Compare > (LD>)',
    descTh: 'ไฟผ่านเมื่อ S1 > S2',
    descEn: 'Passes power when S1 > S2',
    syntax: 'LD> DM0000 #0',
  },
  {
    kind: 'cmp_ge',
    mnemonic: 'LD>=',
    aliases: ['AND>=', 'OR>=', '>=', 'GEQ'],
    category: 'compare_inline',
    arity: 2,
    supportsOneShot: false,
    isOutput: false,
    labelTh: 'เปรียบเทียบมากกว่าหรือเท่ากับ (>=)',
    labelEn: 'Inline Compare >= (LD>=)',
    descTh: 'ไฟผ่านเมื่อ S1 >= S2',
    descEn: 'Passes power when S1 >= S2',
    syntax: 'LD>= C000 #5',
  },

  // Coils
  {
    kind: 'coil_out',
    mnemonic: 'OUT',
    aliases: ['O', 'Y', 'OTE'],
    category: 'coil',
    arity: 1,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'คอยล์เอาต์พุต (OUT)',
    labelEn: 'Output Coil (OUT)',
    descTh: 'ส่งค่าตามแรงไฟของขั้นบันไดไปยังบิตปลายทาง',
    descEn: 'Drives destination bit according to rung power',
    syntax: 'OUT R500',
    shortcut: 'F7',
  },
  {
    kind: 'coil_oub',
    mnemonic: 'OUB',
    aliases: ['OB'],
    category: 'coil',
    arity: 1,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'คอยล์กลับค่า (OUB)',
    labelEn: 'Inverted Coil (OUB)',
    descTh: 'เขียนค่าตรงข้ามของไฟ (ON เมื่อไม่มีไฟ, OFF เมื่อมีไฟ)',
    descEn: 'Writes inverted rung state to destination bit',
    syntax: 'OUB R501',
  },
  {
    kind: 'coil_set',
    mnemonic: 'SET',
    aliases: ['S', 'OTL'],
    category: 'coil',
    arity: 1,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'ล็อกบิตเป็น ON (SET)',
    labelEn: 'Latch Set (SET)',
    descTh: 'สั่งบิตเป็น ON ค้างไว้เมื่อมีไฟ และค้างแม้ไฟหาย',
    descEn: 'Sets bit ON and holds it until reset',
    syntax: 'SET MR000',
  },
  {
    kind: 'coil_res',
    mnemonic: 'RES',
    aliases: ['R', 'RST', 'OTU', 'CLR'],
    category: 'coil',
    arity: 1,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'รีเซ็ตบิต/ตัวนับ (RES)',
    labelEn: 'Reset Coil/Counter (RES)',
    descTh: 'ล้างบิตเป็น OFF หรือรีเซ็ตค่าตัวนับ C / ไทม์เมอร์ T',
    descEn: 'Clears bit OFF or resets counter/timer',
    syntax: 'RES MR000',
  },
  {
    kind: 'coil_difu',
    mnemonic: 'DIFU',
    aliases: ['PLS', 'U', 'OSR'],
    category: 'coil',
    arity: 1,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'คอยล์พัลส์ขาขึ้น (DIFU)',
    labelEn: 'Differentiate Up (DIFU)',
    descTh: 'ส่งพัลส์ ON นาน 1 สแกนเมื่อไฟเปลี่ยนจาก OFF เป็น ON',
    descEn: 'Turns bit ON for 1 scan on OFF -> ON transition',
    syntax: 'DIFU MR010',
  },
  {
    kind: 'coil_difd',
    mnemonic: 'DIFD',
    aliases: ['PLF', 'D', 'OSF'],
    category: 'coil',
    arity: 1,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'คอยล์พัลส์ขาลง (DIFD)',
    labelEn: 'Differentiate Down (DIFD)',
    descTh: 'ส่งพัลส์ ON นาน 1 สแกนเมื่อไฟเปลี่ยนจาก ON เป็น OFF',
    descEn: 'Turns bit ON for 1 scan on ON -> OFF transition',
    syntax: 'DIFD MR011',
  },

  // Timers & Counters
  {
    kind: 'tmr',
    mnemonic: 'TMR',
    aliases: ['T', 'TIM', 'OUTT'],
    category: 'timer_counter',
    arity: 2,
    supportsOneShot: false,
    isOutput: true,
    unitMs: 100,
    labelTh: 'ไทม์เมอร์ 100 ms (TMR)',
    labelEn: 'Timer 100 ms (TMR)',
    descTh: 'นับถอยหลังจากค่าที่ตั้ง (หน่วย 0.1 วินาที) ถึง 0 แล้วบิต T จะ ON',
    descEn: 'Keyence countdown timer (0.1 s base); turns ON when current reaches 0',
    syntax: 'TMR T000 #50',
  },
  {
    kind: 'tmh',
    mnemonic: 'TMH',
    aliases: ['TH', 'TIMH', 'OUTH'],
    category: 'timer_counter',
    arity: 2,
    supportsOneShot: false,
    isOutput: true,
    unitMs: 10,
    labelTh: 'ไทม์เมอร์เร็ว 10 ms (TMH)',
    labelEn: 'High-Speed Timer 10 ms (TMH)',
    descTh: 'นับถอยหลังความละเอียด 10 ms ถึง 0 แล้วบิต T จะ ON',
    descEn: 'Keyence countdown timer (10 ms base)',
    syntax: 'TMH T001 #100',
  },
  {
    kind: 'tms',
    mnemonic: 'TMS',
    aliases: ['TS', 'TIMHH', 'OUTS', 'RTO'],
    category: 'timer_counter',
    arity: 2,
    supportsOneShot: false,
    isOutput: true,
    unitMs: 1,
    labelTh: 'ไทม์เมอร์ละเอียด 1 ms (TMS)',
    labelEn: 'Super High-Speed Timer 1 ms (TMS)',
    descTh: 'นับถอยหลังความละเอียด 1 ms ถึง 0 แล้วบิต T จะ ON',
    descEn: 'Keyence countdown timer (1 ms base)',
    syntax: 'TMS T002 #250',
  },
  {
    kind: 'cnt',
    mnemonic: 'C',
    aliases: ['CNT', 'OUTC', 'CTU'],
    category: 'timer_counter',
    arity: 2,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'เคาน์เตอร์นับขึ้น (C)',
    labelEn: 'Up Counter (C)',
    descTh: 'นับเพิ่มเมื่อมีพัลส์ขาขึ้น ถึงค่าตั้งแล้วบิต C จะ ON (ล้างด้วย RES)',
    descEn: 'Increments on rising edge; ON when current >= preset (reset via RES)',
    syntax: 'C C000 #5',
  },

  // Data, Math & Compare Boxes
  {
    kind: 'mov',
    mnemonic: 'MOV',
    aliases: [],
    category: 'math_data',
    arity: 2,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'ย้ายข้อมูล (MOV)',
    labelEn: 'Move Word (MOV)',
    descTh: 'คัดลอกค่า 16 บิตจาก S ไปยังปลายทาง D (รองรับ @ ขอบขาขึ้น)',
    descEn: 'Copies 16-bit value S into D (supports @ one-shot)',
    syntax: 'MOV #10 DM0000',
  },
  {
    kind: 'fmov',
    mnemonic: 'FMOV',
    aliases: [],
    category: 'math_data',
    arity: 3,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'เติมค่าบล็อก (FMOV)',
    labelEn: 'Fill Move Block (FMOV)',
    descTh: 'คัดลอกค่า S ไปยังรีจิสเตอร์ต่อเนื่อง n ตัวเริ่มจาก D',
    descEn: 'Fills n consecutive words starting at D with value S',
    syntax: 'FMOV #0 DM0000 #4',
  },
  {
    kind: 'add',
    mnemonic: 'ADD',
    aliases: [],
    category: 'math_data',
    arity: 3,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'บวกค่า (ADD)',
    labelEn: 'Add Words (ADD)',
    descTh: 'คำนวณ S1 + S2 แล้วเก็บผลลัพธ์ใน D',
    descEn: 'Computes S1 + S2 and stores result in D',
    syntax: 'ADD DM0000 #1 DM0002',
  },
  {
    kind: 'sub',
    mnemonic: 'SUB',
    aliases: [],
    category: 'math_data',
    arity: 3,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'ลบค่า (SUB)',
    labelEn: 'Subtract Words (SUB)',
    descTh: 'คำนวณ S1 - S2 แล้วเก็บผลลัพธ์ใน D',
    descEn: 'Computes S1 - S2 and stores result in D',
    syntax: 'SUB DM0000 #1 DM0002',
  },
  {
    kind: 'mul',
    mnemonic: 'MUL',
    aliases: [],
    category: 'math_data',
    arity: 3,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'คูณค่า (MUL)',
    labelEn: 'Multiply Words (MUL)',
    descTh: 'คำนวณ S1 * S2 แล้วเก็บผลลัพธ์ใน D',
    descEn: 'Computes S1 * S2 and stores result in D',
    syntax: 'MUL DM0000 #10 DM0002',
  },
  {
    kind: 'div',
    mnemonic: 'DIV',
    aliases: [],
    category: 'math_data',
    arity: 3,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'หารค่า (DIV)',
    labelEn: 'Divide Words (DIV)',
    descTh: 'หารจำนวนเต็ม S1 / S2 (ตั้ง CR2012 เมื่อหารด้วย 0)',
    descEn: 'Integer division S1 / S2 (sets CR2012 on divide-by-zero)',
    syntax: 'DIV DM0000 #2 DM0002',
  },
  {
    kind: 'inc',
    mnemonic: 'INC',
    aliases: ['++'],
    category: 'math_data',
    arity: 1,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'เพิ่มค่าทีละ 1 (INC)',
    labelEn: 'Increment Word (INC)',
    descTh: 'เพิ่มค่าใน D ขึ้น 1 (แนะนำใส่ @ ด้านหน้าเมื่อต้องการนับครั้งเดียวต่อการกด)',
    descEn: 'Increments word D by 1 (use @INC for single-edge count)',
    syntax: '@INC DM0000',
  },
  {
    kind: 'dec',
    mnemonic: 'DEC',
    aliases: ['--'],
    category: 'math_data',
    arity: 1,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'ลดค่าทีละ 1 (DEC)',
    labelEn: 'Decrement Word (DEC)',
    descTh: 'ลดค่าใน D ลง 1 (รองรับ @ ขอบขาขึ้น)',
    descEn: 'Decrements word D by 1 (use @DEC for single-edge)',
    syntax: '@DEC DM0000',
  },
  {
    kind: 'cmp',
    mnemonic: 'CMP',
    aliases: [],
    category: 'math_data',
    arity: 2,
    supportsOneShot: true,
    isOutput: true,
    labelTh: 'เปรียบเทียบค่าตั้งแฟลก (CMP)',
    labelEn: 'Compare to CR Flags (CMP)',
    descTh: 'เทียบ S1 กับ S2 และอัปเดต CR2009 (<), CR2010 (=), CR2011 (>)',
    descEn: 'Compares S1 vs S2 and updates CR2009 (<), CR2010 (=), CR2011 (>)',
    syntax: 'CMP DM0000 #10',
  },

  // Program Control
  {
    kind: 'mc',
    mnemonic: 'MC',
    aliases: ['IL'],
    category: 'control',
    arity: 0,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'เริ่มโซนควบคุมหลัก (MC)',
    labelEn: 'Master Control Start (MC)',
    descTh: 'กำหนดขอบเขตโซน MC: หากเงื่อนไขเป็น OFF โซนถัดไปจนถึง MCR จะถูกตัดไฟ',
    descEn: 'Master Control start: disables enclosed outputs until MCR when OFF',
    syntax: 'MC',
  },
  {
    kind: 'mcr',
    mnemonic: 'MCR',
    aliases: ['ILC'],
    category: 'control',
    arity: 0,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'สิ้นสุดโซน MC (MCR)',
    labelEn: 'Master Control Reset (MCR)',
    descTh: 'ปิดขอบเขต Master Control ที่เปิดด้วย MC',
    descEn: 'Ends a Master Control zone started by MC',
    syntax: 'MCR',
  },
  {
    kind: 'end',
    mnemonic: 'END',
    aliases: ['E', 'ENDH', 'H'],
    category: 'control',
    arity: 0,
    supportsOneShot: false,
    isOutput: true,
    labelTh: 'จบโปรแกรม (END / ENDH)',
    labelEn: 'End of Program (END)',
    descTh: 'สิ้นสุดรอบสแกนของโปรแกรมแลดเดอร์ (และแสดงระดับ I/O)',
    descEn: 'Marks end of ladder program scan cycle',
    syntax: 'END',
  },
];

export const INSTRUCTION_MAP: Record<Exclude<CellKind, 'empty'>, InstructionSpec> =
  INSTRUCTIONS_CATALOG.reduce(
    (acc, spec) => {
      acc[spec.kind] = spec;
      return acc;
    },
    {} as Record<Exclude<CellKind, 'empty'>, InstructionSpec>,
  );

export function getInstructionSpec(kind: CellKind): InstructionSpec | undefined {
  if (kind === 'empty') return undefined;
  return INSTRUCTION_MAP[kind];
}

export function isOutputCellKind(kind: CellKind): boolean {
  if (kind === 'empty') return false;
  return INSTRUCTION_MAP[kind]?.isOutput ?? false;
}
