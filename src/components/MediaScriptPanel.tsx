import React, { useRef, useState } from 'react';
import {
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
        options.trimEndSec ?? Math.min(media.durationSec, options.trimStartSec + MAX_VIDEO_DURATION_SEC)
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
    <aside className="w-full lg:w-[340px] xl:w-[360px] shrink-0 bg-[#11141B] border-b lg:border-b-0 lg:border-r border-[#222733] flex flex-col overflow-y-auto">
      {/* Section 1: Media Source */}
      <div className="p-4 border-b border-[#1E232E] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-100">
            1. Video &amp; Voiceover
          </h2>
          <button
            type="button"
            onClick={onLoadSample}
            className="text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-500 rounded"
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
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-[#2B3242] bg-[#151922] hover:border-[#3A4357]'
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
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-100 truncate">
                    {media.name}
                  </p>
                  <p className="text-[11px] text-zinc-400 font-mono-tabular mt-0.5">
                    {formatTimecode(media.durationSec)} · {media.width}×{media.height} ·{' '}
                    {media.speechSegments.length} speech spans
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1D222E] hover:bg-[#252C3B] text-zinc-200 border border-[#2E3647] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  Replace Video
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1D222E] hover:bg-[#252C3B] text-zinc-300 border border-[#2E3647] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Optional: upload a clean separate voiceover track for higher alignment precision"
                >
                  <FileAudio className="w-3.5 h-3.5" aria-hidden="true" />
                  + Voiceover
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-2.5 py-2">
              <div className="mx-auto w-9 h-9 rounded-lg bg-[#1D222E] border border-[#2B3242] flex items-center justify-center text-zinc-300">
                <Upload className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-zinc-200">
                  Drop any video here (up to 1:30)
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  MP4, MOV, or WebM · Processed locally in browser
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Choose Video
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-[#1D222E] hover:bg-[#252C3B] text-zinc-300 border border-[#2E3647] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Audio Only
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 90-second window selector if uploaded video exceeds 90s */}
        {isOverLimit && media && (
          <div className="rounded-md bg-amber-950/30 border border-amber-800/50 p-2.5 space-y-2">
            <p className="text-[11px] text-amber-200 leading-relaxed">
              Video is {formatTimecode(media.durationSec)}. Select up to a{' '}
              <span className="font-mono-tabular font-semibold">01:30.00</span>{' '}
              alignment window:
            </p>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-amber-300 font-mono-tabular">
                <span>Start: {formatTimecode(options.trimStartSec)}</span>
                <span>End: {formatTimecode(effectiveTrimEnd)}</span>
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
          </div>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="text-xs text-red-400 bg-red-950/30 border border-red-900/50 rounded-md px-3 py-2"
          >
            {errorMessage}
          </p>
        )}
      </div>

      {/* Section 2: Narration Script */}
      <div className="p-4 border-b border-[#1E232E] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="narration-script-input"
            className="text-sm font-semibold text-zinc-100"
          >
            2. Narration Script
          </label>
          <div className="flex items-center gap-3">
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
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Import .txt
            </button>
          </div>
        </div>

        {/* Free In-Browser Voiceover Transcription (No Script Needed) */}
        <div className="rounded-lg bg-[#151922] border border-[#242B3A] p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-zinc-200">
              No script? Auto-transcribe audio
            </span>
            <select
              aria-label="Free local speech model"
              value={speechModel}
              onChange={(e) => setSpeechModel(e.target.value as SpeechModelId)}
              disabled={isTranscribing}
              className="bg-[#0C0E14] border border-[#272E3E] rounded px-1.5 py-0.5 text-[11px] text-zinc-300 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="tiny.en">English (~40 MB)</option>
              <option value="base">Multilingual (~75 MB)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAutoTranscribe(speechModel)}
              disabled={!media?.pcm16k || isTranscribing}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#1E2534] hover:bg-[#273044] text-zinc-100 border border-[#313B50] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              {transcriptionState.status === 'loading'
                ? 'Loading Model...'
                : transcriptionState.status === 'transcribing'
                  ? 'Transcribing...'
                  : 'Auto-Transcribe'}
            </button>

            <button
              type="button"
              onClick={onGenerateTimedSlots}
              disabled={!media || isTranscribing}
              title="Create editable pre-timed caption slots directly from voice pauses (0 MB download)"
              className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#181C26] hover:bg-[#212735] text-zinc-300 border border-[#2B3242] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Timed Slots
            </button>
          </div>

          {isTranscribing && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular text-zinc-400">
                <span>{transcriptionState.message || 'Preparing local Whisper...'}</span>
                <span>{Math.round(transcriptionState.progress)}%</span>
              </div>
              <div className="h-1 w-full rounded-full bg-[#0C0E14] overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${Math.round(transcriptionState.progress)}%` }}
                />
              </div>
            </div>
          )}

          {transcriptionState.status === 'error' && transcriptionState.message && (
            <p className="text-[11px] text-amber-300 leading-snug">
              {transcriptionState.message}
            </p>
          )}

          <p className="text-[10px] text-zinc-500 leading-snug">
            Runs free in your browser (no API key or server). Review and fix any
            misheard words below.
          </p>
        </div>

        <textarea
          id="narration-script-input"
          rows={5}
          value={scriptText}
          onChange={(e) => onScriptChange(e.target.value)}
          placeholder="Paste your narration script here, or click Auto-Transcribe above to extract draft text + exact timestamps from your video..."
          className="w-full rounded-lg bg-[#0C0E14] border border-[#252B38] px-3 py-2.5 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 resize-y"
        />

        <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono-tabular">
          <span>
            {wordCount} words · ~{estSpeechSec}s read
            {media?.transcriptChunks?.length ? ' · Speech timestamps ready' : ''}
          </span>
          {scriptText.trim().length > 0 && (
            <button
              type="button"
              onClick={() => onScriptChange('')}
              className="text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Section 3: Deterministic Alignment Controls */}
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
            3. Timing Alignment
          </h2>
          <div className="inline-flex items-center p-0.5 rounded-md bg-[#0C0E14] border border-[#222733]">
            <button
              type="button"
              onClick={() => onSyncModeChange('auto')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                syncMode === 'auto'
                  ? 'bg-[#1E2432] text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Auto DSP
            </button>
            <button
              type="button"
              onClick={() => onSyncModeChange('tap')}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                syncMode === 'tap'
                  ? 'bg-[#1E2432] text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Tap-to-Sync
            </button>
          </div>
        </div>

        {syncMode === 'auto' ? (
          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="silence-sens" className="text-zinc-300">
                  Pause Sensitivity
                </label>
                <span className="font-mono-tabular text-zinc-400">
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
                <label htmlFor="words-per-cue" className="text-zinc-300">
                  Max Words / Caption
                </label>
                <span className="font-mono-tabular text-zinc-400">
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

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <label htmlFor="global-offset" className="text-zinc-300">
                  Global Timing Offset
                </label>
                <span className="font-mono-tabular text-zinc-400">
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

            <button
              type="button"
              onClick={onRunAutoAlign}
              disabled={!media || !scriptText.trim() || isAnalyzing}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
            >
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
              {isAnalyzing ? 'Analyzing Audio...' : 'Align Captions'}
            </button>
          </div>
        ) : (
          <div className="space-y-3 rounded-lg bg-[#151922] border border-[#242B3A] p-3">
            <p className="text-xs text-zinc-300 leading-relaxed">
              Play your video and click{' '}
              <span className="font-semibold text-zinc-100">Stamp Cue</span> (or
              press <kbd className="px-1.5 py-0.5 rounded bg-[#0C0E14] border border-[#2B3242] font-mono-tabular text-[10px]">M</kbd>)
              right as each spoken phrase starts.
            </p>
            <div className="flex items-center justify-between text-xs font-mono-tabular text-zinc-400">
              <span>Stamps recorded: {tapMarkers.length}</span>
              {tapMarkers.length > 0 && (
                <button
                  type="button"
                  onClick={onResetTapMarkers}
                  className="text-zinc-400 hover:text-zinc-200 underline cursor-pointer"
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
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-[#1E2432] hover:bg-[#272F40] text-zinc-100 border border-[#323B4E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Hand className="w-3.5 h-3.5" aria-hidden="true" />
                Stamp Cue
              </button>
              <button
                type="button"
                onClick={onApplyTapMarkers}
                disabled={!media || !scriptText.trim() || tapMarkers.length === 0}
                className="px-3 py-2 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white disabled:bg-zinc-800 disabled:text-zinc-500 cursor-pointer whitespace-nowrap"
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
