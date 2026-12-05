import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateSyllables, parseScriptToPhrases } from './syllableEstimator';
import {
  DEFAULT_ALIGNMENT_OPTIONS,
  alignScriptToSpeechSegments,
  buildCuesFromTapMarkers,
  detectSpeechSegments,
  exportToJSON,
  exportToSRT,
  exportToVTT,
  extractEnvelopeFromSamples,
  formatTimecode,
  mergeCueWithNext,
  nudgeCue,
  splitCue,
} from './alignmentEngine';

/**
 * Generates deterministic synthetic PCM samples with voiced bursts (syllables)
 * at known timestamp intervals and low-level room noise in between.
 */
function synthesizeSpeechSignal(
  durationSec: number,
  sampleRate: number,
  bursts: Array<{ start: number; end: number; amp?: number }>
): Float32Array {
  const total = Math.floor(durationSec * sampleRate);
  const out = new Float32Array(total);

  // Subtle deterministic noise floor (~0.005 RMS)
  for (let i = 0; i < total; i++) {
    out[i] = Math.sin(i * 0.37) * 0.003;
  }

  for (const b of bursts) {
    const sIdx = Math.max(0, Math.floor(b.start * sampleRate));
    const eIdx = Math.min(total, Math.floor(b.end * sampleRate));
    const amp = b.amp ?? 0.55;
    for (let i = sIdx; i < eIdx; i++) {
      const t = (i - sIdx) / sampleRate;
      // Modulate amplitude at ~4Hz syllable rate + carrier harmonics
      const syllableMod = 0.55 + 0.45 * Math.abs(Math.sin(Math.PI * 4 * t));
      out[i] += amp * syllableMod * Math.sin(2 * Math.PI * 190 * t);
    }
  }

  return out;
}

test('syllableEstimator estimates English words, numbers, and acronyms accurately', () => {
  assert.equal(estimateSyllables('hello'), 2);
  assert.equal(estimateSyllables('simple'), 2);
  assert.equal(estimateSyllables('captioning'), 3);
  assert.equal(estimateSyllables('DSP'), 3);
  assert.equal(estimateSyllables('90'), 2);
  assert.equal(estimateSyllables('world!'), 1);
});

test('parseScriptToPhrases respects sentence boundaries and punctuation pauses', () => {
  const phrases = parseScriptToPhrases(
    'First we align the voiceover. Then we style the captions!'
  );
  assert.equal(phrases.length, 2);
  assert.equal(phrases[0].tokens.length, 5);
  assert.equal(phrases[1].tokens.length, 5);
  assert.ok(phrases[0].pauseAfterSec >= 0.3);
});

test('VAD detects exact speech islands separated by silences', () => {
  const sr = 16000;
  const pcm = synthesizeSpeechSignal(10, sr, [
    { start: 0.8, end: 2.6 },
    { start: 3.4, end: 5.5 },
    { start: 6.4, end: 8.8 },
  ]);

  const envelope = extractEnvelopeFromSamples(pcm, sr, 10);
  const islands = detectSpeechSegments(envelope, {
    silenceSensitivity: 0.45,
    minPauseGapSec: 0.25,
    trimStartSec: 0,
  });

  assert.equal(islands.length, 3);
  assert.ok(Math.abs(islands[0].start - 0.8) < 0.12);
  assert.ok(Math.abs(islands[0].end - 2.6) < 0.15);
  assert.ok(Math.abs(islands[1].start - 3.4) < 0.12);
  assert.ok(Math.abs(islands[2].end - 8.8) < 0.15);
});

test('alignScriptToSpeechSegments handles 1:1, M:1, and comma phrases without crossing silences', () => {
  const sr = 16000;
  // 2 speech islands separated by a clear silence gap [4.5s..5.2s]
  const pcm = synthesizeSpeechSignal(9, sr, [
    { start: 0.5, end: 4.5 },
    { start: 5.2, end: 8.2 },
  ]);
  const env = extractEnvelopeFromSamples(pcm, sr, 10);
  const islands = detectSpeechSegments(env, DEFAULT_ALIGNMENT_OPTIONS);
  assert.equal(islands.length, 2);

  const script =
    'Upload your video clip, and paste script. Export crisp aligned captions.';
  const cues = alignScriptToSpeechSegments(script, islands, env, 9, {
    ...DEFAULT_ALIGNMENT_OPTIONS,
    maxWordsPerCue: 5,
  });

  assert.ok(cues.length >= 2);
  assert.ok(cues[0].start >= 0.4 && cues[0].start <= 0.65);
  assert.ok(cues[cues.length - 1].end >= 8.0 && cues[cues.length - 1].end <= 8.4);
  // Strictly monotonic non-overlapping cues and never crossing the [4.5..5.2] silence gap
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    if (i > 0) assert.ok(c.start >= cues[i - 1].end - 0.02);
    assert.ok(!(c.start < 4.55 && c.end > 5.15), `Cue "${c.text}" crossed silence gap`);
    assert.ok(c.words.length > 0);
    for (const w of c.words) {
      assert.ok(w.end > w.start);
    }
  }
});

test('alignScriptToSpeechSegments handles silent video fallback cleanly', () => {
  const cues = alignScriptToSpeechSegments(
    'This video has no audio track yet. You can still preview captions.',
    [],
    null,
    10,
    DEFAULT_ALIGNMENT_OPTIONS
  );
  assert.ok(cues.length >= 2);
  assert.ok(cues[0].start >= 0);
  assert.ok(cues[cues.length - 1].end <= 10);
});

test('cue editing helpers (nudge, split, merge) preserve word timings and order', () => {
  const cues = buildCuesFromTapMarkers(
    'One two three four five six',
    [1.0],
    10,
    6,
    50
  );
  assert.equal(cues.length, 1);

  const split = splitCue(cues, cues[0].id);
  assert.equal(split.length, 2);
  assert.equal(split[0].text, 'One two three');
  assert.equal(split[1].text, 'four five six');

  const nudged = nudgeCue(split, split[1].id, 0.2, 0.2, 10);
  assert.ok(nudged[1].start > split[1].start);

  const merged = mergeCueWithNext(nudged, nudged[0].id);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].text, 'One two three four five six');
});

test('SRT, VTT, JSON exporters and timecode formatter produce valid output', () => {
  assert.equal(formatTimecode(65.42), '01:05.42');

  const cues = buildCuesFromTapMarkers(
    'Hello world. Second caption.',
    [0.5, 2.2],
    5,
    4,
    30
  );

  const srt = exportToSRT(cues);
  assert.match(srt, /^1\n00:00:00,500 --> /);
  assert.match(srt, /Second caption\./);

  const vtt = exportToVTT(cues);
  assert.match(vtt, /^WEBVTT\n\n00:00:00\.500 --> /);

  const parsedJson = JSON.parse(exportToJSON(cues));
  assert.equal(parsedJson.cueCount, 2);
  assert.equal(parsedJson.cues[0].words.length, 2);
});
