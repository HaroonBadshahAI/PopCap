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
  | 'kinetic-pop'
  | 'minimal-box';

export type CaptionMotionId = 'none' | 'fade-up' | 'word-pop' | 'slide-in';

export type CaptionFontFamily =
  | 'Plus Jakarta Sans'
  | 'Outfit'
  | 'Oswald'
  | 'Lora';

export interface CaptionStyleConfig {
  preset: CaptionPresetId;
  fontFamily: CaptionFontFamily;
  fontSize: number; // Base px at 720p height
  fontWeight: 500 | 600 | 700;
  position: 'bottom' | 'center' | 'top';
  marginY: number; // percentage from edge (4..30)
  textColor: string;
  highlightColor: string;
  bgColor: string;
  bgOpacity: number; // 0..0.95
  strokeWidth: number; // 0..6
  motion: CaptionMotionId;
  uppercase: boolean;
}

export type AspectRatioMode = 'original' | '16:9' | '9:16' | '1:1';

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
