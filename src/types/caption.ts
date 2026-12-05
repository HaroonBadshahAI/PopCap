export const MAX_VIDEO_DURATION_SEC = 90;

export interface WordTiming {
  id: string;
  text: string;
  cleanText: string;
  start: number;
  end: number;
  syllables: number;
  pauseAfterSec: number;
  isSentenceEnd: boolean;
}

export interface CaptionCue {
  id: string;
  index: number;
  text: string;
  start: number;
  end: number;
  words: WordTiming[];
}

export interface SpeechSegment {
  id: number;
  start: number;
  end: number;
  peakEnergy: number;
  meanEnergy: number;
  onsetTimes: number[];
}

export interface EnvelopeData {
  frameDurationSec: number;
  rms: Float32Array;
  flux: Float32Array;
  noiseFloor: number;
  peakRms: number;
  durationSec: number;
}

export interface AlignmentOptions {
  silenceSensitivity: number; // 0.1 (low threshold, catches quiet speech) to 0.9 (high threshold, splits aggressively)
  minPauseGapSec: number; // minimum silence duration to split speech islands
  maxWordsPerCue: number;
  maxCharsPerCue: number;
  globalOffsetSec: number;
  trimStartSec: number;
  trimEndSec?: number;
}

export type CaptionPresetId =
  | 'simple'
  | 'lower-third'
  | 'word-highlight'
  | 'tiktok-bounce'
  | 'kinetic-pop'
  | 'typewriter-glow'
  | 'broadcast-bar';

export type CaptionMotionId =
  | 'none'
  | 'spring-pop'
  | 'fade-up'
  | 'word-pop'
  | 'slide-in'
  | 'blur-reveal'
  | 'scale-bounce';

export type AnimationTempo = 'snappy' | 'smooth' | 'bouncy';

export type CaptionFontFamily =
  | 'InterDisplay'
  | 'Plus Jakarta Sans'
  | 'Outfit'
  | 'Oswald'
  | 'Lora';

export interface CaptionStyleConfig {
  preset: CaptionPresetId;
  fontFamily: CaptionFontFamily;
  fontSize: number; // Base px at 720p height
  fontWeight: 500 | 600 | 700 | 800;
  position: 'bottom' | 'center' | 'top';
  marginY: number; // percentage from edge (4..30)
  textColor: string;
  highlightColor: string;
  highlightBoxColor: string;
  useHighlightPill: boolean;
  bgColor: string;
  bgOpacity: number; // 0..0.95
  strokeWidth: number; // 0..6
  motion: CaptionMotionId;
  tempo: AnimationTempo;
  uppercase: boolean;
  showProgressBar: boolean;
  showAudioBars: boolean;
  combineTokensMs: number;
}

export type AspectRatioMode = 'original' | '16:9' | '9:16' | '1:1';

export type ExportResolution = '720p' | '1080p' | 'source';
export type ExportFps = 30 | 60;
export type ExportBitrateMbps = 4 | 8 | 14;
export type ExportContainerFormat = 'webm' | 'mp4';

export interface ExportQualityConfig {
  resolution: ExportResolution;
  fps: ExportFps;
  bitrateMbps: ExportBitrateMbps;
  format: ExportContainerFormat;
}

export type SpeechModelId = 'tiny.en' | 'base';

export interface TranscriptChunk {
  text: string;
  start: number;
  end: number;
}

export interface ProjectMedia {
  id: string;
  name: string;
  videoUrl: string | null;
  audioUrl: string | null;
  durationSec: number;
  width: number;
  height: number;
  isSample: boolean;
  sampleAudioBuffer?: AudioBuffer;
  pcm16k?: Float32Array;
  waveformPeaks: Float32Array;
  envelope: EnvelopeData | null;
  speechSegments: SpeechSegment[];
  transcriptChunks?: TranscriptChunk[];
}
