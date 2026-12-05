import {
  AlignmentOptions,
  CaptionCue,
  EnvelopeData,
  SpeechSegment,
  WordTiming,
} from '../types/caption';
import {
  ParsedPhrase,
  ParsedToken,
  estimateSyllables,
  parseScriptToPhrases,
  parseScriptToTokens,
} from './syllableEstimator';

export const DEFAULT_ALIGNMENT_OPTIONS: AlignmentOptions = {
  silenceSensitivity: 0.45,
  minPauseGapSec: 0.24,
  maxWordsPerCue: 5,
  maxCharsPerCue: 36,
  globalOffsetSec: 0,
  trimStartSec: 0,
};

/**
 * Extracts a 10ms-resolution RMS energy and spectral-flux envelope from mono PCM samples.
 * Pure deterministic DSP — zero AI/ML dependencies.
 */
export function extractEnvelopeFromSamples(
  samples: Float32Array,
  sampleRate: number,
  frameMs = 10
): EnvelopeData {
  const frameSize = Math.max(1, Math.round((sampleRate * frameMs) / 1000));
  const frameDurationSec = frameSize / sampleRate;
  const frameCount = Math.max(1, Math.floor(samples.length / frameSize));

  const rms = new Float32Array(frameCount);
  const flux = new Float32Array(frameCount);

  let peakRms = 0;
  const nonZeroValues: number[] = [];

  for (let f = 0; f < frameCount; f++) {
    const start = f * frameSize;
    const end = Math.min(samples.length, start + frameSize);
    let sumSq = 0;
    let diffEnergy = 0;
    let prevSample = start > 0 ? samples[start - 1] : 0;

    for (let i = start; i < end; i++) {
      const s = samples[i];
      sumSq += s * s;
      // High-pass difference energy emphasizes consonant bursts & syllable onsets
      const d = s - prevSample;
      diffEnergy += d * d;
      prevSample = s;
    }

    const len = end - start;
    const r = Math.sqrt(sumSq / len);
    const hf = Math.sqrt(diffEnergy / len);
    const combined = r * 0.85 + hf * 0.15;

    rms[f] = combined;
    if (combined > peakRms) peakRms = combined;
    if (combined > 1e-6) nonZeroValues.push(combined);

    if (f > 0) {
      flux[f] = Math.max(0, combined - rms[f - 1]);
    }
  }

  // Robust 15th-percentile noise floor estimation
  let noiseFloor = 0;
  if (nonZeroValues.length > 0) {
    nonZeroValues.sort((a, b) => a - b);
    const idx = Math.min(
      nonZeroValues.length - 1,
      Math.floor(nonZeroValues.length * 0.15)
    );
    noiseFloor = nonZeroValues[idx];
  }

  return {
    frameDurationSec,
    rms,
    flux,
    noiseFloor,
    peakRms,
    durationSec: samples.length / sampleRate,
  };
}

/**
 * Smooths an array with a simple symmetric moving average window.
 */
function smoothArray(arr: Float32Array, radius: number): Float32Array {
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i++) {
    let sum = 0;
    let count = 0;
    const lo = Math.max(0, i - radius);
    const hi = Math.min(arr.length - 1, i + radius);
    for (let j = lo; j <= hi; j++) {
      sum += arr[j];
      count++;
    }
    out[i] = sum / count;
  }
  return out;
}

/**
 * Adaptive Voice Activity Detection (VAD) with Schmitt-trigger hysteresis
 * and minimum silence gap merging.
 */
export function detectSpeechSegments(
  envelope: EnvelopeData,
  options: Pick<AlignmentOptions, 'silenceSensitivity' | 'minPauseGapSec' | 'trimStartSec' | 'trimEndSec'>
): SpeechSegment[] {
  const { rms, flux, frameDurationSec, noiseFloor, peakRms, durationSec } = envelope;
  if (rms.length === 0 || peakRms <= 1e-5) return [];

  const trimStart = Math.max(0, options.trimStartSec || 0);
  const trimEnd = Math.min(durationSec, options.trimEndSec ?? durationSec);
  const startFrame = Math.floor(trimStart / frameDurationSec);
  const endFrame = Math.min(rms.length - 1, Math.ceil(trimEnd / frameDurationSec));
  if (endFrame <= startFrame) return [];

  const smoothed = smoothArray(rms, 2);

  // Map sensitivity (0.1..0.9) to dynamic ratio above noiseFloor
  const sens = Math.max(0.05, Math.min(0.95, options.silenceSensitivity));
  const dynamicSpan = Math.max(1e-4, peakRms - noiseFloor);
  // Lower sensitivity => lower threshold (catches softer speech), higher => splits more pauses
  const onsetThreshold = noiseFloor + dynamicSpan * (0.04 + sens * 0.22);
  const offsetThreshold = noiseFloor + dynamicSpan * (0.02 + sens * 0.14);

  const hangoverFrames = Math.max(2, Math.round(0.06 / frameDurationSec));
  const minIslandFrames = Math.max(3, Math.round(0.09 / frameDurationSec));
  const minGapFrames = Math.max(1, Math.round(options.minPauseGapSec / frameDurationSec));

  interface RawSpan {
    startFrame: number;
    endFrame: number;
  }

  const rawSpans: RawSpan[] = [];
  let active = false;
  let spanStart = startFrame;
  let belowCount = 0;

  for (let f = startFrame; f <= endFrame; f++) {
    const val = smoothed[f];
    if (!active) {
      if (val >= onsetThreshold) {
        active = true;
        spanStart = Math.max(startFrame, f - 1);
        belowCount = 0;
      }
    } else {
      if (val < offsetThreshold) {
        belowCount++;
        if (belowCount >= hangoverFrames) {
          const spanEnd = Math.max(spanStart + 1, f - hangoverFrames + 1);
          if (spanEnd - spanStart >= minIslandFrames) {
            rawSpans.push({ startFrame: spanStart, endFrame: spanEnd });
          }
          active = false;
          belowCount = 0;
        }
      } else {
        belowCount = 0;
      }
    }
  }

  if (active) {
    const spanEnd = endFrame;
    if (spanEnd - spanStart >= minIslandFrames) {
      rawSpans.push({ startFrame: spanStart, endFrame: spanEnd });
    }
  }

  if (rawSpans.length === 0) return [];

  // Merge spans separated by shorter gaps than minPauseGapSec
  const merged: RawSpan[] = [rawSpans[0]];
  for (let i = 1; i < rawSpans.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = rawSpans[i];
    if (curr.startFrame - prev.endFrame <= minGapFrames) {
      prev.endFrame = curr.endFrame;
    } else {
      merged.push(curr);
    }
  }

  // Build final SpeechSegment objects with onset peaks
  return merged.map((span, idx) => {
    let peak = 0;
    let sum = 0;
    const onsets: number[] = [];
    const fluxThreshold = dynamicSpan * 0.045;
    let lastOnsetFrame = -99;

    for (let f = span.startFrame; f <= span.endFrame; f++) {
      const v = rms[f];
      if (v > peak) peak = v;
      sum += v;

      if (
        flux[f] > fluxThreshold &&
        f - lastOnsetFrame >= Math.round(0.08 / frameDurationSec)
      ) {
        onsets.push(Number((f * frameDurationSec).toFixed(3)));
        lastOnsetFrame = f;
      }
    }

    return {
      id: idx + 1,
      start: Number((span.startFrame * frameDurationSec).toFixed(3)),
      end: Number(((span.endFrame + 1) * frameDurationSec).toFixed(3)),
      peakEnergy: peak,
      meanEnergy: sum / Math.max(1, span.endFrame - span.startFrame + 1),
      onsetTimes: onsets,
    };
  });
}

/**
 * Finds the quietest acoustic energy valley near a target timestamp inside [minTime, maxTime].
 * Used to snap phrase & word boundaries cleanly to natural syllable/breath dips.
 */
function findLocalEnergyValley(
  envelope: EnvelopeData | null,
  targetTime: number,
  windowSec: number,
  minTime: number,
  maxTime: number
): number {
  if (!envelope || envelope.rms.length === 0) return targetTime;

  const { rms, frameDurationSec } = envelope;
  const searchStart = Math.max(minTime, targetTime - windowSec);
  const searchEnd = Math.min(maxTime, targetTime + windowSec);
  if (searchEnd <= searchStart) return targetTime;

  const fStart = Math.max(0, Math.floor(searchStart / frameDurationSec));
  const fEnd = Math.min(rms.length - 1, Math.ceil(searchEnd / frameDurationSec));

  let bestFrame = Math.round(targetTime / frameDurationSec);
  let bestScore = Infinity;

  for (let f = fStart; f <= fEnd; f++) {
    const t = f * frameDurationSec;
    const distPenalty = Math.abs(t - targetTime) / Math.max(0.01, windowSec);
    // Prefer low RMS energy, gently anchored to expected proportional time
    const score = rms[f] / Math.max(1e-4, envelope.peakRms) + distPenalty * 0.25;
    if (score < bestScore) {
      bestScore = score;
      bestFrame = f;
    }
  }

  return Number((bestFrame * frameDurationSec).toFixed(3));
}

/**
 * Distributes individual words inside a calibrated [spanStart, spanEnd] window
 * using syllable counts + character length + micro valley snapping.
 */
function distributeWordsInSpan(
  tokens: ParsedToken[],
  spanStart: number,
  spanEnd: number,
  envelope: EnvelopeData | null,
  idPrefix: string
): WordTiming[] {
  if (tokens.length === 0) return [];

  const duration = Math.max(0.08 * tokens.length, spanEnd - spanStart);
  const wordWeights = tokens.map(
    (t) => t.syllables * 0.72 + Math.min(10, t.cleanText.length) * 0.08
  );
  // Small internal clause pauses between words inside the same phrase
  const pauseWeights = tokens.map((t, idx) =>
    idx < tokens.length - 1 ? t.pauseAfterSec * 0.45 : 0
  );

  const totalWeight =
    wordWeights.reduce((a, b) => a + b, 0) +
    pauseWeights.reduce((a, b) => a + b, 0);

  const words: WordTiming[] = [];
  let cursor = spanStart;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const wordShare = (wordWeights[i] / totalWeight) * duration;
    const pauseShare = (pauseWeights[i] / totalWeight) * duration;

    const rawEnd =
      i === tokens.length - 1 ? spanEnd : Math.min(spanEnd, cursor + wordShare);

    const snappedEnd =
      i === tokens.length - 1
        ? spanEnd
        : findLocalEnergyValley(
            envelope,
            rawEnd,
            Math.min(0.055, wordShare * 0.3),
            cursor + 0.05,
            spanEnd - 0.05 * (tokens.length - 1 - i)
          );

    const wordStart = Number(cursor.toFixed(3));
    const wordEnd = Number(Math.max(wordStart + 0.05, snappedEnd).toFixed(3));

    words.push({
      id: `${idPrefix}-w-${i}`,
      text: tok.text,
      cleanText: tok.cleanText,
      start: wordStart,
      end: wordEnd,
      syllables: tok.syllables,
      pauseAfterSec: tok.pauseAfterSec,
      isSentenceEnd: tok.isSentenceEnd,
    });

    cursor = Math.min(spanEnd, wordEnd + pauseShare);
  }

  return words;
}

/**
 * Dynamic Programming monotonic mapping of N script phrases onto M detected acoustic speech islands.
 * Handles 1:1, M:1 (multiple phrases spoken in one breath), and 1:N (one phrase across micro-breaths).
 */
function alignPhrasesToIslands(
  phrases: ParsedPhrase[],
  islands: SpeechSegment[],
  envelope: EnvelopeData | null
): Array<{ phrase: ParsedPhrase; start: number; end: number }> {
  if (phrases.length === 0 || islands.length === 0) return [];

  // Build cumulative normalized speech weight for phrases
  const phraseWeights = phrases.map((p) => p.totalWeight);
  const totalPhraseWeight = phraseWeights.reduce((a, b) => a + b, 0);

  // Build cumulative acoustic active duration for islands
  const islandDurations = islands.map((isl) => Math.max(0.08, isl.end - isl.start));
  const totalIslandDuration = islandDurations.reduce((a, b) => a + b, 0);

  // Easy exact match: same count and monotonic duration ratios align well
  if (phrases.length === islands.length) {
    return phrases.map((phrase, idx) => ({
      phrase,
      start: islands[idx].start,
      end: islands[idx].end,
    }));
  }

  // Case 1: More phrases than speech islands (multiple sentences spoken in one breath/island)
  // Dynamic Programming assigns a contiguous range of phrases [k..j] to each speech island i,
  // ensuring phrases stay inside real acoustic speech spans and never bridge across silence gaps.
  if (phrases.length > islands.length) {
    const N = islands.length;
    const M = phrases.length;

    const cumIslandNorm: number[] = [0];
    let accD = 0;
    for (const d of islandDurations) {
      accD += d;
      cumIslandNorm.push(accD / totalIslandDuration);
    }

    const cumPhraseNorm: number[] = [0];
    let accW = 0;
    for (const w of phraseWeights) {
      accW += w;
      cumPhraseNorm.push(accW / totalPhraseWeight);
    }

    const INF = 1e9;
    const dp: number[][] = Array.from({ length: N + 1 }, () =>
      Array(M + 1).fill(INF)
    );
    const back: number[][] = Array.from({ length: N + 1 }, () =>
      Array(M + 1).fill(0)
    );
    dp[0][0] = 0;

    for (let i = 1; i <= N; i++) {
      const targetIslandShare = islandDurations[i - 1] / totalIslandDuration;
      const targetEndNorm = cumIslandNorm[i];

      for (let j = i; j <= M - (N - i); j++) {
        for (let k = i - 1; k < j; k++) {
          if (dp[i - 1][k] >= INF) continue;

          const actualPhraseShare = cumPhraseNorm[j] - cumPhraseNorm[k];
          const boundaryDrift = Math.abs(cumPhraseNorm[j] - targetEndNorm);
          const durationError = Math.abs(actualPhraseShare - targetIslandShare);
          // Bonus for ending on a sentence boundary or strong pause
          const endPauseBonus = phrases[j - 1].pauseAfterSec >= 0.3 ? -0.05 : 0;
          const cost =
            dp[i - 1][k] + durationError * 1.4 + boundaryDrift * 0.8 + endPauseBonus;

          if (cost < dp[i][j]) {
            dp[i][j] = cost;
            back[i][j] = k;
          }
        }
      }
    }

    const islandPhraseRanges: Array<{ pStart: number; pEnd: number }> = Array(N);
    let curJ = M;
    for (let i = N; i >= 1; i--) {
      const prevK = back[i][curJ];
      islandPhraseRanges[i - 1] = { pStart: prevK, pEnd: curJ - 1 };
      curJ = prevK;
    }

    const results: Array<{ phrase: ParsedPhrase; start: number; end: number }> = [];
    for (let i = 0; i < N; i++) {
      const isl = islands[i];
      const { pStart, pEnd } = islandPhraseRanges[i];
      const groupWeight = phraseWeights
        .slice(pStart, pEnd + 1)
        .reduce((a, b) => a + b, 0);

      let cursor = isl.start;
      for (let p = pStart; p <= pEnd; p++) {
        const share =
          (phraseWeights[p] / Math.max(1, groupWeight)) * (isl.end - isl.start);
        const pEndTime =
          p === pEnd
            ? isl.end
            : findLocalEnergyValley(
                envelope,
                cursor + share,
                Math.min(0.14, share * 0.25),
                cursor + 0.12,
                isl.end - 0.12 * (pEnd - p)
              );
        results.push({
          phrase: phrases[p],
          start: Number(cursor.toFixed(3)),
          end: Number(Math.max(cursor + 0.1, pEndTime).toFixed(3)),
        });
        cursor = pEndTime;
      }
    }

    return results;
  }

  // Case 2: More speech islands than phrases (speaker paused/breathed inside phrases)
  // Dynamic Programming assigns contiguous groups of islands [k..j] to each phrase i.
  const N = phrases.length;
  const M = islands.length;

  const cumPhraseNorm: number[] = [0];
  let accW = 0;
  for (const w of phraseWeights) {
    accW += w;
    cumPhraseNorm.push(accW / totalPhraseWeight);
  }

  const cumIslandNorm: number[] = [0];
  let accD = 0;
  for (const d of islandDurations) {
    accD += d;
    cumIslandNorm.push(accD / totalIslandDuration);
  }

  const INF = 1e9;
  const dp: number[][] = Array.from({ length: N + 1 }, () =>
    Array(M + 1).fill(INF)
  );
  const back: number[][] = Array.from({ length: N + 1 }, () =>
    Array(M + 1).fill(0)
  );
  dp[0][0] = 0;

  for (let i = 1; i <= N; i++) {
    const targetEndNorm = cumPhraseNorm[i];
    const targetPhraseShare = phraseWeights[i - 1] / totalPhraseWeight;

    for (let j = i; j <= M - (N - i); j++) {
      for (let k = i - 1; k < j; k++) {
        if (dp[i - 1][k] >= INF) continue;

        const actualShare = cumIslandNorm[j] - cumIslandNorm[k];
        const boundaryDrift = Math.abs(cumIslandNorm[j] - targetEndNorm);
        const durationError = Math.abs(actualShare - targetPhraseShare);
        const cost = dp[i - 1][k] + durationError * 1.4 + boundaryDrift * 0.8;

        if (cost < dp[i][j]) {
          dp[i][j] = cost;
          back[i][j] = k;
        }
      }
    }
  }

  // Reconstruct island ranges for each phrase
  const ranges: Array<{ startIdx: number; endIdx: number }> = Array(N);
  let curJ = M;
  for (let i = N; i >= 1; i--) {
    const prevK = back[i][curJ];
    ranges[i - 1] = { startIdx: prevK, endIdx: curJ - 1 };
    curJ = prevK;
  }

  return ranges.map((r, i) => ({
    phrase: phrases[i],
    start: islands[r.startIdx].start,
    end: islands[r.endIdx].end,
  }));
}

/**
 * Groups word-level timings into clean, readable CaptionCue blocks
 * respecting max words, max characters, sentence boundaries, and long silences.
 */
export function groupWordsIntoCues(
  words: WordTiming[],
  maxWordsPerCue: number,
  maxCharsPerCue: number,
  globalOffsetSec = 0,
  totalDurationSec = 90
): CaptionCue[] {
  if (words.length === 0) return [];

  const cues: CaptionCue[] = [];
  let bucket: WordTiming[] = [];
  let charCount = 0;

  const flushBucket = () => {
    if (bucket.length === 0) return;
    const shiftedWords = bucket.map((w) => ({
      ...w,
      start: Number(
        Math.max(0, Math.min(totalDurationSec, w.start + globalOffsetSec)).toFixed(3)
      ),
      end: Number(
        Math.max(0.05, Math.min(totalDurationSec, w.end + globalOffsetSec)).toFixed(3)
      ),
    }));

    const cueStart = shiftedWords[0].start;
    const cueEnd = Math.max(
      cueStart + 0.12,
      shiftedWords[shiftedWords.length - 1].end
    );

    cues.push({
      id: `cue-${cues.length + 1}`,
      index: cues.length + 1,
      text: shiftedWords.map((w) => w.text).join(' '),
      start: Number(cueStart.toFixed(3)),
      end: Number(Math.min(totalDurationSec, cueEnd).toFixed(3)),
      words: shiftedWords,
    });
    bucket = [];
    charCount = 0;
  };

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = bucket.length > 0 ? bucket[bucket.length - 1] : null;
    const gapFromPrev = prev ? w.start - prev.end : 0;

    const nextChars = charCount + (bucket.length > 0 ? 1 : 0) + w.text.length;

    // Break before adding word if silence gap is noticeable or max limits reached
    if (
      bucket.length > 0 &&
      (gapFromPrev > 0.36 ||
        bucket.length >= maxWordsPerCue ||
        nextChars > maxCharsPerCue)
    ) {
      flushBucket();
    }

    bucket.push(w);
    charCount += (bucket.length > 1 ? 1 : 0) + w.text.length;

    // Always finish cue cleanly at sentence end
    if (w.isSentenceEnd) {
      flushBucket();
    }
  }

  flushBucket();
  return cues;
}

/**
 * Full non-AI forced alignment pipeline:
 * Script text + Acoustic speech islands -> Word-level & Cue-level synchronized captions.
 */
export function alignScriptToSpeechSegments(
  scriptText: string,
  speechSegments: SpeechSegment[],
  envelope: EnvelopeData | null,
  totalDurationSec: number,
  options: AlignmentOptions = DEFAULT_ALIGNMENT_OPTIONS
): CaptionCue[] {
  const trimmed = scriptText.trim();
  if (!trimmed || totalDurationSec <= 0) return [];

  const effectiveDuration = Math.min(
    totalDurationSec,
    options.trimEndSec ?? totalDurationSec
  );
  const startBound = Math.max(0, options.trimStartSec || 0);
  const phrases = parseScriptToPhrases(trimmed);
  if (phrases.length === 0) return [];

  let allWords: WordTiming[] = [];

  if (speechSegments.length > 0) {
    const mappedPhrases = alignPhrasesToIslands(phrases, speechSegments, envelope);
    mappedPhrases.forEach((item, idx) => {
      const words = distributeWordsInSpan(
        item.phrase.tokens,
        item.start,
        item.end,
        envelope,
        `p${idx}`
      );
      allWords = allWords.concat(words);
    });
  } else {
    // Fallback when video has silent/missing audio: clean syllable-weighted distribution
    const tokens = parseScriptToTokens(trimmed);
    const padStart = Math.min(effectiveDuration * 0.1, startBound + 0.25);
    const padEnd = Math.max(padStart + 0.5, effectiveDuration - 0.25);
    allWords = distributeWordsInSpan(tokens, padStart, padEnd, null, 'fallback');
  }

  return groupWordsIntoCues(
    allWords,
    options.maxWordsPerCue,
    options.maxCharsPerCue,
    options.globalOffsetSec,
    totalDurationSec
  );
}

/**
 * Builds synchronized captions from manual Tap-to-Sync Spacebar timestamps.
 */
export function buildCuesFromTapMarkers(
  scriptText: string,
  tapTimesSec: number[],
  totalDurationSec: number,
  maxWordsPerCue = 5,
  maxCharsPerCue = 36
): CaptionCue[] {
  const tokens = parseScriptToTokens(scriptText);
  if (tokens.length === 0) return [];

  // First group into rough cue chunks matching desired cue density
  const chunks: ParsedToken[][] = [];
  let current: ParsedToken[] = [];
  let chars = 0;

  for (const tok of tokens) {
    const nextChars = chars + (current.length > 0 ? 1 : 0) + tok.text.length;
    if (
      current.length > 0 &&
      (current.length >= maxWordsPerCue || nextChars > maxCharsPerCue)
    ) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(tok);
    chars += (current.length > 1 ? 1 : 0) + tok.text.length;
    if (tok.isSentenceEnd) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
  }
  if (current.length > 0) chunks.push(current);

  const sortedTaps = [...tapTimesSec].sort((a, b) => a - b);

  return chunks.map((chunk, idx) => {
    const start =
      idx < sortedTaps.length
        ? sortedTaps[idx]
        : idx > 0 && idx - 1 < sortedTaps.length
          ? Math.min(totalDurationSec - 0.4, sortedTaps[sortedTaps.length - 1] + (idx - sortedTaps.length + 1) * 1.6)
          : Math.min(totalDurationSec - 0.4, idx * 1.8);

    const nextTap = idx + 1 < sortedTaps.length ? sortedTaps[idx + 1] : null;
    const estDur = Math.max(
      0.8,
      chunk.reduce((s, t) => s + t.syllables * 0.24, 0)
    );
    const end =
      nextTap !== null
        ? Math.max(start + 0.25, Math.min(nextTap - 0.04, start + estDur + 0.5))
        : Math.min(totalDurationSec, start + estDur);

    const words = distributeWordsInSpan(chunk, start, end, null, `tap-${idx}`);
    return {
      id: `cue-${idx + 1}`,
      index: idx + 1,
      text: chunk.map((t) => t.text).join(' '),
      start: Number(start.toFixed(3)),
      end: Number(end.toFixed(3)),
      words,
    };
  });
}

/**
 * Re-distributes word timings proportionally whenever a cue's text or bounds change.
 */
export function recomputeCueWords(cue: CaptionCue): CaptionCue {
  const rawTokens = cue.text
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (rawTokens.length === 0) {
    return { ...cue, words: [] };
  }

  const parsed: ParsedToken[] = rawTokens.map((raw, i) => ({
    text: raw,
    cleanText: raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || raw,
    syllables: estimateSyllables(raw),
    pauseAfterSec: i < rawTokens.length - 1 ? 0 : 0.2,
    isSentenceEnd: /[.!?…]$/.test(raw),
    isClauseEnd: /[,;:]$/.test(raw),
    lineBreakAfter: false,
  }));

  const words = distributeWordsInSpan(
    parsed,
    cue.start,
    cue.end,
    null,
    cue.id
  );

  return {
    ...cue,
    words,
  };
}

export function nudgeCue(
  cues: CaptionCue[],
  cueId: string,
  deltaStartSec: number,
  deltaEndSec: number,
  totalDurationSec: number
): CaptionCue[] {
  return cues.map((cue) => {
    if (cue.id !== cueId) return cue;
    const nextStart = Math.max(0, Math.min(totalDurationSec - 0.15, cue.start + deltaStartSec));
    const nextEnd = Math.max(nextStart + 0.15, Math.min(totalDurationSec, cue.end + deltaEndSec));
    return recomputeCueWords({
      ...cue,
      start: Number(nextStart.toFixed(3)),
      end: Number(nextEnd.toFixed(3)),
    });
  });
}

export function updateCueText(
  cues: CaptionCue[],
  cueId: string,
  newText: string
): CaptionCue[] {
  return cues.map((cue) => {
    if (cue.id !== cueId) return cue;
    return recomputeCueWords({
      ...cue,
      text: newText,
    });
  });
}

export function splitCue(cues: CaptionCue[], cueId: string): CaptionCue[] {
  const idx = cues.findIndex((c) => c.id === cueId);
  if (idx === -1) return cues;
  const target = cues[idx];
  const parts = target.text.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return cues;

  const mid = Math.ceil(parts.length / 2);
  const firstText = parts.slice(0, mid).join(' ');
  const secondText = parts.slice(mid).join(' ');

  const splitTime =
    target.words.length >= mid
      ? target.words[mid - 1].end
      : (target.start + target.end) / 2;

  const firstCue = recomputeCueWords({
    id: `${target.id}-a`,
    index: target.index,
    text: firstText,
    start: target.start,
    end: Number(Math.max(target.start + 0.15, splitTime).toFixed(3)),
    words: [],
  });

  const secondCue = recomputeCueWords({
    id: `${target.id}-b`,
    index: target.index + 1,
    text: secondText,
    start: Number(Math.min(target.end - 0.15, splitTime + 0.02).toFixed(3)),
    end: target.end,
    words: [],
  });

  const next = [...cues.slice(0, idx), firstCue, secondCue, ...cues.slice(idx + 1)];
  return next.map((c, i) => ({ ...c, index: i + 1 }));
}

export function mergeCueWithNext(cues: CaptionCue[], cueId: string): CaptionCue[] {
  const idx = cues.findIndex((c) => c.id === cueId);
  if (idx === -1 || idx >= cues.length - 1) return cues;

  const first = cues[idx];
  const second = cues[idx + 1];
  const merged = recomputeCueWords({
    id: first.id,
    index: first.index,
    text: `${first.text.trim()} ${second.text.trim()}`.trim(),
    start: first.start,
    end: Math.max(first.end, second.end),
    words: [],
  });

  const next = [...cues.slice(0, idx), merged, ...cues.slice(idx + 2)];
  return next.map((c, i) => ({ ...c, index: i + 1 }));
}

export function deleteCue(cues: CaptionCue[], cueId: string): CaptionCue[] {
  return cues
    .filter((c) => c.id !== cueId)
    .map((c, i) => ({ ...c, index: i + 1 }));
}

export function shiftAllCues(
  cues: CaptionCue[],
  deltaSec: number,
  totalDurationSec: number
): CaptionCue[] {
  return cues.map((cue) => {
    const start = Math.max(0, Math.min(totalDurationSec - 0.15, cue.start + deltaSec));
    const end = Math.max(start + 0.15, Math.min(totalDurationSec, cue.end + deltaSec));
    return {
      ...cue,
      start: Number(start.toFixed(3)),
      end: Number(end.toFixed(3)),
      words: cue.words.map((w) => ({
        ...w,
        start: Number(Math.max(0, Math.min(totalDurationSec, w.start + deltaSec)).toFixed(3)),
        end: Number(Math.max(0.05, Math.min(totalDurationSec, w.end + deltaSec)).toFixed(3)),
      })),
    };
  });
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe - Math.floor(safe)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000) % 1000;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function formatVttTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000) % 1000;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function exportToSRT(cues: CaptionCue[]): string {
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTimestamp(cue.start)} --> ${formatSrtTimestamp(cue.end)}\n${cue.text}`
    )
    .join('\n\n')
    .concat(cues.length > 0 ? '\n' : '');
}

export function exportToVTT(cues: CaptionCue[]): string {
  const body = cues
    .map(
      (cue) =>
        `${formatVttTimestamp(cue.start)} --> ${formatVttTimestamp(cue.end)}\n${cue.text}`
    )
    .join('\n\n');
  return `WEBVTT\n\n${body}${cues.length > 0 ? '\n' : ''}`;
}

export function exportToJSON(cues: CaptionCue[]): string {
  return JSON.stringify(
    {
      format: 'cadence-captions-v1',
      cueCount: cues.length,
      cues: cues.map((c) => ({
        index: c.index,
        start: c.start,
        end: c.end,
        text: c.text,
        words: c.words.map((w) => ({
          text: w.text,
          start: w.start,
          end: w.end,
        })),
      })),
    },
    null,
    2
  );
}
