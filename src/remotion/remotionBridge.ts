import { Caption, TikTokPage, createTikTokStyleCaptions } from '@remotion/captions';
import {
  AnimationTempo,
  AspectRatioMode,
  CaptionCue,
  EnvelopeData,
  ExportResolution,
} from '../types/caption';

export function getSpringConfig(tempo: AnimationTempo): {
  damping: number;
  stiffness: number;
  mass: number;
} {
  switch (tempo) {
    case 'bouncy':
      return { damping: 10, stiffness: 220, mass: 0.7 };
    case 'smooth':
      return { damping: 22, stiffness: 120, mass: 0.9 };
    case 'snappy':
    default:
      return { damping: 16, stiffness: 260, mass: 0.65 };
  }
}

/**
 * Converts Cadence CaptionCue[] (with word-level timings) into Remotion's
 * standardized `@remotion/captions` Caption[] format.
 */
export function cuesToRemotionCaptions(cues: CaptionCue[]): Caption[] {
  const result: Caption[] = [];

  for (const cue of cues) {
    if (cue.words.length === 0) {
      const startMs = Math.max(0, Math.round(cue.start * 1000));
      const endMs = Math.max(startMs + 80, Math.round(cue.end * 1000));
      result.push({
        text: cue.text.trim(),
        startMs,
        endMs,
        timestampMs: startMs,
        confidence: 1,
      });
      continue;
    }

    cue.words.forEach((word, idx) => {
      const startMs = Math.max(0, Math.round(word.start * 1000));
      const endMs = Math.max(startMs + 40, Math.round(word.end * 1000));
      result.push({
        text: idx === 0 ? word.text : ` ${word.text}`,
        startMs,
        endMs,
        timestampMs: startMs,
        confidence: 1,
      });
    });
  }

  return result;
}

/**
 * Uses `@remotion/captions`'s `createTikTokStyleCaptions` to group spoken words
 * into kinetic pages, respecting natural silence breaks and combine window.
 */
export function buildRemotionPages(
  cues: CaptionCue[],
  combineTokensWithinMilliseconds = 1200
): TikTokPage[] {
  if (cues.length === 0) return [];
  const captions = cuesToRemotionCaptions(cues);
  if (captions.length === 0) return [];

  const { pages } = createTikTokStyleCaptions({
    captions,
    combineTokensWithinMilliseconds: Math.max(
      250,
      combineTokensWithinMilliseconds
    ),
    breakOnSilenceAfterMilliseconds: 450,
  });

  return pages;
}

/**
 * Resolves exact even-numbered output dimensions for both live Remotion Player
 * preview and high-quality video export (`720p`, `1080p`, or `source`).
 */
export function getExportDimensions(
  sourceWidth: number,
  sourceHeight: number,
  aspectMode: AspectRatioMode,
  resolution: ExportResolution = '720p'
): { width: number; height: number } {
  const safeW = Math.max(320, sourceWidth || 1280);
  const safeH = Math.max(320, sourceHeight || 720);

  const shortSideTarget =
    resolution === '1080p' ? 1080 : resolution === '720p' ? 720 : 0;

  let width: number;
  let height: number;

  if (aspectMode === '16:9') {
    height = shortSideTarget || 720;
    width = Math.round((height * 16) / 9);
  } else if (aspectMode === '9:16') {
    width = shortSideTarget || 720;
    height = Math.round((width * 16) / 9);
  } else if (aspectMode === '1:1') {
    const side = shortSideTarget || 1080;
    width = side;
    height = side;
  } else {
    // original aspect ratio
    if (resolution === 'source') {
      const cap = Math.min(1, 1920 / Math.max(safeW, safeH));
      width = Math.round(safeW * cap);
      height = Math.round(safeH * cap);
    } else {
      const minSide = Math.min(safeW, safeH);
      const scale = shortSideTarget / minSide;
      const cappedScale = Math.min(scale, 1920 / Math.max(safeW, safeH));
      width = Math.round(safeW * cappedScale);
      height = Math.round(safeH * cappedScale);
    }
  }

  // Ensure even pixel dimensions for hardware/WebM/H.264 encoders
  const evenW = Math.max(320, width % 2 === 0 ? width : width + 1);
  const evenH = Math.max(320, height % 2 === 0 ? height : height + 1);
  return { width: evenW, height: evenH };
}

/**
 * Samples normalized RMS energy bars around `timeSec` from the analyzed audio
 * envelope (used by both the Remotion Audio Spectrum layer and Canvas exporter).
 */
export function sampleEnvelopeEnergy(
  envelope: EnvelopeData | null | undefined,
  timeSec: number,
  barCount = 18
): number[] {
  const bars: number[] = new Array(barCount).fill(0.12);
  if (!envelope || envelope.rms.length === 0) {
    // Subtle fallback pulse curve when no envelope is present
    for (let i = 0; i < barCount; i++) {
      bars[i] = 0.14 + 0.16 * Math.abs(Math.sin(timeSec * 4 + i * 0.45));
    }
    return bars;
  }

  const centerIdx = Math.floor(timeSec / envelope.frameDurationSec);
  const peakRef = Math.max(0.05, envelope.peakRms || 0.25);
  const half = Math.floor(barCount / 2);

  for (let i = 0; i < barCount; i++) {
    const offset = (i - half) * 2;
    const idx = Math.max(
      0,
      Math.min(envelope.rms.length - 1, centerIdx + offset)
    );
    const val = envelope.rms[idx] / peakRef;
    bars[i] = Math.max(0.08, Math.min(1, val * 1.15));
  }

  return bars;
}
