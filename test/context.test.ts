import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONTEXT_WINDOW, contextAura, contextLoad, contextScale } from '../src/core/context.ts';

test('context load is clamped to an empty or full window', () => {
  assert.equal(contextLoad(0), 0);
  assert.equal(contextLoad(CONTEXT_WINDOW / 2), 0.5);
  assert.equal(contextLoad(CONTEXT_WINDOW), 1);
  assert.equal(contextLoad(CONTEXT_WINDOW * 2), 1);
  assert.equal(contextLoad(-1), 0);
});

test('the sprite grows in integer steps as the window fills', () => {
  assert.equal(contextScale(0), 1);
  assert.equal(contextScale(0.32), 1);
  assert.equal(contextScale(1 / 3), 2);
  assert.equal(contextScale(0.65), 2);
  assert.equal(contextScale(2 / 3), 3);
  assert.equal(contextScale(1), 3);
  assert.equal(contextScale(4), 3);
});

test('the red cloud fades in with the growth and peaks in a full window', () => {
  assert.equal(contextAura(0), 0);
  assert.equal(contextAura(1 / 3), 0);
  assert.equal(contextAura(0.5), 0.25);
  assert.equal(contextAura(2 / 3), 0.5);
  assert.equal(contextAura(1), 1);
  assert.equal(contextAura(4), 1);
});
