import { describe, expect, it } from 'vitest';
import { compileProgram } from '../compiler.ts';
import {
  createPracticeBlankProgram,
  GUIDED_TUTORIALS,
} from '../../data/tutorials.ts';

describe('Interactive Guided Practice Tutorials', () => {
  it('completes all 5 guided tutorials step-by-step and compiles cleanly', () => {
    expect(GUIDED_TUTORIALS).toHaveLength(5);

    for (const tutorial of GUIDED_TUTORIALS) {
      let prog = createPracticeBlankProgram(tutorial.lessonId, 'KV-8000');

      // Before doing any steps, step 0 should not yet verify
      expect(
        tutorial.steps[0].verify(prog),
        `${tutorial.lessonId} initial step 0`,
      ).toBe(false);

      for (const step of tutorial.steps) {
        prog = step.applyHint(prog);
        expect(
          step.verify(prog),
          `${tutorial.lessonId} step ${step.id}`,
        ).toBe(true);
      }

      // All steps must still verify at completion and produce 0 compile errors!
      for (const step of tutorial.steps) {
        expect(step.verify(prog)).toBe(true);
      }
      const res = compileProgram(prog);
      expect(res.errorCount, `${tutorial.lessonId} compile errors`).toBe(0);
    }
  });
});
