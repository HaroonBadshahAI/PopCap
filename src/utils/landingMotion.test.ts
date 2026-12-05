import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTiltAngles,
  getDemoPhraseAtTime,
  HERO_DEMO_DURATION_SEC,
  HERO_DEMO_PHRASES,
  sampleSpringCurve,
} from './landingMotion';

test('getDemoPhraseAtTime loops seamlessly and highlights expected words', () => {
  const first = getDemoPhraseAtTime(0.4);
  assert.equal(first.phrase.id, 'demo-1');
  assert.equal(first.activeWordIndex, 0);

  const mid = getDemoPhraseAtTime(4.6);
  assert.equal(mid.phrase.id, 'demo-2');
  assert.equal(mid.phrase.words[mid.activeWordIndex].text, 'snaps');

  const wrapped = getDemoPhraseAtTime(HERO_DEMO_DURATION_SEC + 0.4);
  assert.equal(wrapped.phrase.id, HERO_DEMO_PHRASES[0].id);
  assert.equal(wrapped.activeWordIndex, 0);
});

test('sampleSpringCurve settles near 1 and reflects tempo bounce characteristics', () => {
  const bouncy = sampleSpringCurve('bouncy', 40);
  const smooth = sampleSpringCurve('smooth', 40);

  assert.equal(bouncy.length, 40);
  assert.equal(bouncy[0], 0);
  assert.ok(bouncy[bouncy.length - 1] > 0.9);

  const bouncyPeak = Math.max(...bouncy);
  const smoothPeak = Math.max(...smooth);
  assert.ok(
    bouncyPeak > smoothPeak,
    `Expected bouncy peak (${bouncyPeak}) > smooth peak (${smoothPeak})`
  );
});

test('computeTiltAngles clamps extreme cursor inputs within safe 3D degree bounds', () => {
  const center = computeTiltAngles(0, 0, 8);
  assert.equal(center.rotateX, 0);
  assert.equal(center.rotateY, 0);

  const corner = computeTiltAngles(2, -2, 8);
  assert.equal(corner.rotateY, 8);
  assert.equal(corner.rotateX, 8);
});
