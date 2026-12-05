import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRemotionPages,
  cuesToRemotionCaptions,
  getExportDimensions,
  getSpringConfig,
  sampleEnvelopeEnergy,
} from './remotionBridge.ts';
import { CaptionCue, EnvelopeData } from '../types/caption.ts';

function makeSampleCue(id: string, index: number, words: Array<[string, number, number]>): CaptionCue {
  return {
    id,
    index,
    text: words.map((w) => w[0]).join(' '),
    start: words[0][1],
    end: words[words.length - 1][2],
    words: words.map(([text, start, end], i) => ({
      id: `${id}-w-${i}`,
      text,
      cleanText: text.toLowerCase(),
      start,
      end,
      syllables: 1,
      pauseAfterSec: 0,
      isSentenceEnd: false,
    })),
  };
}

test('cuesToRemotionCaptions converts word timings to ms Caption objects', () => {
  const cues: CaptionCue[] = [
    makeSampleCue('c1', 1, [
      ['Hello', 0.5, 0.9],
      ['world', 0.95, 1.4],
    ]),
  ];
  const captions = cuesToRemotionCaptions(cues);
  assert.equal(captions.length, 2);
  assert.equal(captions[0].text, 'Hello');
  assert.equal(captions[0].startMs, 500);
  assert.equal(captions[0].endMs, 900);
  assert.equal(captions[1].text, ' world');
  assert.equal(captions[1].startMs, 950);
  assert.equal(captions[1].endMs, 1400);
});

test('buildRemotionPages groups nearby tokens and splits across silence gaps', () => {
  const cues: CaptionCue[] = [
    makeSampleCue('c1', 1, [
      ['Upload', 0.2, 0.55],
      ['your', 0.6, 0.85],
      ['video', 0.9, 1.25],
    ]),
    makeSampleCue('c2', 2, [
      ['Sync', 3.0, 3.35],
      ['starts', 3.4, 3.8],
    ]),
  ];

  const pages = buildRemotionPages(cues, 1200);
  assert.ok(pages.length >= 2, 'Expected separate pages across >450ms silence gap');
  assert.ok(pages[0].tokens.length >= 2);
});

test('getExportDimensions returns even dimensions for 720p, 1080p, and source', () => {
  const hd = getExportDimensions(1920, 1080, '16:9', '720p');
  assert.deepEqual(hd, { width: 1280, height: 720 });

  const fhd = getExportDimensions(1280, 720, '16:9', '1080p');
  assert.deepEqual(fhd, { width: 1920, height: 1080 });

  const verticalFhd = getExportDimensions(1920, 1080, '9:16', '1080p');
  assert.deepEqual(verticalFhd, { width: 1080, height: 1920 });

  const square = getExportDimensions(1920, 1080, '1:1', '720p');
  assert.deepEqual(square, { width: 720, height: 720 });

  const origOdd = getExportDimensions(853, 480, 'original', 'source');
  assert.equal(origOdd.width % 2, 0);
  assert.equal(origOdd.height % 2, 0);
});

test('getSpringConfig returns distinct damping/stiffness presets', () => {
  const snappy = getSpringConfig('snappy');
  const smooth = getSpringConfig('smooth');
  const bouncy = getSpringConfig('bouncy');
  assert.ok(bouncy.damping < smooth.damping);
  assert.ok(snappy.stiffness > smooth.stiffness);
});

test('sampleEnvelopeEnergy maps RMS envelope into bounded 0..1 bars', () => {
  const env: EnvelopeData = {
    frameDurationSec: 0.01,
    rms: new Float32Array(200).fill(0.25),
    flux: new Float32Array(200).fill(0.05),
    noiseFloor: 0.01,
    peakRms: 0.5,
    durationSec: 2,
  };
  const bars = sampleEnvelopeEnergy(env, 1.0, 12);
  assert.equal(bars.length, 12);
  for (const v of bars) {
    assert.ok(v >= 0.08 && v <= 1);
  }
});
