import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frameAt, parseAnimData, sheetNames } from '../src/core/animdata.ts';

const XML = `<?xml version="1.0" ?>
<AnimData>
  <ShadowSize>2</ShadowSize>
  <Anims>
    <Anim><Name>Walk</Name><Index>0</Index><FrameWidth>32</FrameWidth><FrameHeight>40</FrameHeight>
      <Durations><Duration>8</Duration><Duration>10</Duration></Durations></Anim>
    <Anim><Name>Dance</Name><CopyOf>Shake</CopyOf></Anim>
    <Anim><Name>Shake</Name><Index>4</Index><FrameWidth>24</FrameWidth><FrameHeight>32</FrameHeight><HitFrame>0</HitFrame>
      <Durations><Duration>6</Duration></Durations></Anim>
    <Anim><Name>Strike</Name><Index>2</Index><CopyOf>Attack</CopyOf></Anim>
    <Anim><Name>Loop</Name><CopyOf>Loop</CopyOf></Anim>
  </Anims>
</AnimData>`;

test('anim data resolves copies, skips broken entries and lists needed sheets', () => {
  const info = parseAnimData(XML);
  assert.equal(info.shadow, 2);
  assert.deepEqual(info.anims.Walk, { name: 'Walk', source: 'Walk', frameWidth: 32, frameHeight: 40, durations: [8, 10], hitFrame: undefined });
  assert.equal(info.anims.Dance?.source, 'Shake');
  assert.equal(info.anims.Dance?.hitFrame, 0);
  assert.equal(info.anims.Strike, undefined, 'copy of a missing animation');
  assert.equal(info.anims.Loop, undefined, 'self copy');
  assert.deepEqual(sheetNames(info), ['Walk', 'Shake']);
});

test('frame timing loops or holds the last frame', () => {
  const d = [6, 12];
  assert.equal(frameAt(d, 0, true), 0);
  assert.equal(frameAt(d, 120, true), 1);
  assert.equal(frameAt(d, 300, true), 0);
  assert.equal(frameAt(d, 5000, false), 1);
});
