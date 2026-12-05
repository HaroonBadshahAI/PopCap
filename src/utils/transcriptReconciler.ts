import {
  AlignmentOptions,
  CaptionCue,
  EnvelopeData,
  SpeechSegment,
  TranscriptChunk,
  WordTiming,
} from '../types/caption';
import {
  DEFAULT_ALIGNMENT_OPTIONS,
  alignScriptToSpeechSegments,
  groupWordsIntoCues,
} from './alignmentEngine';
import { parseScriptToTokens } from './syllableEstimator';

export interface RawWhisperChunk {
  text: string;
  timestamp: [number, number | null];
}

/**
 * Normalizes raw Whisper timestamps into clean, monotonic word-level chunks.
 * Splits multi-word chunks proportionally if Whisper emitted phrase-level chunks.
 */
export function normalizeWhisperChunks(
  rawChunks: RawWhisperChunk[],
  durationSec: number,
  offsetSec = 0
): TranscriptChunk[] {
  const results: TranscriptChunk[] = [];

  for (let i = 0; i < rawChunks.length; i++) {
    const raw = rawChunks[i];
    const cleaned = raw.text.trim();
    if (!cleaned) continue;

    const rawStart = Math.max(0, (raw.timestamp[0] ?? 0) + offsetSec);
    const nextStart =
      i + 1 < rawChunks.length && rawChunks[i + 1].timestamp[0] !== null
        ? (rawChunks[i + 1].timestamp[0] as number) + offsetSec
        : durationSec;
    const rawEnd = Math.min(
      durationSec,
      Math.max(
        rawStart + 0.08,
        raw.timestamp[1] !== null ? (raw.timestamp[1] as number) + offsetSec : nextStart
      )
    );

    const words = cleaned.split(/\s+/).filter(Boolean);
    if (words.length <= 1) {
      results.push({
        text: cleaned,
        start: Number(rawStart.toFixed(3)),
        end: Number(rawEnd.toFixed(3)),
      });
    } else {
      const totalChars = words.reduce((s, w) => s + Math.max(1, w.length), 0);
      let cursor = rawStart;
      const span = Math.max(0.08 * words.length, rawEnd - rawStart);
      for (let j = 0; j < words.length; j++) {
        const w = words[j];
        const share = (Math.max(1, w.length) / totalChars) * span;
        const wEnd = j === words.length - 1 ? rawEnd : Math.min(rawEnd, cursor + share);
        results.push({
          text: w,
          start: Number(cursor.toFixed(3)),
          end: Number(Math.max(cursor + 0.05, wEnd).toFixed(3)),
        });
        cursor = wEnd;
      }
    }
  }

  return results;
}

/**
 * Formats normalized transcript chunks into readable sentence-broken script lines.
 */
export function formatChunksToScript(chunks: TranscriptChunk[]): string {
  if (chunks.length === 0) return '';
  const lines: string[] = [];
  let current: string[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i];
    current.push(ch.text);
    const nextGap = i + 1 < chunks.length ? chunks[i + 1].start - ch.end : 0;
    if (/[.!?…]$/.test(ch.text) || nextGap > 0.45 || current.length >= 12) {
      lines.push(current.join(' '));
      current = [];
    }
  }
  if (current.length > 0) lines.push(current.join(' '));
  return lines.join('\n');
}

/**
 * Builds CaptionCues directly from free Whisper word timestamps (no prior script required).
 */
export function buildCuesFromTranscript(
  chunks: TranscriptChunk[],
  options: AlignmentOptions = DEFAULT_ALIGNMENT_OPTIONS,
  durationSec = 90
): CaptionCue[] {
  if (chunks.length === 0) return [];
  const words: WordTiming[] = chunks.map((c, idx) => ({
    id: `asr-w-${idx}`,
    text: c.text,
    cleanText: c.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || c.text,
    start: c.start,
    end: c.end,
    syllables: Math.max(1, Math.ceil(c.text.replace(/[^a-zA-Z]/g, '').length / 3)),
    pauseAfterSec: /[.!?…]$/.test(c.text) ? 0.34 : 0,
    isSentenceEnd: /[.!?…]$/.test(c.text),
  }));

  return groupWordsIntoCues(
    words,
    options.maxWordsPerCue,
    options.maxCharsPerCue,
    options.globalOffsetSec,
    durationSec
  );
}

function normalizeWordForMatch(w: string): string {
  return w.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function levenshteinSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return 1 - dp[n] / Math.max(m, n);
}

/**
 * Hybrid Forced Aligner:
 * Uses Needleman-Wunsch dynamic programming to match user's clean script words against
 * free Whisper timestamped words, transferring exact spoken timings onto clean script text
 * and interpolating any unmatched words smoothly via syllable weights.
 */
export function reconcileTranscriptWithScript(
  transcriptChunks: TranscriptChunk[],
  scriptText: string,
  speechSegments: SpeechSegment[],
  envelope: EnvelopeData | null,
  durationSec: number,
  options: AlignmentOptions = DEFAULT_ALIGNMENT_OPTIONS
): CaptionCue[] {
  const scriptTokens = parseScriptToTokens(scriptText);
  if (scriptTokens.length === 0) return [];

  if (transcriptChunks.length === 0) {
    return alignScriptToSpeechSegments(
      scriptText,
      speechSegments,
      envelope,
      durationSec,
      options
    );
  }

  const N = scriptTokens.length;
  const M = transcriptChunks.length;
  const scriptNorm = scriptTokens.map((t) => normalizeWordForMatch(t.cleanText));
  const transNorm = transcriptChunks.map((c) => normalizeWordForMatch(c.text));

  // Needleman-Wunsch alignment matrix
  const gapPenalty = -0.35;
  const dp: number[][] = Array.from({ length: N + 1 }, () =>
    Array(M + 1).fill(0)
  );
  const trace: number[][] = Array.from({ length: N + 1 }, () =>
    Array(M + 1).fill(0)
  ); // 1 = diag, 2 = up (skip script word), 3 = left (skip transcript word)

  for (let i = 1; i <= N; i++) {
    dp[i][0] = i * gapPenalty;
    trace[i][0] = 2;
  }
  for (let j = 1; j <= M; j++) {
    dp[0][j] = j * gapPenalty;
    trace[0][j] = 3;
  }

  for (let i = 1; i <= N; i++) {
    for (let j = 1; j <= M; j++) {
      const sim = levenshteinSimilarity(scriptNorm[i - 1], transNorm[j - 1]);
      const matchScore = sim >= 0.45 ? sim * 1.4 - 0.2 : -0.8;

      const diag = dp[i - 1][j - 1] + matchScore;
      const up = dp[i - 1][j] + gapPenalty;
      const left = dp[i][j - 1] + gapPenalty;

      if (diag >= up && diag >= left) {
        dp[i][j] = diag;
        trace[i][j] = 1;
      } else if (up >= left) {
        dp[i][j] = up;
        trace[i][j] = 2;
      } else {
        dp[i][j] = left;
        trace[i][j] = 3;
      }
    }
  }

  // Backtrack matched pairs (scriptIdx -> transcriptIdx)
  const matchedIdx: Array<number | null> = Array(N).fill(null);
  let i = N;
  let j = M;
  while (i > 0 || j > 0) {
    const dir = trace[i][j];
    if (i > 0 && j > 0 && dir === 1) {
      const sim = levenshteinSimilarity(scriptNorm[i - 1], transNorm[j - 1]);
      if (sim >= 0.45) {
        matchedIdx[i - 1] = j - 1;
      }
      i--;
      j--;
    } else if (i > 0 && (j === 0 || dir === 2)) {
      i--;
    } else {
      j--;
    }
  }

  // If fewer than 20% of words matched (e.g. completely different language/script), fall back to DSP
  const matchedCount = matchedIdx.filter((m) => m !== null).length;
  if (matchedCount < Math.max(1, Math.floor(N * 0.2))) {
    return alignScriptToSpeechSegments(
      scriptText,
      speechSegments,
      envelope,
      durationSec,
      options
    );
  }

  // Build WordTiming[] from anchored words + syllable-proportional interpolation for gaps
  const anchoredStarts: Array<number | null> = matchedIdx.map((m) =>
    m !== null ? transcriptChunks[m].start : null
  );
  const anchoredEnds: Array<number | null> = matchedIdx.map((m) =>
    m !== null ? transcriptChunks[m].end : null
  );

  const words: WordTiming[] = Array(N);
  let idx = 0;

  while (idx < N) {
    if (anchoredStarts[idx] !== null && anchoredEnds[idx] !== null) {
      const tok = scriptTokens[idx];
      words[idx] = {
        id: `hyb-w-${idx}`,
        text: tok.text,
        cleanText: tok.cleanText,
        start: anchoredStarts[idx] as number,
        end: anchoredEnds[idx] as number,
        syllables: tok.syllables,
        pauseAfterSec: tok.pauseAfterSec,
        isSentenceEnd: tok.isSentenceEnd,
      };
      idx++;
    } else {
      // Unmatched contiguous span [gapStart..gapEnd]
      const gapStart = idx;
      let gapEnd = idx;
      while (gapEnd + 1 < N && anchoredStarts[gapEnd + 1] === null) {
        gapEnd++;
      }

      const prevEnd =
        gapStart > 0
          ? words[gapStart - 1].end
          : Math.max(0, (transcriptChunks[0]?.start ?? 0.2) - 0.1);
      const nextStart =
        gapEnd + 1 < N
          ? (anchoredStarts[gapEnd + 1] as number)
          : Math.min(
              durationSec,
              (transcriptChunks[M - 1]?.end ?? durationSec - 0.2) + 0.1
            );

      const safeStart = Math.max(0, Math.min(durationSec - 0.1, prevEnd));
      const safeEnd = Math.max(
        safeStart + 0.08 * (gapEnd - gapStart + 1),
        Math.min(durationSec, nextStart)
      );

      let totalSyl = 0;
      for (let k = gapStart; k <= gapEnd; k++) {
        totalSyl += scriptTokens[k].syllables;
      }

      let cursor = safeStart;
      for (let k = gapStart; k <= gapEnd; k++) {
        const tok = scriptTokens[k];
        const share = (tok.syllables / Math.max(1, totalSyl)) * (safeEnd - safeStart);
        const wEnd = k === gapEnd ? safeEnd : Math.min(safeEnd, cursor + share);
        words[k] = {
          id: `hyb-w-${k}`,
          text: tok.text,
          cleanText: tok.cleanText,
          start: Number(cursor.toFixed(3)),
          end: Number(Math.max(cursor + 0.05, wEnd).toFixed(3)),
          syllables: tok.syllables,
          pauseAfterSec: tok.pauseAfterSec,
          isSentenceEnd: tok.isSentenceEnd,
        };
        cursor = wEnd;
      }

      idx = gapEnd + 1;
    }
  }

  // Final monotonic pass so interpolated words never overlap anchored neighbors
  for (let k = 1; k < words.length; k++) {
    const prev = words[k - 1];
    const curr = words[k];
    if (prev.end > curr.start) {
      if (curr.start - prev.start >= 0.05) {
        prev.end = Number(curr.start.toFixed(3));
      } else {
        const minEnd = Math.min(durationSec, prev.start + 0.05);
        prev.end = Number(minEnd.toFixed(3));
        curr.start = prev.end;
        if (curr.end <= curr.start) {
          curr.end = Number(Math.min(durationSec, curr.start + 0.08).toFixed(3));
        }
      }
    }
  }

  return groupWordsIntoCues(
    words,
    options.maxWordsPerCue,
    options.maxCharsPerCue,
    options.globalOffsetSec,
    durationSec
  );
}

/**
 * Zero-download instant fallback: builds editable pre-timed caption slots directly
 * from acoustic speech islands when no script has been typed yet.
 */
export function generateTimedSlotCues(
  speechSegments: SpeechSegment[],
  durationSec: number
): { cues: CaptionCue[]; script: string } {
  if (speechSegments.length === 0) {
    const safeDur = Math.max(2, durationSec);
    const cues: CaptionCue[] = [
      {
        id: 'slot-1',
        index: 1,
        text: 'Type your caption here',
        start: 0.2,
        end: Number(Math.min(safeDur - 0.2, 3.0).toFixed(3)),
        words: [
          {
            id: 'slot-1-w-0',
            text: 'Type your caption here',
            cleanText: 'Type your caption here',
            start: 0.2,
            end: Number(Math.min(safeDur - 0.2, 3.0).toFixed(3)),
            syllables: 5,
            pauseAfterSec: 0,
            isSentenceEnd: true,
          },
        ],
      },
    ];
    return { cues, script: 'Type your caption here' };
  }

  const lines: string[] = [];
  const cues: CaptionCue[] = speechSegments.map((seg, i) => {
    const label = `Caption ${i + 1} — edit spoken text.`;
    lines.push(label);
    return {
      id: `cue-${i + 1}`,
      index: i + 1,
      text: label,
      start: seg.start,
      end: seg.end,
      words: [
        {
          id: `slot-${i}-w-0`,
          text: label,
          cleanText: label,
          start: seg.start,
          end: seg.end,
          syllables: 6,
          pauseAfterSec: 0.34,
          isSentenceEnd: true,
        },
      ],
    };
  });

  return { cues, script: lines.join('\n') };
}
