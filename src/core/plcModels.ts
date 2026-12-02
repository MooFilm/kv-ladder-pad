import type { PlcModelId, PlcModelProfile } from './types.ts';

export const PLC_MODELS: Record<PlcModelId, PlcModelProfile> = {
  'KV-8000': {
    id: 'KV-8000',
    seriesName: 'KV-8000 Ultra High-Speed',
    taglineTh: 'ซีพียูรุ่นเรือธงความเร็วสูงมาก (ค่าเริ่มต้นของ KV STUDIO)',
    taglineEn: 'Flagship ultra-high-speed CPU unit (KV STUDIO default)',
    defaultInputs: ['R000', 'R001', 'R002', 'R003', 'R004', 'R005', 'R006', 'R007'],
    defaultOutputs: ['R500', 'R501', 'R502', 'R503', 'R504', 'R505', 'R506', 'R507'],
    maxR: 99915,
    maxMR: 99915,
    maxLR: 99915,
    maxCR: 7915,
    maxT: 3999,
    maxC: 3999,
    maxDM: 65534,
    maxEM: 65534,
    maxCM: 15999,
    baseScanMs: 0.4,
  },
  'KV-7500': {
    id: 'KV-7500',
    seriesName: 'KV-7500 High-Speed EtherNet/IP',
    taglineTh: 'ซีพียูมาตรฐานอุตสาหกรรม EtherNet/IP พร้อมพอร์ตคู่',
    taglineEn: 'Industrial EtherNet/IP CPU with dual-port networking',
    defaultInputs: ['R000', 'R001', 'R002', 'R003', 'R004', 'R005', 'R006', 'R007'],
    defaultOutputs: ['R500', 'R501', 'R502', 'R503', 'R504', 'R505', 'R506', 'R507'],
    maxR: 59915,
    maxMR: 59915,
    maxLR: 59915,
    maxCR: 7915,
    maxT: 3999,
    maxC: 3999,
    maxDM: 65534,
    maxEM: 32767,
    maxCM: 15999,
    baseScanMs: 0.6,
  },
  'KV-5500': {
    id: 'KV-5500',
    seriesName: 'KV-5500 Classic EtherNet',
    taglineTh: 'รุ่นยอดนิยมในโรงงาน รองรับอินพุต/เอาต์พุตและแลดเดอร์มาตรฐาน KV',
    taglineEn: 'Widely deployed factory CPU with classic KV instruction set',
    defaultInputs: ['R000', 'R001', 'R002', 'R003', 'R004', 'R005', 'R006', 'R007'],
    defaultOutputs: ['R500', 'R501', 'R502', 'R503', 'R504', 'R505', 'R506', 'R507'],
    maxR: 59915,
    maxMR: 59915,
    maxLR: 59915,
    maxCR: 7915,
    maxT: 3999,
    maxC: 3999,
    maxDM: 65534,
    maxEM: 32767,
    maxCM: 15999,
    baseScanMs: 0.8,
  },
  'KV-N60': {
    id: 'KV-N60',
    seriesName: 'KV-Nano 60-Point Compact',
    taglineTh: 'รุ่นกะทัดรัด All-in-One 60 จุด เหมาะสำหรับฝึกหัดและเครื่องจักรขนาดเล็ก',
    taglineEn: 'Compact 60-point All-in-One PLC ideal for training and small machines',
    defaultInputs: ['R000', 'R001', 'R002', 'R003', 'R004', 'R005', 'R006', 'R007'],
    defaultOutputs: ['R500', 'R501', 'R502', 'R503', 'R504', 'R505', 'R506', 'R507'],
    maxR: 39915,
    maxMR: 19915,
    maxLR: 9915,
    maxCR: 7915,
    maxT: 511,
    maxC: 511,
    maxDM: 32767,
    maxEM: 0,
    maxCM: 15999,
    baseScanMs: 1.1,
  },
  'KV-X550': {
    id: 'KV-X550',
    seriesName: 'KV-X Series Next-Gen',
    taglineTh: 'ซีรีส์ใหม่ KV-X ความแม่นยำสูง รองรับโครงสร้างระบบยุคใหม่',
    taglineEn: 'Next-generation KV-X platform with enhanced internal monitoring',
    defaultInputs: ['R000', 'R001', 'R002', 'R003', 'R004', 'R005', 'R006', 'R007'],
    defaultOutputs: ['R500', 'R501', 'R502', 'R503', 'R504', 'R505', 'R506', 'R507'],
    maxR: 99915,
    maxMR: 99915,
    maxLR: 99915,
    maxCR: 7915,
    maxT: 3999,
    maxC: 3999,
    maxDM: 65534,
    maxEM: 65534,
    maxCM: 15999,
    baseScanMs: 0.3,
  },
};

export const PLC_MODEL_LIST: PlcModelProfile[] = Object.values(PLC_MODELS);

export interface SpecialDeviceInfo {
  address: string;
  labelTh: string;
  labelEn: string;
}

export const SPECIAL_RELAYS: SpecialDeviceInfo[] = [
  { address: 'CR2002', labelTh: 'Always ON (ติดตลอดเวลา)', labelEn: 'Always ON relay' },
  { address: 'CR2003', labelTh: 'Always OFF (ดับตลอดเวลา)', labelEn: 'Always OFF relay' },
  { address: 'CR2004', labelTh: 'นาฬิกา 10 ms (กะพริบ 50 Hz)', labelEn: '10 ms clock pulse' },
  { address: 'CR2005', labelTh: 'นาฬิกา 100 ms (กะพริบ 5 Hz)', labelEn: '100 ms clock pulse' },
  { address: 'CR2006', labelTh: 'นาฬิกา 1 วินาที (กะพริบ 0.5 Hz)', labelEn: '1 s clock pulse' },
  { address: 'CR2007', labelTh: '1st Scan OFF (ดับเฉพาะสแกนแรก)', labelEn: '1st scan OFF flag' },
  { address: 'CR2008', labelTh: '1st Scan ON (ติดเฉพาะสแกนแรก)', labelEn: '1st scan ON flag' },
  { address: 'CR2009', labelTh: 'ผลเปรียบเทียบ < / ค่าติดลบ', labelEn: 'Compare < / Negative flag' },
  { address: 'CR2010', labelTh: 'ผลเปรียบเทียบ = / ค่าเป็นศูนย์', labelEn: 'Compare = / Zero flag' },
  { address: 'CR2011', labelTh: 'ผลเปรียบเทียบ > / ค่าบวก', labelEn: 'Compare > / Positive flag' },
  { address: 'CR2012', labelTh: 'แจ้งเตือนคำนวณผิดพลาด (Error)', labelEn: 'Arithmetic error flag' },
];

export const SPECIAL_CM_REGISTERS: SpecialDeviceInfo[] = [
  { address: 'CM700', labelTh: 'ปี ค.ศ. 2 หลัก (RTC Year)', labelEn: 'RTC Year (00–99)' },
  { address: 'CM701', labelTh: 'เดือน (RTC Month 1–12)', labelEn: 'RTC Month (1–12)' },
  { address: 'CM702', labelTh: 'วันที่ (RTC Day 1–31)', labelEn: 'RTC Day (1–31)' },
  { address: 'CM703', labelTh: 'ชั่วโมง (RTC Hour 0–23)', labelEn: 'RTC Hour (0–23)' },
  { address: 'CM704', labelTh: 'นาที (RTC Minute 0–59)', labelEn: 'RTC Minute (0–59)' },
  { address: 'CM705', labelTh: 'วินาที (RTC Second 0–59)', labelEn: 'RTC Second (0–59)' },
  { address: 'CM706', labelTh: 'วันในสัปดาห์ (0=อา..6=ส)', labelEn: 'RTC Weekday (0=Sun..6=Sat)' },
  { address: 'CM1500', labelTh: 'เวลาสแกนปัจจุบัน (หน่วย 0.1 ms)', labelEn: 'Current scan time (0.1 ms)' },
  { address: 'CM1501', labelTh: 'เวลาสแกนต่ำสุด (หน่วย 0.1 ms)', labelEn: 'Minimum scan time (0.1 ms)' },
  { address: 'CM1502', labelTh: 'เวลาสแกนสูงสุด (หน่วย 0.1 ms)', labelEn: 'Maximum scan time (0.1 ms)' },
];

export function getPlcModelProfile(model: PlcModelId): PlcModelProfile {
  return PLC_MODELS[model] ?? PLC_MODELS['KV-8000'];
}
