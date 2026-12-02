import React from 'react';
import { Keyboard, Smartphone, Tablet, X } from 'lucide-react';
import { usePlcStore } from '../store/usePlcStore.ts';

export const HelpModal: React.FC = () => {
  const { helpModalOpen, setHelpModalOpen, language } = usePlcStore();

  if (!helpModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]">
        <div className="flex items-center justify-between px-4 py-3 bg-[#00449E] text-white">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Tablet className="w-4 h-4" />
            <span>
              {language === 'th'
                ? 'คู่มือการใช้งาน KV Ladder Pad (iPad & Keyence Rules)'
                : 'KV Ladder Pad Guide — iPad PWA & Keyence KV Semantics'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setHelpModalOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto ladder-scroll p-4 space-y-4 text-xs text-slate-700 leading-relaxed">
          {/* Section 1: iPad Install */}
          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-1.5">
            <div className="font-bold text-[#00449E] flex items-center gap-1.5 text-sm">
              <Smartphone className="w-4 h-4" />
              <span>
                {language === 'th'
                  ? 'วิธีติดตั้งเป็นแอพเต็มจอบน iPad (Safari PWA)'
                  : 'Install Full-Screen on iPad (Safari Add to Home Screen)'}
              </span>
            </div>
            <p>
              {language === 'th'
                ? '1. เปิดลิงก์เว็บนี้ด้วย Safari บน iPad -> 2. แตะปุ่ม Share (ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้น) -> 3. เลือก "Add to Home Screen" (เพิ่มไปยังหน้าจอโฮม) -> เปิดใช้งานแบบเต็มจอโดยไม่มีแถบ URL และใช้งาน Offline ได้'
                : '1. Open this app in iPad Safari -> 2. Tap the Share button -> 3. Tap "Add to Home Screen" -> Launch full-screen like a native iPad app.'}
            </p>
          </div>

          {/* Section 2: Keyence authentic behaviors */}
          <div className="space-y-2">
            <h3 className="font-bold text-slate-900 text-sm">
              {language === 'th'
                ? 'หลักการสำคัญสไตล์ KEYENCE KV STUDIO'
                : 'Keyence KV-Series Rules Built Into This Simulator'}
            </h3>
            <ul className="list-disc list-inside space-y-1">
              <li>
                <strong className="font-plc text-[#00449E]">Channel+Bit Addressing (R / MR / LR / CR):</strong>{' '}
                {language === 'th'
                  ? '1 แชนเนลมี 16 บิต (.00 ถึง .15) เช่น R000–R015, R500–R515 ดังนั้น R016 ถือว่าไม่ถูกต้อง (ต้องข้ามไป R100)'
                  : '16 bits per channel (00–15). Addresses like R016 are rejected cleanly (next channel is R100).'}
              </li>
              <li>
                <strong className="font-plc text-[#00449E]">Countdown Timers (TMR / TMH / TMS):</strong>{' '}
                {language === 'th'
                  ? 'ไทม์เมอร์ Keyence นับถอยหลังจากค่า Preset ลงมาที่ 0 (TMR=100ms, TMH=10ms, TMS=1ms) เมื่อค่าเป็น 0 หน้าสัมผัส T จะติด ON'
                  : 'Keyence timers count DOWN from preset to 0 (TMR=100ms, TMH=10ms, TMS=1ms); bit turns ON upon reaching 0.'}
              </li>
              <li>
                <strong className="font-plc text-[#00449E]">Cross-Vendor Direct Input Aliases:</strong>{' '}
                {language === 'th'
                  ? 'รองรับทั้งคีย์สไตล์ Keyence (LD/LDB/OUT), Mitsubishi (X/Y/LDI/ANI/PLS) และ Omron/AB (A/B/XIC/XIO/OTE/TIM)'
                  : 'Accepts Keyence (LD/LDB/OUT), Mitsubishi (LDI/ANI/PLS), and Omron/AB (A/B/XIC/XIO/OTE/TIM) syntax in Direct Input.'}
              </li>
              <li>
                <strong className="font-plc text-[#00449E]">@ Rising-Edge Prefix:</strong>{' '}
                {language === 'th'
                  ? 'เติม @ หน้า MOV, ADD, SUB, MUL, DIV, INC, DEC, CMP เพื่อทำงาน 1 สแกนเฉพาะตอนสัญญาณเข้าเปลี่ยน OFF -> ON'
                  : 'Prefix @ on MOV/ADD/SUB/MUL/DIV/INC/DEC/CMP for single-scan rising-edge execution.'}
              </li>
            </ul>
          </div>

          {/* Section 3: Keyboard Shortcuts */}
          <div className="space-y-2">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Keyboard className="w-4 h-4 text-[#00449E]" />
              <span>
                {language === 'th'
                  ? 'คีย์ลัดสำหรับ iPad Smart Keyboard / คอมพิวเตอร์'
                  : 'Hardware Keyboard Shortcuts (iPad Keyboard / Desktop)'}
              </span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-plc text-[11px]">
              {[
                ['F5', 'Insert LD Contact'],
                ['F6', 'Insert LDB (NC)'],
                ['F7', 'Insert OUT Coil'],
                ['F8', 'Insert HLINE Wire'],
                ['Space / Enter', 'Open Operand Keypad'],
                ['Delete', 'Clear Selected Cell'],
                ['Ctrl/Cmd + Z', 'Undo'],
                ['Ctrl/Cmd + Y', 'Redo'],
                ['Arrow Keys', 'Move Cell Selection'],
              ].map(([key, desc]) => (
                <div key={key} className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="font-bold text-[#00449E]">{key}</div>
                  <div className="text-slate-600">{desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
