import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import {
  AlignmentOptions,
  AspectRatioMode,
  CaptionCue,
  CaptionPresetId,
  CaptionStyleConfig,
  ExportFps,
  MAX_VIDEO_DURATION_SEC,
  ProjectMedia,
  SpeechModelId,
} from './types/caption';
import {
  DEFAULT_ALIGNMENT_OPTIONS,
  alignScriptToSpeechSegments,
  buildCuesFromTapMarkers,
  deleteCue,
  detectSpeechSegments,
  mergeCueWithNext,
  nudgeCue,
  recomputeCueWords,
  shiftAllCues,
  splitCue,
  updateCueText,
} from './utils/alignmentEngine';
import {
  analyzeMediaAudio,
  buildSampleProject,
  readVideoMetadata,
} from './utils/audioAnalyzer';
import {
  RawWhisperChunk,
  buildCuesFromTranscript,
  formatChunksToScript,
  generateTimedSlotCues,
  normalizeWhisperChunks,
  reconcileTranscriptWithScript,
} from './utils/transcriptReconciler';
import { STYLE_PRESETS } from './utils/captionPresets';
import { HeaderBar, InfoModalTab } from './components/HeaderBar';
import { MediaScriptPanel } from './components/MediaScriptPanel';
import { VideoStage } from './components/VideoStage';
import { WaveformTimeline } from './components/WaveformTimeline';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal } from './components/ExportModal';
import { InfoModal } from './components/InfoModal';
import { LandingPage } from './components/LandingPage';

function getInitialViewMode(): 'landing' | 'studio' {
  if (typeof window === 'undefined') return 'landing';
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1' || params.get('studio') === '1'
    ? 'studio'
    : 'landing';
}

export default function App() {
  const [viewMode, setViewMode] = useState<'landing' | 'studio'>(
    getInitialViewMode
  );
  const [media, setMedia] = useState<ProjectMedia | null>(null);
  const [scriptText, setScriptText] = useState('');
  const [options, setOptions] = useState<AlignmentOptions>(
    DEFAULT_ALIGNMENT_OPTIONS
  );
  const [cues, setCues] = useState<CaptionCue[]>([]);
  const [selectedCueId, setSelectedCueId] = useState<string | null>(null);
  const [styleConfig, setStyleConfig] = useState<CaptionStyleConfig>(
    STYLE_PRESETS.simple.config
  );
  const [aspectMode, setAspectMode] = useState<AspectRatioMode>('original');
  const [showSafeZone, setShowSafeZone] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{
    timeSec: number;
    seq: number;
  }>({ timeSec: 0, seq: 0 });
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isLooping, setIsLooping] = useState(false);
  const [previewFps, setPreviewFps] = useState<ExportFps>(30);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [syncMode, setSyncMode] = useState<'auto' | 'tap'>('auto');
  const [tapMarkers, setTapMarkers] = useState<number[]>([]);
  const [transcriptionState, setTranscriptionState] = useState<{
    status: 'idle' | 'loading' | 'transcribing' | 'error';
    progress: number;
    message?: string;
  }>({ status: 'idle', progress: 0 });

  const [infoModal, setInfoModal] = useState<InfoModalTab>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  const workerRef = useRef<Worker | null>(null);

  const urlsRef = useRef<{ videoUrl?: string | null; audioUrl?: string | null }>(
    {}
  );

  const revokePreviousUrls = useCallback((keepVideo = false) => {
    if (!keepVideo && urlsRef.current.videoUrl) {
      URL.revokeObjectURL(urlsRef.current.videoUrl);
      urlsRef.current.videoUrl = null;
    }
    if (urlsRef.current.audioUrl) {
      URL.revokeObjectURL(urlsRef.current.audioUrl);
      urlsRef.current.audioUrl = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokePreviousUrls(false);
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [revokePreviousUrls]);

  const runAlignment = useCallback(
    (
      targetMedia: ProjectMedia | null,
      text: string,
      opts: AlignmentOptions
    ) => {
      if (!targetMedia || !text.trim()) {
        setCues([]);
        setSelectedCueId(null);
        return;
      }

      const islands = targetMedia.envelope
        ? detectSpeechSegments(targetMedia.envelope, opts)
        : [];

      const updatedMedia: ProjectMedia = {
        ...targetMedia,
        speechSegments: islands,
      };
      setMedia(updatedMedia);

      const aligned =
        targetMedia.transcriptChunks && targetMedia.transcriptChunks.length > 0
          ? reconcileTranscriptWithScript(
              targetMedia.transcriptChunks,
              text,
              islands,
              targetMedia.envelope,
              targetMedia.durationSec,
              opts
            )
          : alignScriptToSpeechSegments(
              text,
              islands,
              targetMedia.envelope,
              targetMedia.durationSec,
              opts
            );
      setCues(aligned);
      setSelectedCueId(aligned[0]?.id ?? null);
    },
    []
  );

  const handleLoadSample = useCallback(() => {
    setErrorMessage(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setSeekRequest((prev) => ({ timeSec: 0, seq: prev.seq + 1 }));
    revokePreviousUrls(false);

    const { media: sampleMedia, script } = buildSampleProject(options);
    urlsRef.current.audioUrl = sampleMedia.audioUrl;

    setMedia(sampleMedia);
    setScriptText(script);
    setSyncMode('auto');
    setTapMarkers([]);

    const aligned = alignScriptToSpeechSegments(
      script,
      sampleMedia.speechSegments,
      sampleMedia.envelope,
      sampleMedia.durationSec,
      options
    );
    setCues(aligned);
    setSelectedCueId(aligned[0]?.id ?? null);
  }, [options, revokePreviousUrls]);

  const handleOpenStudio = useCallback(
    (launchOpts?: { loadSample?: boolean; presetId?: CaptionPresetId }) => {
      if (launchOpts?.presetId) {
        setStyleConfig(STYLE_PRESETS[launchOpts.presetId].config);
      }
      if (launchOpts?.loadSample && !media) {
        handleLoadSample();
      }
      setViewMode('studio');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    },
    [handleLoadSample, media]
  );

  const handleUploadVideo = useCallback(
    async (file: File) => {
      setErrorMessage(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setSeekRequest((prev) => ({ timeSec: 0, seq: prev.seq + 1 }));
      setIsAnalyzing(true);

      const videoUrl = URL.createObjectURL(file);
      try {
        const meta = await readVideoMetadata(videoUrl);
        revokePreviousUrls(false);
        urlsRef.current.videoUrl = videoUrl;

        const nextTrimEnd =
          meta.durationSec > MAX_VIDEO_DURATION_SEC
            ? MAX_VIDEO_DURATION_SEC
            : meta.durationSec;
        const nextOpts: AlignmentOptions = {
          ...options,
          trimStartSec: 0,
          trimEndSec: nextTrimEnd,
        };
        setOptions(nextOpts);

        const audioAnalysis = await analyzeMediaAudio(file, nextOpts);
        const durationSec = meta.durationSec || audioAnalysis.durationSec || 10;

        const newMedia: ProjectMedia = {
          id: `vid-${Date.now()}`,
          name: file.name,
          videoUrl,
          audioUrl: null,
          durationSec,
          width: meta.width,
          height: meta.height,
          isSample: false,
          pcm16k: audioAnalysis.pcm16k,
          waveformPeaks: audioAnalysis.waveformPeaks,
          envelope: audioAnalysis.envelope,
          speechSegments: audioAnalysis.speechSegments,
        };

        setMedia(newMedia);
        setTranscriptionState({ status: 'idle', progress: 0 });

        if (scriptText.trim()) {
          const aligned = alignScriptToSpeechSegments(
            scriptText,
            newMedia.speechSegments,
            newMedia.envelope,
            newMedia.durationSec,
            nextOpts
          );
          setCues(aligned);
          setSelectedCueId(aligned[0]?.id ?? null);
        }
      } catch (err) {
        URL.revokeObjectURL(videoUrl);
        setErrorMessage(
          (err as Error).message ||
            'Could not read this video file. Try MP4, WebM, or MOV.'
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [options, revokePreviousUrls, scriptText]
  );

  const handleUploadAudio = useCallback(
    async (file: File) => {
      setErrorMessage(null);
      setIsPlaying(false);
      setCurrentTime(0);
      setSeekRequest((prev) => ({ timeSec: 0, seq: prev.seq + 1 }));
      setIsAnalyzing(true);

      const audioUrl = URL.createObjectURL(file);
      try {
        const audioAnalysis = await analyzeMediaAudio(file, options);
        if (!audioAnalysis.envelope) {
          throw new Error('Could not decode audio stream from this file.');
        }

        if (urlsRef.current.audioUrl) {
          URL.revokeObjectURL(urlsRef.current.audioUrl);
        }
        urlsRef.current.audioUrl = audioUrl;

        const newMedia: ProjectMedia =
          media && !media.isSample
            ? {
                ...media,
                audioUrl,
                pcm16k: audioAnalysis.pcm16k,
                waveformPeaks: audioAnalysis.waveformPeaks,
                envelope: audioAnalysis.envelope,
                speechSegments: audioAnalysis.speechSegments,
                transcriptChunks: undefined,
              }
            : {
                id: `aud-${Date.now()}`,
                name: file.name,
                videoUrl: null,
                audioUrl,
                durationSec: audioAnalysis.durationSec,
                width: 1280,
                height: 720,
                isSample: false,
                pcm16k: audioAnalysis.pcm16k,
                waveformPeaks: audioAnalysis.waveformPeaks,
                envelope: audioAnalysis.envelope,
                speechSegments: audioAnalysis.speechSegments,
              };

        setMedia(newMedia);
        setTranscriptionState({ status: 'idle', progress: 0 });

        if (scriptText.trim()) {
          const aligned = alignScriptToSpeechSegments(
            scriptText,
            newMedia.speechSegments,
            newMedia.envelope,
            newMedia.durationSec,
            options
          );
          setCues(aligned);
          setSelectedCueId(aligned[0]?.id ?? null);
        }
      } catch (err) {
        URL.revokeObjectURL(audioUrl);
        setErrorMessage(
          (err as Error).message || 'Could not analyze uploaded audio file.'
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [media, options, scriptText]
  );

  const handleOptionsChange = useCallback(
    (nextOpts: AlignmentOptions) => {
      setOptions(nextOpts);
      if (media && scriptText.trim() && syncMode === 'auto') {
        runAlignment(media, scriptText, nextOpts);
      }
    },
    [media, runAlignment, scriptText, syncMode]
  );

  const handleGenerateTimedSlots = useCallback(() => {
    if (!media) return;
    const islands = media.envelope
      ? detectSpeechSegments(media.envelope, options)
      : media.speechSegments;
    const { cues: slotCues, script } = generateTimedSlotCues(
      islands,
      media.durationSec
    );
    setScriptText(script);
    setCues(slotCues);
    setSelectedCueId(slotCues[0]?.id ?? null);
    setTranscriptionState({ status: 'idle', progress: 0 });
  }, [media, options]);

  const handleAutoTranscribe = useCallback(
    (modelId: SpeechModelId) => {
      if (!media?.pcm16k) {
        setTranscriptionState({
          status: 'error',
          progress: 0,
          message: 'No audio stream found in this video to transcribe.',
        });
        return;
      }

      if (!workerRef.current) {
        workerRef.current = new Worker(
          new URL('./workers/whisperWorker.ts', import.meta.url),
          { type: 'module' }
        );
      }

      const trimStart = Math.max(0, options.trimStartSec || 0);
      const trimEnd = Math.min(
        media.durationSec,
        options.trimEndSec ??
          Math.min(media.durationSec, trimStart + MAX_VIDEO_DURATION_SEC)
      );
      const sIdx = Math.floor(trimStart * 16000);
      const eIdx = Math.min(media.pcm16k.length, Math.ceil(trimEnd * 16000));
      const slice = media.pcm16k.slice(sIdx, eIdx);

      setTranscriptionState({
        status: 'loading',
        progress: 5,
        message: 'Loading free local Whisper model...',
      });

      const worker = workerRef.current;
      worker.onmessage = (
        ev: MessageEvent<{
          type: 'progress' | 'result' | 'error';
          status?: string;
          progress?: number;
          text?: string;
          chunks?: RawWhisperChunk[];
          message?: string;
        }>
      ) => {
        const msg = ev.data;
        if (msg.type === 'progress') {
          setTranscriptionState({
            status: msg.status === 'transcribing' ? 'transcribing' : 'loading',
            progress: msg.progress ?? 15,
            message:
              msg.status === 'transcribing'
                ? 'Transcribing speech in browser...'
                : 'Downloading speech weights (cached locally)...',
          });
        } else if (msg.type === 'result') {
          const normalized = normalizeWhisperChunks(
            msg.chunks || [],
            media.durationSec,
            trimStart
          );

          const updatedMedia: ProjectMedia = {
            ...media,
            transcriptChunks: normalized,
          };
          setMedia(updatedMedia);
          setTranscriptionState({ status: 'idle', progress: 100 });

          if (normalized.length > 0) {
            if (!scriptText.trim()) {
              const draftScript = formatChunksToScript(normalized);
              setScriptText(draftScript);
              const builtCues = buildCuesFromTranscript(
                normalized,
                options,
                media.durationSec
              );
              setCues(builtCues);
              setSelectedCueId(builtCues[0]?.id ?? null);
            } else {
              const hybridCues = reconcileTranscriptWithScript(
                normalized,
                scriptText,
                media.speechSegments,
                media.envelope,
                media.durationSec,
                options
              );
              setCues(hybridCues);
              setSelectedCueId(hybridCues[0]?.id ?? null);
            }
          } else {
            setTranscriptionState({
              status: 'error',
              progress: 0,
              message:
                'No clear speech words detected. Try Timed Slots or paste your script.',
            });
          }
        } else if (msg.type === 'error') {
          setTranscriptionState({
            status: 'error',
            progress: 0,
            message:
              msg.message ||
              'Could not load Whisper weights. Check connection or use Timed Slots.',
          });
        }
      };

      worker.postMessage(
        {
          type: 'transcribe',
          audio: slice,
          modelId,
        },
        [slice.buffer]
      );
    },
    [media, options, scriptText]
  );

  const handleStampTapMarker = useCallback(() => {
    setTapMarkers((prev) => [...prev, Number(currentTime.toFixed(3))]);
  }, [currentTime]);

  const handleApplyTapMarkers = useCallback(() => {
    if (!media || !scriptText.trim() || tapMarkers.length === 0) return;
    const built = buildCuesFromTapMarkers(
      scriptText,
      tapMarkers,
      media.durationSec,
      options.maxWordsPerCue,
      options.maxCharsPerCue
    );
    setCues(built);
    setSelectedCueId(built[0]?.id ?? null);
  }, [
    media,
    options.maxCharsPerCue,
    options.maxWordsPerCue,
    scriptText,
    tapMarkers,
  ]);

  const handleSeek = useCallback(
    (t: number) => {
      const max = media?.durationSec ?? 0;
      const clamped = Math.max(0, Math.min(max, t));
      setCurrentTime(clamped);
      setSeekRequest((prev) => ({ timeSec: clamped, seq: prev.seq + 1 }));
    },
    [media]
  );

  const handleEnded = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const handleAddCue = useCallback(() => {
    if (!media) return;
    const start = Math.max(0, Math.min(media.durationSec - 0.5, currentTime));
    const end = Math.min(media.durationSec, start + 1.8);
    const newCueRaw: CaptionCue = {
      id: `cue-manual-${Date.now()}`,
      index: cues.length + 1,
      text: 'New caption text',
      start: Number(start.toFixed(3)),
      end: Number(end.toFixed(3)),
      words: [],
    };
    const newCue = recomputeCueWords(newCueRaw);
    const nextList = [...cues, newCue]
      .sort((a, b) => a.start - b.start)
      .map((c, idx) => ({ ...c, index: idx + 1 }));
    setCues(nextList);
    setSelectedCueId(newCue.id);
    setCurrentTime(newCue.start);
    setSeekRequest((prev) => ({ timeSec: newCue.start, seq: prev.seq + 1 }));
  }, [cues, currentTime, media]);

  const handleUpdateCueBounds = useCallback(
    (cueId: string, startSec: number, endSec: number) => {
      setCues((prev) =>
        prev.map((c) =>
          c.id === cueId
            ? recomputeCueWords({
                ...c,
                start: startSec,
                end: endSec,
              })
            : c
        )
      );
    },
    []
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        setInfoModal(null);
        setIsExportOpen(false);
        return;
      }

      if (isEditingText) return;

      if (e.code === 'Space' && media) {
        e.preventDefault();
        if (!isPlaying && currentTime >= media.durationSec - 0.05) {
          handleSeek(0);
        }
        setIsPlaying(!isPlaying);
      } else if (e.key === 'ArrowLeft' && media) {
        e.preventDefault();
        const delta = e.shiftKey ? 1 / previewFps : 1;
        handleSeek(currentTime - delta);
      } else if (e.key === 'ArrowRight' && media) {
        e.preventDefault();
        const delta = e.shiftKey ? 1 / previewFps : 1;
        handleSeek(currentTime + delta);
      } else if (
        (e.key === 'm' || e.key === 'M') &&
        syncMode === 'tap' &&
        media
      ) {
        e.preventDefault();
        handleStampTapMarker();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTime,
    handleSeek,
    handleStampTapMarker,
    isPlaying,
    media,
    previewFps,
    syncMode,
  ]);

  if (viewMode === 'landing') {
    return (
      <MotionConfig reducedMotion="user">
        <LandingPage
          onOpenStudio={handleOpenStudio}
          onOpenInfoModal={setInfoModal}
        />
        <InfoModal tab={infoModal} onClose={() => setInfoModal(null)} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen lg:h-screen flex flex-col bg-[#09090B] text-[#F4F4F5]">
        <HeaderBar
          activeModal={infoModal}
          onOpenModal={setInfoModal}
          onOpenExport={() => setIsExportOpen(true)}
          onBackToLanding={() => {
            setIsPlaying(false);
            setViewMode('landing');
          }}
          hasCues={cues.length > 0}
        />

        <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
          <MediaScriptPanel
            media={media}
            scriptText={scriptText}
            onScriptChange={setScriptText}
            options={options}
            onOptionsChange={handleOptionsChange}
            onUploadVideo={handleUploadVideo}
            onUploadAudio={handleUploadAudio}
            onLoadSample={handleLoadSample}
            onRunAutoAlign={() => runAlignment(media, scriptText, options)}
            onAutoTranscribe={handleAutoTranscribe}
            onGenerateTimedSlots={handleGenerateTimedSlots}
            transcriptionState={transcriptionState}
            isAnalyzing={isAnalyzing}
            syncMode={syncMode}
            onSyncModeChange={setSyncMode}
            tapMarkers={tapMarkers}
            onStampTapMarker={handleStampTapMarker}
            onResetTapMarkers={() => setTapMarkers([])}
            onApplyTapMarkers={handleApplyTapMarkers}
            errorMessage={errorMessage}
          />

          <div className="flex-1 min-w-0 min-h-0 flex flex-col">
            <VideoStage
              media={media}
              cues={cues}
              styleConfig={styleConfig}
              aspectMode={aspectMode}
              onAspectModeChange={setAspectMode}
              showSafeZone={showSafeZone}
              onToggleSafeZone={() => setShowSafeZone((s) => !s)}
              currentTime={currentTime}
              seekRequest={seekRequest}
              isPlaying={isPlaying}
              playbackRate={playbackRate}
              volume={volume}
              isMuted={isMuted}
              isLooping={isLooping}
              previewFps={previewFps}
              onTimeUpdate={setCurrentTime}
              onPlayStateChange={setIsPlaying}
              onSeek={handleSeek}
              onPlaybackRateChange={setPlaybackRate}
              onVolumeChange={(v) => {
                setVolume(v);
                if (v > 0 && isMuted) setIsMuted(false);
              }}
              onToggleMute={() => setIsMuted((m) => !m)}
              onToggleLoop={() => setIsLooping((l) => !l)}
              onPreviewFpsChange={setPreviewFps}
              onEnded={handleEnded}
              onLoadSample={handleLoadSample}
            />

            <WaveformTimeline
              media={media}
              cues={cues}
              selectedCueId={selectedCueId}
              currentTime={currentTime}
              onSeek={handleSeek}
              onSelectCue={setSelectedCueId}
              onUpdateCueBounds={handleUpdateCueBounds}
            />
          </div>

          <InspectorPanel
            cues={cues}
            selectedCueId={selectedCueId}
            currentTime={currentTime}
            durationSec={media?.durationSec ?? 0}
            styleConfig={styleConfig}
            onSelectCue={setSelectedCueId}
            onSeek={handleSeek}
            onAddCue={handleAddCue}
            onUpdateCueText={(id, text) =>
              setCues((prev) => updateCueText(prev, id, text))
            }
            onNudgeCue={(id, ds, de) =>
              setCues((prev) =>
                nudgeCue(prev, id, ds, de, media?.durationSec ?? 90)
              )
            }
            onSplitCue={(id) => setCues((prev) => splitCue(prev, id))}
            onMergeCue={(id) => setCues((prev) => mergeCueWithNext(prev, id))}
            onDeleteCue={(id) => setCues((prev) => deleteCue(prev, id))}
            onShiftAllCues={(delta) =>
              setCues((prev) =>
                shiftAllCues(prev, delta, media?.durationSec ?? 90)
              )
            }
            onStyleChange={(nextStyle) => {
              setStyleConfig(nextStyle);
              const hasVisibleCue = cues.some(
                (c) => currentTime >= c.start && currentTime <= c.end
              );
              if (!hasVisibleCue && cues.length > 0) {
                const target =
                  cues.find((c) => c.id === selectedCueId) ?? cues[0];
                handleSeek(
                  Number(((target.start + target.end) / 2).toFixed(3))
                );
              }
            }}
          />
        </main>

        <ExportModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          media={media}
          cues={cues}
          styleConfig={styleConfig}
          aspectMode={aspectMode}
          defaultFps={previewFps}
        />

        <InfoModal tab={infoModal} onClose={() => setInfoModal(null)} />
      </div>
    </MotionConfig>
  );
}
