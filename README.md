# KV Ladder Pad

> **Clean-Room PLC Ladder Logic Trainer & Simulator for iPad and Desktop**  
> Inspired by KEYENCE KV STUDIO Ver.12G workflows — built 100% from original web code (React + TypeScript + Tailwind CSS v4 + Zustand + Vite), ready to deploy to **GitHub Pages** and install as a full-screen **iPad Safari PWA**.

---

## ความสามารถหลัก / Key Features

- **Authentic Keyence KV-Series Semantics (พฤติกรรมแบบ KV STUDIO จริง)**
  - รองรับ PLC รุ่น `KV-8000`, `KV-7500`, `KV-5500`, `KV-N60` และ `KV-X550` พร้อมตรวจสอบขอบเขตหน่วยความจำตามรุ่น
  - ตรวจสอบการอ้างอิงแชนเนล+บิต (`R`, `MR`, `LR`, `CR`) ตามกติกาบิต `00–15` ของ KEYENCE (`R016` จะถูกปฏิเสธทันที ต้องใช้ `R100`) และรองรับ Word-Bit (`DM0000.0`–`DM0000.15`)
  - **Countdown Timers (`TMR` 100 ms, `TMH` 10 ms, `TMS` 1 ms):** นับถอยหลังจากค่า Preset ลงถึง `0` แล้วบิตหน้าสัมผัส `T` จึงเปลี่ยนเป็น ON (และรีเซ็ตกลับเป็น Preset เมื่อตัดไฟ)
  - **Counters (`C` + `RES`):** เคาน์เตอร์นับขึ้นที่ขอบขาขึ้นพร้อม `RES` รีเซ็ต
  - **Edges & Math Boxes:** หน้าสัมผัส `LDP`/`LDF`, พัลส์ `MEP`/`MEF`/`DIFU`/`DIFD`, เปรียบเทียบบนสาย (`LD=`, `LD<>`, `LD<`, `LD<=`, `LD>`, `LD>=`), คำสั่งข้อมูล/คณิตศาสตร์ (`MOV`, `FMOV`, `ADD`, `SUB`, `MUL`, `DIV`, `INC`, `DEC`, `CMP`) พร้อมรองรับพรีฟิกซ์ `@` ขอบขาขึ้น (`@INC`, `@MOV`) และโครงสร้าง `MC`/`MCR`, `END`/`ENDH`
  - **System Relays & Registers:** `CR2002` (Always ON), `CR2003` (Always OFF), `CR2004`–`CR2006` (10ms/100ms/1s Clocks), `CR2007`/`CR2008` (1st Scan Flags), `CR2009`–`CR2012` (Compare / Arithmetic Error Flags), `CM700`–`CM706` (RTC), `CM1500`–`CM1502` (Scan Time `0.1ms`)
  - **Convert & Double-Coil Check:** แปลงและตรวจวงจรก่อน Simulate พร้อมตรวจสอบ Double-Coil ซ้ำซ้อน (อนุญาต `SET`/`RES` คู่กันอย่างถูกต้อง)
  - **2-Way Mnemonic (`ListEdit`) & Cross-Vendor Aliases:** พิมพ์สลับไปมาระหว่าง Ladder กับ Mnemonic และพิมพ์ Direct Input ด้วยคำสั่ง Keyence (`LD`/`LDB`/`OUT`), Mitsubishi (`LDI`/`ANI`/`PLS`) หรือ Omron/AB (`A`/`B`/`XIC`/`XIO`/`OTE`) ได้ทันที
  - **Complete Diagnostics & Monitors:** Virtual I/O Training Rig (`PB` ชั่วขณะ / `SW` ค้างสถานะ), Registration Watch (รองรับ `Force ON` / `Force OFF`), Batch Monitor, Real-Time Timing Chart (`RTCM`), Device Comments, และ Device Usage List
- **iPad-First UX & Bilingual UI (`TH / EN`)**
  - คีย์แพด Keyence สำหรับหน้าจอสัมผัส (`OperandEditorModal`) และแถบ `QuickSymbolPad` ปุ่มใหญ่ ≥ 44px ไม่ต้องพึ่งคีย์บอร์ดเล็กบน iPad
  - รองรับคีย์บอร์ดเสริม iPad Smart Keyboard / Desktop (`F5`–`F8`, `Space`/`Enter`, `Delete`, `Ctrl/Cmd+Z`, ลูกศร)
  - มี **5 บทเรียนพร้อมจำลองทันที**:
    1. Self-Holding Start / Stop (`R000`, `R001`, `R500`)
    2. Star-Delta Motor Starter (`TMR T000 #50`)
    3. 3-Color Traffic Light + `CR2006` Walk Blink
    4. Conveyor Part Counter (`C000`, `@INC`, `LD>=`, `MOV`)
    5. 1-Button Flip-Flop (`DIFU MR000`) + `CR2005`/`CR2006` Clock

---

## วิธีติดตั้งใช้งานบน iPad (Add to Home Screen PWA)

1. เปิด URL ของ GitHub Pages บน **Safari** บน iPad
2. แตะไอคอน **Share** (รูปสี่เหลี่ยมมีลูกศรชี้ขึ้น)
3. เลือก **"Add to Home Screen" (เพิ่มไปยังหน้าจอโฮม)**
4. เปิดจากไอคอน **KV Ladder** บนหน้าจอ iPad เพื่อใช้งานแบบเต็มจอ

---

## การรันพัฒนาบนเครื่อง (Local Development)

```bash
npm install
npm run dev        # เปิดเซิร์ฟเวอร์พัฒนาที่ http://localhost:5173
npm run typecheck  # ตรวจสอบ TypeScript
npm test           # รันชุดทดสอบ Vitest
npm run build      # สร้างไฟล์ Production ใน dist/
```

---

## วิธี Push ขึ้น GitHub และเปิด GitHub Pages อัตโนมัติ

โปรเจกต์นี้ตั้งค่า `base: './'` ใน `vite.config.ts` และเตรียมเวิร์กโฟลว์ [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) ไว้พร้อมแล้ว:

```bash
git init
git add .
git commit -m "feat: initial KV Ladder Pad web app"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

หลังจาก Push แล้ว ให้ไปที่ Repository บน GitHub -> **Settings** -> **Pages** -> **Build and deployment** -> เลือก Source เป็น **GitHub Actions** แล้วรอเวิร์กโฟลว์ `Deploy KV Ladder Pad to GitHub Pages` ทำงานเสร็จ จะได้ลิงก์พร้อมให้คนใช้ iPad เปิดเล่นได้ทันที!

---

## Clean-Room & Legal Notice

This application is an original, clean-room educational implementation created from scratch. It contains **no** proprietary binaries, DLLs, icons, localization tables, or copyrighted assets from KEYENCE Corporation. KEYENCE and KV STUDIO are trademarks of their respective owners and are referenced purely for educational/compatibility context.
