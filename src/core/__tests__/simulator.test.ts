import { describe, expect, it } from 'vitest';
import { mnemonicToLadder } from '../mnemonic.ts';
import { PlcSimulator } from '../simulator.ts';
import type { LadderProgram } from '../types.ts';
import { cloneProgram, SAMPLE_LESSONS } from '../../data/samples.ts';

function progFromSample(id: string): LadderProgram {
  return cloneProgram(SAMPLE_LESSONS.find((s) => s.id === id)!.program);
}

describe('PlcSimulator Keyence Scan Engine', () => {
  it('simulates Self-Holding Start/Stop latch (Lesson 1)', () => {
    const sim = new PlcSimulator();
    const prog = progFromSample('self-hold');
    sim.setRunState('RUN');

    // Initial scan: R500 OFF
    let snap = sim.stepScan(prog, 50);
    expect(snap.bits['R500']).toBe(false);

    // Momentary press R000 (Start) -> R500 latches ON
    sim.setInputBit('R000', true);
    snap = sim.stepScan(prog, 50);
    expect(snap.bits['R500']).toBe(true);

    // Release R000 -> R500 remains latched ON via parallel branch
    sim.setInputBit('R000', false);
    snap = sim.stepScan(prog, 50);
    expect(snap.bits['R500']).toBe(true);

    // Press R001 (Stop) -> LDB R001 breaks latch
    sim.setInputBit('R001', true);
    snap = sim.stepScan(prog, 50);
    expect(snap.bits['R500']).toBe(false);
  });

  it('simulates Star-Delta countdown timer TMR 100ms base (Lesson 2)', () => {
    const sim = new PlcSimulator();
    const prog = progFromSample('star-delta');
    sim.setRunState('RUN');

    // Press & release Start R000
    sim.setInputBit('R000', true);
    sim.stepScan(prog, 0);
    sim.setInputBit('R000', false);

    // At 0s: KM(R500)=ON, KY Star(R501)=ON, KD Delta(R502)=OFF, T000 counts down from 50
    let snap = sim.getSnapshot();
    expect(snap.bits['R500']).toBe(true);
    expect(snap.bits['R501']).toBe(true);
    expect(snap.bits['R502']).toBe(false);
    expect(snap.timers['T000'].current).toBe(50);

    // Advance 2.5 seconds (25 x 100ms) -> current === 25, still Star
    for (let i = 0; i < 25; i += 1) {
      snap = sim.stepScan(prog, 100);
    }
    expect(snap.timers['T000'].current).toBe(25);
    expect(snap.bits['R501']).toBe(true);
    expect(snap.bits['R502']).toBe(false);

    // Advance remaining 2.5 seconds -> T000 hits 0, switches cleanly Star OFF -> Delta ON
    for (let i = 0; i < 25; i += 1) {
      snap = sim.stepScan(prog, 100);
    }
    expect(snap.timers['T000'].current).toBe(0);
    expect(snap.bits['T000']).toBe(true);
    expect(snap.bits['R501']).toBe(false);
    expect(snap.bits['R502']).toBe(true);

    // Press Stop -> countdown resets back to preset 50 and bit turns OFF
    sim.setInputBit('R001', true);
    snap = sim.stepScan(prog, 100);
    expect(snap.bits['R500']).toBe(false);
    expect(snap.bits['R502']).toBe(false);
    expect(snap.timers['T000'].current).toBe(50);
    expect(snap.bits['T000']).toBe(false);
  });

  it('cycles Traffic Light sequence + CR2006 blink (Lesson 3)', () => {
    const sim = new PlcSimulator();
    const prog = progFromSample('traffic-light');
    sim.setRunState('RUN');
    sim.setInputBit('R000', true);

    // Initially Green ON
    let snap = sim.stepScan(prog, 100);
    expect(snap.bits['R500']).toBe(true);
    expect(snap.bits['R501']).toBe(false);
    expect(sim.getBit('R502')).toBe(false);

    // Advance past 4.0s -> Yellow R501 ON
    for (let i = 0; i < 40; i += 1) {
      snap = sim.stepScan(prog, 100);
    }
    expect(snap.bits['R500']).toBe(false);
    expect(snap.bits['R501']).toBe(true);

    // Advance past 2.0s -> Red R502 ON
    for (let i = 0; i < 20; i += 1) {
      snap = sim.stepScan(prog, 100);
    }
    expect(snap.bits['R502']).toBe(true);
    // Check walk lamp R503 blinks with CR2006 across 500ms half-cycles
    const seenStates = new Set<boolean>();
    for (let i = 0; i < 12; i += 1) {
      snap = sim.stepScan(prog, 100);
      seenStates.add(Boolean(snap.bits['R503']));
    }
    expect(seenStates.has(true)).toBe(true);
    expect(seenStates.has(false)).toBe(true);
  });

  it('runs Conveyor Counter, @INC, LD>= and MOV / RES (Lesson 4)', () => {
    const sim = new PlcSimulator();
    const prog = progFromSample('conveyor-counter');
    sim.setRunState('RUN');
    sim.setInputBit('R000', true);

    let snap = sim.stepScan(prog, 50);
    expect(snap.bits['R500']).toBe(true);

    // Pulse Part Sensor R001 5 times (each pulse rising & falling)
    for (let p = 1; p <= 5; p += 1) {
      sim.setInputBit('R001', true);
      snap = sim.stepScan(prog, 50);
      sim.setInputBit('R001', false);
      snap = sim.stepScan(prog, 50);
    }

    expect(snap.counters['C000'].current).toBe(5);
    expect(snap.bits['C000']).toBe(true);
    expect(snap.words['DM0000']).toBe(5);
    expect(snap.bits['R500']).toBe(false); // Conveyor stopped at batch full
    expect(snap.bits['R501']).toBe(true); // LD>= C000 #5
    expect(snap.words['DM0010']).toBe(100); // @MOV #100 DM0010

    // Reset batch R002
    sim.setInputBit('R002', true);
    snap = sim.stepScan(prog, 50);
    expect(snap.counters['C000'].current).toBe(0);
    expect(snap.words['DM0010']).toBe(0);
    expect(snap.words['DM0000']).toBe(5); // Total parts retained!
  });

  it('toggles 1-Button Flip-Flop via DIFU and drives CR2005/CR2006 (Lesson 5)', () => {
    const sim = new PlcSimulator();
    const prog = progFromSample('flip-flop-clock');
    sim.setRunState('RUN');

    sim.stepScan(prog, 50);
    expect(sim.getSnapshot().bits['R500']).toBe(false);

    // Press 1 -> toggles ON even while held down
    sim.setInputBit('R000', true);
    sim.stepScan(prog, 50);
    sim.stepScan(prog, 50);
    expect(sim.getSnapshot().bits['R500']).toBe(true);

    // Release
    sim.setInputBit('R000', false);
    sim.stepScan(prog, 50);
    expect(sim.getSnapshot().bits['R500']).toBe(true);

    // Press 2 -> toggles OFF
    sim.setInputBit('R000', true);
    sim.stepScan(prog, 50);
    expect(sim.getSnapshot().bits['R500']).toBe(false);
  });

  it('executes Special Relays CR2002..CR2012, Math, CMP, MC/MCR, END and Forced Bits', () => {
    const parsed = mnemonicToLadder(`
LD CR2008
OUT MR000
LD CR2002
ADD #15 #25 DM0000
DIV #10 #0 DM0002
CMP DM0000 #30
LD CR2011
OUT R500
LD R000
MC
LD CR2002
OUT R501
MCR
END
LD CR2002
OUT R502
`);
    expect(parsed.ok).toBe(true);
    const prog: LadderProgram = {
      name: 'SpecialTest',
      plcModel: 'KV-8000',
      comments: {},
      ioConfig: [],
      rungs: parsed.rungs,
    };

    const sim = new PlcSimulator();
    sim.setRunState('RUN');

    // Scan 1: CR2008 (1st scan ON) triggers MR000, DIV #0 sets CR2012, CMP 40 > 30 sets CR2011 -> R500 ON
    // MC zone R000=OFF blocks R501; END stops before R502
    let snap = sim.stepScan(prog, 50);
    expect(snap.bits['MR000']).toBe(true);
    expect(snap.bits['CR2007']).toBe(false);
    expect(snap.bits['CR2008']).toBe(true);
    expect(snap.words['DM0000']).toBe(40);
    expect(snap.bits['CR2012']).toBe(true);
    expect(snap.bits['CR2011']).toBe(true);
    expect(snap.bits['R500']).toBe(true);
    expect(snap.bits['R501']).toBe(false);
    expect(sim.getBit('R502')).toBe(false);

    // Scan 2: CR2008 turns OFF, CR2007 turns ON; enabling R000 opens MC zone -> R501 ON
    sim.setInputBit('R000', true);
    snap = sim.stepScan(prog, 50);
    expect(snap.bits['MR000']).toBe(false);
    expect(snap.bits['CR2007']).toBe(true);
    expect(snap.bits['R501']).toBe(true);

    // Forced bit overrides R501 OFF despite active MC zone
    sim.forceBit('R501', false);
    snap = sim.stepScan(prog, 50);
    expect(snap.bits['R501']).toBe(false);
  });
});
