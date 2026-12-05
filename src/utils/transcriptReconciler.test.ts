import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCuesFromTranscript,
  formatChunksToScript,
  generateTimedSlotCues,
  normalizeWhisperChunks,
  reconcileTranscriptWithScript,
} from './transcriptReconciler';
import { DEFAULT_ALIGNMENT_OPTIONS } from './alignmentEngine';

test('normalizeWhisperChunks splits multi-word chunks and resolves null end timestamps', () => {
  const normalized = normalizeWhisperChunks(
    [
      { text: ' Hello world', timestamp: [0.5, 1.8] },
      { text: ' today.', timestamp: [1.9, null] },
    ],
    5.0
  );

  assert.equal(normalized.length, 3);
  assert.equal(normalized[0].text, 'Hello');
  assert.equal(normalized[1].text, 'world');
  assert.equal(normalized[2].text, 'today.');
  assert.ok(normalized[0].start === 0.5);
  assert.ok(normalized[1].end <= 1.81);
  assert.ok(normalized[2].end <= 5.0);
});

test('buildCuesFromTranscript groups Whisper chunks into clean cues and formats script', () => {
  const chunks = [
    { text: 'First', start: 0.5, end: 0.8 },
    { text: 'we', start: 0.8, end: 1.0 },
    { text: 'upload', start: 1.0, end: 1.4 },
    { text: 'video.', start: 1.4, end: 1.9 },
    { text: 'Then', start: 2.5, end: 2.8 },
    { text: 'export.', start: 2.8, end: 3.3 },
  ];

  const script = formatChunksToScript(chunks);
  assert.equal(script, 'First we upload video.\nThen export.');

  const cues = buildCuesFromTranscript(chunks, DEFAULT_ALIGNMENT_OPTIONS, 5);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].text, 'First we upload video.');
  assert.equal(cues[1].text, 'Then export.');
});

test('reconcileTranscriptWithScript transfers Whisper timings onto clean user script despite misheard words', () => {
  // Simulate Whisper mishearing "acoustic" as "acostic" and merging "zero AI"
  const whisperChunks = [
    { text: 'Our', start: 1.0, end: 1.2 },
    { text: 'acostic', start: 1.25, end: 1.8 },
    { text: 'engine', start: 1.85, end: 2.3 },
    { text: 'works', start: 2.35, end: 2.7 },
    { text: 'fast.', start: 2.75, end: 3.2 },
  ];

  const cleanScript = 'Our acoustic engine really works fast.';
  const cues = reconcileTranscriptWithScript(
    whisperChunks,
    cleanScript,
    [],
    null,
    5.0,
    { ...DEFAULT_ALIGNMENT_OPTIONS, maxWordsPerCue: 6, maxCharsPerCue: 48 }
  );

  assert.equal(cues.length, 1);
  assert.equal(cues[0].text, 'Our acoustic engine really works fast.');
  assert.ok(Math.abs(cues[0].start - 1.0) < 0.05);
  assert.ok(Math.abs(cues[0].end - 3.2) < 0.05);

  // Check interpolated word ("really") landed cleanly between "engine" (2.3) and "works" (2.35+)
  const words = cues[0].words;
  assert.equal(words.length, 6);
  for (let i = 1; i < words.length; i++) {
    assert.ok(words[i].start >= words[i - 1].end - 0.02);
  }
});

test('generateTimedSlotCues creates pre-timed editable cues from speech islands', () => {
  const { cues, script } = generateTimedSlotCues(
    [
      { id: 1, start: 0.8, end: 2.5, peakEnergy: 0.5, meanEnergy: 0.3, onsetTimes: [] },
      { id: 2, start: 3.2, end: 5.4, peakEnergy: 0.6, meanEnergy: 0.35, onsetTimes: [] },
    ],
    8.0
  );

  assert.equal(cues.length, 2);
  assert.equal(cues[0].start, 0.8);
  assert.equal(cues[1].end, 5.4);
  assert.ok(script.includes('Caption 1'));
});
