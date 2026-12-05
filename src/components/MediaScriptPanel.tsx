import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileAudio,
  FileText,
  Film,
  Hand,
  Mic,
  Sliders,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  AlignmentOptions,
  MAX_VIDEO_DURATION_SEC,
  ProjectMedia,
  SpeechModelId,
} from '../types/caption';
import { formatTimecode } from '../utils/alignmentEngine';

interface MediaScriptPanelProps {
  media: ProjectMedia | null;
  scriptText: string;
  onScriptChange: (text: string) => void;
  options: AlignmentOptions;
  onOptionsChange: (next: AlignmentOptions) => void;
  onUploadVideo: (file: File) => void;
  onUploadAudio: (file: File) => void;
  onLoadSample: () => void;
  onRunAutoAlign: () => void;
  onAutoTranscribe: (modelId: SpeechModelId) => void;
  onGenerateTimedSlots: () => void;
  transcriptionState: {
    status: 'idle' | 'loading' | 'transcribing' | 'error';
    progress: number;
    message?: string;
  };
  isAnalyzing: boolean;
  syncMode: 'auto' | 'tap';
  onSyncModeChange: (mode: 'auto' | 'tap') => void;
  tapMarkers: number[];
  onStampTapMarker: () => void;
  onResetTapMarkers: () => void;
  onApplyTapMarkers: () => void;
  errorMessage: string | null;
}

export const MediaScriptPanel: React.FC<MediaScriptPanelProps> = ({
  media,
  scriptText,
  onScriptChange,
  options,
  onOptionsChange,
  onUploadVideo,
  onUploadAudio,
  onLoadSample,
  onRunAutoAlign,
  onAutoTranscribe,
  onGenerateTimedSlots,
  transcriptionState,
  isAnalyzing,
  syncMode,
  onSyncModeChange,
  tapMarkers,
  onStampTapMarker,
  onResetTapMarkers,
  onApplyTapMarkers,
  errorMessage,
}) => {
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const scriptInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [speechModel, setSpeechModel] = useState<SpeechModelId>('tiny.en');
  const [showAdvancedSync, setShowAdvancedSync] = useState(false);

  const isTranscribing =
    transcriptionState.status === 'loading' ||
    transcriptionState.status === 'transcribing';

  const wordCount = scriptText.trim()
    ? scriptText.trim().split(/\s+/).length
    : 0;
  const estSpeechSec = Math.round((wordCount / 2.5) * 10) / 10;

  const isOverLimit = media ? media.durationSec > MAX_VIDEO_DURATION_SEC : false;
  const effectiveTrimEnd = media
    ? Math.min(
        media.durationSec,
        options.trimEndSec ??
          Math.min(media.durationSec, options.trimStartSec + MAX_VIDEO_DURATION_SEC)
      )
    : 0;

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      onUploadVideo(file);
    } else if (file.type.startsWith('audio/')) {
      onUploadAudio(file);
    }
  };

  const handleScriptFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onScriptChange(text);
    e.target.value = '';
  };

  return (
    <aside className="w-full lg:w-[336px] xl:w-[356px] shrink-0 bg-[#111114] border-b lg:border-b-0 lg:border-r border-[#232329] flex flex-col overflow-y-auto divide-y divide-[#232329]">
      {/* Step 1: Media Source */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-bold tracking-tight text-[#F4F4F5]">
            1. Media Source
          </h2>
          <button
            type="button"
            onClick={onLoadSample}
            className="text-xs font-medium text-[#FF6A1A] hover:text-[#FF8040] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Load Sample
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-lg border border-dashed p-3.5 transition-colors ${
            isDragging
              ? 'border-[#FF6A1A] bg-[#FF6A1A]/14'
              : 'border-[#303038] bg-[#17171B] hover:border-[#40404B]'
          }`}
        >
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*,.mp4,.mov,.webm,.m4v"
            className="hidden"
            aria-label="Upload video file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadVideo(file);
              e.target.value = '';
            }}
          />
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,.wav,.mp3,.m4a,.ogg"
            className="hidden"
            aria-label="Upload separate voiceover audio file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadAudio(file);
              e.target.value = '';
            }}
          />

          {media ? (
            <div className="space-y-3">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#F4F4F5] truncate">
                    {media.name}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#34D399] whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    Ready
                  </span>
                </div>
                <p className="text-[11px] text-[#A1A1AA] font-mono-tabular mt-0.5">
                  {formatTimecode(media.durationSec)} · {media.width}×{media.height} ·{' '}
                  {media.speechSegments.length} spans
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1F1F24] hover:bg-[#27272E] text-[#F4F4F5] border border-[#303038] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5 text-[#A1A1AA]" aria-hidden="true" />
                  Replace Video
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1F1F24] hover:bg-[#27272E] text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#303038] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Optional: upload a separate clean voiceover audio track"
                >
                  <FileAudio className="w-3.5 h-3.5" aria-hidden="true" />
                  + Voiceover
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-2.5 py-1.5">
              <div className="mx-auto w-8 h-8 rounded-lg bg-[#1F1F24] border border-[#303038] flex items-center justify-center text-[#FF6A1A]">
                <Upload className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#F4F4F5]">
                  Drop video here (up to 1:30)
                </p>
                <p className="text-[11px] text-[#71717A] mt-0.5">
                  MP4, MOV, or WebM · Processed locally
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[#FF6A1A] hover:bg-[#FF8040] text-[#09090B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Choose Video
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#1F1F24] hover:bg-[#27272E] text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#303038] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Audio Only
                </button>
              </div>
            </div>
          )}
        </div>

        {isOverLimit && media && (
          <div className="rounded-md bg-[#FBBF24]/10 border border-[#FBBF24]/40 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#FBBF24] font-mono-tabular">
              <span className="inline-flex items-center gap-1 font-medium">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                90s Window
              </span>
              <span>
                {formatTimecode(options.trimStartSec)} –{' '}
                {formatTimecode(effectiveTrimEnd)}
              </span>
            </div>
            <input
              type="range"
              aria-label="90 second alignment window start"
              className="w-full studio-slider"
              min={0}
              max={Math.max(0, media.durationSec - 5)}
              step={0.5}
              value={options.trimStartSec}
              onChange={(e) => {
                const nextStart = Number(e.target.value);
                onOptionsChange({
                  ...options,
                  trimStartSec: nextStart,
                  trimEndSec: Math.min(
                    media.durationSec,
                    nextStart + MAX_VIDEO_DURATION_SEC
                  ),
                });
              }}
            />
          </div>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="flex items-start gap-2 text-xs text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/35 rounded-md px-3 py-2"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </p>
        )}
      </div>

      {/* Step 2: Script & Local Speech Recognition */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="narration-script-input"
            className="font-display text-xs font-bold tracking-tight text-[#F4F4F5]"
          >
            2. Script &amp; Speech
          </label>
          <div className="flex items-center gap-2.5">
            <input
              ref={scriptInputRef}
              type="file"
              accept=".txt,.md,.srt"
              className="hidden"
              aria-label="Import script text file"
              onChange={handleScriptFile}
            />
            <button
              type="button"
              onClick={() => scriptInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Import .txt
            </button>
            <button
              type="button"
              onClick={onGenerateTimedSlots}
              disabled={!media || isTranscribing}
              title="Create editable timed caption slots directly from voice pauses (0 MB)"
              className="text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Timed Slots
            </button>
          </div>
        </div>

        {/* Free In-Browser Whisper Transcription */}
        <div className="rounded-lg bg-[#17171B] border border-[#232329] p-2.5 space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAutoTranscribe(speechModel)}
              disabled={!media?.pcm16k || isTranscribing}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#1F1F24] hover:bg-[#28282F] text-[#F4F4F5] border border-[#303038] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-[#FF6A1A]" aria-hidden="true" />
              {transcriptionState.status === 'loading'
                ? 'Loading Model...'
                : transcriptionState.status === 'transcribing'
                  ? 'Transcribing...'
                  : 'Auto-Transcribe'}
            </button>

            <select
              aria-label="Free local speech model"
              value={speechModel}
              onChange={(e) => setSpeechModel(e.target.value as SpeechModelId)}
              disabled={isTranscribing}
              className="bg-[#09090B] border border-[#303038] rounded-md px-2 py-1.5 text-[11px] text-[#A1A1AA] focus:outline-none focus:border-[#FF6A1A] cursor-pointer"
            >
              <option value="tiny.en">English (~40 MB)</option>
              <option value="base">Multi (~75 MB)</option>
            </select>
          </div>

          {isTranscribing && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#A1A1AA]">
                <span>
                  {transcriptionState.message || 'Preparing local Whisper...'}
                </span>
                <span>{Math.round(transcriptionState.progress)}%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-[#09090B] overflow-hidden">
                <div
                  className="h-full bg-[#FF6A1A] transition-all"
                  style={{ width: `${Math.round(transcriptionState.progress)}%` }}
                />
              </div>
            </div>
          )}

          {transcriptionState.status === 'error' && transcriptionState.message && (
            <p className="flex items-start gap-1.5 text-[11px] text-[#FBBF24] leading-snug">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{transcriptionState.message}</span>
            </p>
          )}
        </div>

        <textarea
          id="narration-script-input"
          rows={5}
          value={scriptText}
          onChange={(e) => onScriptChange(e.target.value)}
          placeholder="Paste your narration script here, or click Auto-Transcribe above to detect spoken words + timestamps locally..."
          className="w-full rounded-lg bg-[#09090B] border border-[#303038] px-3 py-2.5 text-xs leading-relaxed text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FF6A1A] resize-y"
        />

        <div className="flex items-center justify-between text-[11px] text-[#71717A] font-mono-tabular">
          <span>
            {wordCount} words · ~{estSpeechSec}s read
            {media?.transcriptChunks?.length ? ' · Timestamped' : ''}
          </span>
          {scriptText.trim().length > 0 && (
            <button
              type="button"
              onClick={() => onScriptChange('')}
              className="text-[#71717A] hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Step 3: Timing Sync */}
      <div className="p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xs font-bold tracking-tight text-[#F4F4F5] flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#FF6A1A]" aria-hidden="true" />
            3. Timing Sync
          </h2>
          <div className="inline-flex items-center p-0.5 rounded-md bg-[#09090B] border border-[#232329]">
            <button
              type="button"
              onClick={() => onSyncModeChange('auto')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                syncMode === 'auto'
                  ? 'bg-[#1F1F24] text-[#F4F4F5]'
                  : 'text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              Auto DSP
            </button>
            <button
              type="button"
              onClick={() => onSyncModeChange('tap')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                syncMode === 'tap'
                  ? 'bg-[#1F1F24] text-[#F4F4F5]'
                  : 'text-[#71717A] hover:text-[#A1A1AA]'
              }`}
            >
              Tap-to-Sync
            </button>
          </div>
        </div>

        {syncMode === 'auto' ? (
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="words-per-cue" className="text-[#A1A1AA]">
                  Max Words / Caption
                </label>
                <span className="font-mono-tabular text-[#F4F4F5]">
                  {options.maxWordsPerCue} words
                </span>
              </div>
              <input
                id="words-per-cue"
                type="range"
                min={1}
                max={8}
                step={1}
                value={options.maxWordsPerCue}
                onChange={(e) =>
                  onOptionsChange({
                    ...options,
                    maxWordsPerCue: Number(e.target.value),
                  })
                }
                className="w-full studio-slider"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowAdvancedSync((s) => !s)}
              className="w-full flex items-center justify-between text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] py-1 cursor-pointer"
            >
              <span>Acoustic Sensitivity &amp; Offset</span>
              {showAdvancedSync ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {showAdvancedSync && (
              <div className="space-y-3 pt-1">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="silence-sens" className="text-[#A1A1AA]">
                      Pause Sensitivity
                    </label>
                    <span className="font-mono-tabular text-[#F4F4F5]">
                      {Math.round(options.silenceSensitivity * 100)}%
                    </span>
                  </div>
                  <input
                    id="silence-sens"
                    type="range"
                    min={0.1}
                    max={0.85}
                    step={0.05}
                    value={options.silenceSensitivity}
                    onChange={(e) =>
                      onOptionsChange({
                        ...options,
                        silenceSensitivity: Number(e.target.value),
                      })
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <label htmlFor="global-offset" className="text-[#A1A1AA]">
                      Global Timing Offset
                    </label>
                    <span className="font-mono-tabular text-[#F4F4F5]">
                      {options.globalOffsetSec >= 0 ? '+' : ''}
                      {Math.round(options.globalOffsetSec * 1000)} ms
                    </span>
                  </div>
                  <input
                    id="global-offset"
                    type="range"
                    min={-1.0}
                    max={1.0}
                    step={0.05}
                    value={options.globalOffsetSec}
                    onChange={(e) =>
                      onOptionsChange({
                        ...options,
                        globalOffsetSec: Number(e.target.value),
                      })
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onRunAutoAlign}
              disabled={!media || !scriptText.trim() || isAnalyzing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#FF6A1A] hover:bg-[#FF8040] disabled:bg-[#17171B] disabled:text-[#71717A] disabled:border disabled:border-[#232329] disabled:cursor-not-allowed text-[#09090B] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
              {isAnalyzing ? 'Analyzing Audio...' : 'Align Captions'}
            </button>
          </div>
        ) : (
          <div className="space-y-3 rounded-lg bg-[#17171B] border border-[#232329] p-3">
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Play video and press{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[#09090B] border border-[#303038] font-mono-tabular text-[10px] text-[#F4F4F5]">
                M
              </kbd>{' '}
              or click <strong className="text-[#F4F4F5]">Stamp Cue</strong> at
              each phrase start.
            </p>
            <div className="flex items-center justify-between text-xs font-mono-tabular text-[#A1A1AA]">
              <span>Stamps: {tapMarkers.length}</span>
              {tapMarkers.length > 0 && (
                <button
                  type="button"
                  onClick={onResetTapMarkers}
                  className="text-[#A1A1AA] hover:text-[#F4F4F5] underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onStampTapMarker}
                disabled={!media}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-[#1F1F24] hover:bg-[#27272E] text-[#F4F4F5] border border-[#303038] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Hand className="w-3.5 h-3.5 text-[#FF6A1A]" aria-hidden="true" />
                Stamp Cue
              </button>
              <button
                type="button"
                onClick={onApplyTapMarkers}
                disabled={!media || !scriptText.trim() || tapMarkers.length === 0}
                className="px-3 py-2 rounded-md text-xs font-semibold bg-[#FF6A1A] hover:bg-[#FF8040] text-[#09090B] disabled:bg-[#17171B] disabled:text-[#71717A] disabled:border disabled:border-[#232329] cursor-pointer whitespace-nowrap"
              >
                Build Cues
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
