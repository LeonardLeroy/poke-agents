import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FrameClock } from '../src/core/frame.ts';

test('frames are paced, and a pause resumes with one frame step', () => {
  const clock = new FrameClock(30);
  assert.equal(clock.tick(1000), 1 / 30);
  assert.equal(clock.tick(1010), undefined);
  assert.equal(clock.tick(1040), 0.04);
  // a long gap is clamped, a reset forgets it altogether
  assert.equal(clock.tick(60_000), 0.1);
  clock.reset();
  assert.equal(clock.tick(120_000), 1 / 30);
});

test('the rate changes live, without a jump', () => {
  const clock = new FrameClock(30);
  clock.tick(1000);
  clock.rate(60);
  assert.equal(clock.tick(1017), 0.017);
  assert.equal(clock.tick(1025), undefined);
  clock.rate(30);
  assert.equal(clock.tick(1040), undefined);
  assert.equal(clock.tick(1050), 0.033);
});
