import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignmentOptions,
  AspectRatioMode,
  CaptionCue,
  CaptionStyleConfig,
  MAX_VIDEO_DURATION_SEC,
  ProjectMedia,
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
import { STYLE_PRESETS } from './utils/captionRenderer';
import { HeaderBar, InfoModalTab } from './components/HeaderBar';
import { MediaScriptPanel } from './components/MediaScriptPanel';
import { VideoStage } from './components/VideoStage';
import { WaveformTimeline } from './components/WaveformTimeline';
import { InspectorPanel } from './components/InspectorPanel';
import { ExportModal } from './components/ExportModal';
import { InfoModal } from './components/InfoModal';

export default function App() {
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
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [syncMode, setSyncMode] = useState<'auto' | 'tap'>('auto');
  const [tapMarkers, setTapMarkers] = useState<number[]>([]);

  const [infoModal, setInfoModal] = useState<InfoModalTab>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  // Track object URLs to revoke cleanly when replaced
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
    return () => revokePreviousUrls(false);
  }, [revokePreviousUrls]);

  // Run deterministic DSP alignment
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

      const aligned = alignScriptToSpeechSegments(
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

  const handleUploadVideo = useCallback(
    async (file: File) => {
      setErrorMessage(null);
      setIsPlaying(false);
      setCurrentTime(0);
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
          waveformPeaks: audioAnalysis.waveformPeaks,
          envelope: audioAnalysis.envelope,
          speechSegments: audioAnalysis.speechSegments,
        };

        setMedia(newMedia);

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

        const newMedia: ProjectMedia = media && !media.isSample
          ? {
              ...media,
              audioUrl,
              waveformPeaks: audioAnalysis.waveformPeaks,
              envelope: audioAnalysis.envelope,
              speechSegments: audioAnalysis.speechSegments,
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
              waveformPeaks: audioAnalysis.waveformPeaks,
              envelope: audioAnalysis.envelope,
              speechSegments: audioAnalysis.speechSegments,
            };

        setMedia(newMedia);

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
  }, [media, options.maxCharsPerCue, options.maxWordsPerCue, scriptText, tapMarkers]);

  const handleSeek = useCallback(
    (t: number) => {
      const max = media?.durationSec ?? 0;
      setCurrentTime(Math.max(0, Math.min(max, t)));
    },
    [media]
  );

  const handleTogglePlay = useCallback(() => {
    if (!media) return;
    setIsPlaying((prev) => {
      if (!prev && currentTime >= media.durationSec - 0.05) {
        setCurrentTime(0);
      }
      return !prev;
    });
  }, [currentTime, media]);

  const handleEnded = useCallback(() => {
    setIsPlaying(false);
  }, []);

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

  // Global keyboard shortcuts (ignored when typing in inputs/textareas)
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
        handleTogglePlay();
      } else if (e.key === 'ArrowLeft' && media) {
        e.preventDefault();
        handleSeek(currentTime - 1);
      } else if (e.key === 'ArrowRight' && media) {
        e.preventDefault();
        handleSeek(currentTime + 1);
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
    handleTogglePlay,
    media,
    syncMode,
  ]);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0B0D12] text-zinc-100">
      <HeaderBar
        activeModal={infoModal}
        onOpenModal={setInfoModal}
        onOpenExport={() => setIsExportOpen(true)}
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
            isPlaying={isPlaying}
            playbackRate={playbackRate}
            isMuted={isMuted}
            onTimeUpdate={setCurrentTime}
            onTogglePlay={handleTogglePlay}
            onSeek={handleSeek}
            onPlaybackRateChange={setPlaybackRate}
            onToggleMute={() => setIsMuted((m) => !m)}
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
      />

      <InfoModal tab={infoModal} onClose={() => setInfoModal(null)} />
    </div>
  );
}
