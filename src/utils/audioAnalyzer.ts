import {
  AlignmentOptions,
  EnvelopeData,
  ProjectMedia,
  SpeechSegment,
} from '../types/caption';
import {
  detectSpeechSegments,
  extractEnvelopeFromSamples,
} from './alignmentEngine';

export const SAMPLE_SCRIPT = `Upload any video clip and paste your narration script.
Our acoustic engine detects every pause and syllable onset.
Zero AI required, just clean deterministic alignment.
Fine-tune on the waveform, style your captions, and export.`;

/**
 * Downsamples mono PCM into fixed-width peak bars for crisp waveform rendering.
 */
export function computeWaveformPeaks(
  samples: Float32Array,
  barCount = 360
): Float32Array {
  const peaks = new Float32Array(barCount);
  if (samples.length === 0) return peaks;

  const blockSize = Math.max(1, Math.floor(samples.length / barCount));
  let maxPeak = 1e-5;

  for (let b = 0; b < barCount; b++) {
    const start = b * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let i = start; i < end; i++) {
      const abs = Math.abs(samples[i]);
      if (abs > peak) peak = abs;
    }
    peaks[b] = peak;
    if (peak > maxPeak) maxPeak = peak;
  }

  for (let b = 0; b < barCount; b++) {
    peaks[b] = peaks[b] / maxPeak;
  }

  return peaks;
}

export function resampleTo16kHz(
  samples: Float32Array,
  sourceRate: number
): Float32Array {
  if (sourceRate === 16000) return samples;
  const targetRate = 16000;
  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = samples[idx] ?? 0;
    const s1 = samples[Math.min(samples.length - 1, idx + 1)] ?? s0;
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

/**
 * Decodes audio track from an uploaded video or audio File using the browser's Web Audio API.
 * Returns null envelope gracefully if the video contains no audio stream.
 */
export async function analyzeMediaAudio(
  file: File,
  options: Pick<AlignmentOptions, 'silenceSensitivity' | 'minPauseGapSec' | 'trimStartSec' | 'trimEndSec'>
): Promise<{
  envelope: EnvelopeData | null;
  speechSegments: SpeechSegment[];
  waveformPeaks: Float32Array;
  pcm16k?: Float32Array;
  durationSec: number;
  audioBuffer?: AudioBuffer;
}> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    const length = audioBuffer.length;
    const channels = audioBuffer.numberOfChannels;
    const mono = new Float32Array(length);

    for (let ch = 0; ch < channels; ch++) {
      const data = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        mono[i] += data[i] / channels;
      }
    }

    const envelope = extractEnvelopeFromSamples(mono, audioBuffer.sampleRate, 10);
    const speechSegments = detectSpeechSegments(envelope, options);
    const waveformPeaks = computeWaveformPeaks(mono, 360);
    const pcm16k = resampleTo16kHz(mono, audioBuffer.sampleRate);

    return {
      envelope,
      speechSegments,
      waveformPeaks,
      pcm16k,
      durationSec: audioBuffer.duration,
      audioBuffer,
    };
  } catch {
    return {
      envelope: null,
      speechSegments: [],
      waveformPeaks: new Float32Array(360),
      durationSec: 0,
    };
  } finally {
    void ctx.close().catch(() => {});
  }
}

/**
 * Probes an HTMLVideoElement for duration and dimensions without blocking UI.
 */
export function readVideoMetadata(
  url: string
): Promise<{ durationSec: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    };

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      cleanup();
      resolve({ durationSec, width, height });
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('Could not decode video metadata in this browser.'));
    };

    video.src = url;
  });
}

/**
 * Encodes mono Float32 PCM samples into a standard RIFF WAVE Blob so the built-in
 * sample project has real playable audio and real waveform DSP data.
 */
function encodeMonoWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Generates a deterministic 16-second sample project with realistic spoken-cadence
 * acoustic bursts matching SAMPLE_SCRIPT, so users can test full DSP alignment immediately.
 */
export function buildSampleProject(
  options: Pick<AlignmentOptions, 'silenceSensitivity' | 'minPauseGapSec' | 'trimStartSec' | 'trimEndSec'>
): { media: ProjectMedia; script: string } {
  const durationSec = 16.0;
  const sampleRate = 22050;
  const totalSamples = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(totalSamples);

  // Subtle ambient room tone
  for (let i = 0; i < totalSamples; i++) {
    samples[i] = Math.sin(i * 0.19) * 0.002 + Math.cos(i * 0.43) * 0.0015;
  }

  // Spoken cadence spans matching the 4 sample script lines
  const phraseSpans = [
    { start: 0.65, end: 3.45, syllables: 14, baseHz: 155 },
    { start: 4.15, end: 7.25, syllables: 16, baseHz: 172 },
    { start: 7.95, end: 11.15, syllables: 15, baseHz: 148 },
    { start: 11.85, end: 15.15, syllables: 15, baseHz: 164 },
  ];

  for (const span of phraseSpans) {
    const sIdx = Math.floor(span.start * sampleRate);
    const eIdx = Math.floor(span.end * sampleRate);
    const spanDur = span.end - span.start;

    for (let i = sIdx; i < eIdx; i++) {
      const localT = (i - sIdx) / sampleRate;
      const progress = localT / spanDur;
      // Smooth phrase onset/decay envelope
      const edgeEnv =
        Math.min(1, localT / 0.08) * Math.min(1, (spanDur - localT) / 0.1);
      // Syllable-rate vocal modulation
      const sylEnv =
        0.35 +
        0.65 * Math.pow(Math.abs(Math.sin(Math.PI * span.syllables * progress)), 0.75);
      // Warm formant-like harmonic stack (pleasant, non-harsh studio tone)
      const f0 = span.baseHz * (1 - 0.08 * progress);
      const wave =
        0.55 * Math.sin(2 * Math.PI * f0 * localT) +
        0.28 * Math.sin(2 * Math.PI * f0 * 2 * localT) +
        0.12 * Math.sin(2 * Math.PI * f0 * 3 * localT);
      samples[i] += 0.28 * edgeEnv * sylEnv * wave;
    }
  }

  const wavBlob = encodeMonoWavBlob(samples, sampleRate);
  const audioUrl = URL.createObjectURL(wavBlob);

  const envelope = extractEnvelopeFromSamples(samples, sampleRate, 10);
  const speechSegments = detectSpeechSegments(envelope, options);
  const waveformPeaks = computeWaveformPeaks(samples, 360);
  const pcm16k = resampleTo16kHz(samples, sampleRate);

  return {
    script: SAMPLE_SCRIPT,
    media: {
      id: 'sample-project',
      name: 'Studio Product Walkthrough (Sample)',
      videoUrl: null,
      audioUrl,
      durationSec,
      width: 1280,
      height: 720,
      isSample: true,
      pcm16k,
      waveformPeaks,
      envelope,
      speechSegments,
    },
  };
}
