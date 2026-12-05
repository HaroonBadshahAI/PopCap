import React, { useEffect, useRef } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AspectRatioMode,
  CaptionCue,
  CaptionStyleConfig,
  ProjectMedia,
} from '../types/caption';
import { formatTimecode } from '../utils/alignmentEngine';
import {
  getTargetDimensions,
  renderCaptionOverlay,
  renderSampleVideoScene,
  renderVideoElementFrame,
} from '../utils/captionRenderer';

interface VideoStageProps {
  media: ProjectMedia | null;
  cues: CaptionCue[];
  styleConfig: CaptionStyleConfig;
  aspectMode: AspectRatioMode;
  onAspectModeChange: (mode: AspectRatioMode) => void;
  showSafeZone: boolean;
  onToggleSafeZone: () => void;
  currentTime: number;
  isPlaying: boolean;
  playbackRate: number;
  isMuted: boolean;
  onTimeUpdate: (timeSec: number) => void;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onPlaybackRateChange: (rate: number) => void;
  onToggleMute: () => void;
  onEnded: () => void;
  onLoadSample: () => void;
}

const ASPECT_OPTIONS: Array<{ id: AspectRatioMode; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
];

export const VideoStage: React.FC<VideoStageProps> = ({
  media,
  cues,
  styleConfig,
  aspectMode,
  onAspectModeChange,
  showSafeZone,
  onToggleSafeZone,
  currentTime,
  isPlaying,
  playbackRate,
  isMuted,
  onTimeUpdate,
  onTogglePlay,
  onSeek,
  onPlaybackRateChange,
  onToggleMute,
  onEnded,
  onLoadSample,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  // Refs for stable 60fps canvas loop without recreating animation frames on every cue tweak
  const stateRef = useRef({
    media,
    cues,
    styleConfig,
    aspectMode,
    showSafeZone,
    currentTime,
    isPlaying,
  });
  stateRef.current = {
    media,
    cues,
    styleConfig,
    aspectMode,
    showSafeZone,
    currentTime,
    isPlaying,
  };

  const activeCue = cues.find(
    (c) => currentTime >= c.start && currentTime <= c.end
  );

  const lastUiSyncRef = useRef<number>(0);

  // Sync play/pause & playbackRate onto native media elements
  useEffect(() => {
    const vid = videoRef.current;
    const aud = audioRef.current;
    if (vid && media?.videoUrl) {
      vid.playbackRate = playbackRate;
      vid.muted = isMuted || Boolean(media.audioUrl && media.videoUrl !== media.audioUrl);
      if (isPlaying) {
        if (Math.abs(vid.currentTime - stateRef.current.currentTime) > 0.1) {
          vid.currentTime = stateRef.current.currentTime;
        }
        void vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    }
    if (aud && media?.audioUrl) {
      aud.playbackRate = playbackRate;
      aud.muted = isMuted;
      if (isPlaying) {
        if (Math.abs(aud.currentTime - stateRef.current.currentTime) > 0.1) {
          aud.currentTime = stateRef.current.currentTime;
        }
        void aud.play().catch(() => {});
      } else {
        aud.pause();
      }
    }
  }, [isPlaying, playbackRate, isMuted, media]);

  // Seek native media elements when user scrubs externally
  useEffect(() => {
    const vid = videoRef.current;
    const aud = audioRef.current;
    if (vid && media?.videoUrl && Math.abs(vid.currentTime - currentTime) > 0.1) {
      vid.currentTime = currentTime;
    }
    if (aud && media?.audioUrl && Math.abs(aud.currentTime - currentTime) > 0.1) {
      aud.currentTime = currentTime;
    }
  }, [currentTime, media]);

  // Draw helper used both on-demand (paused) and at 60fps (playing)
  useEffect(() => {
    const drawSingleFrame = (activeTime: number) => {
      const s = stateRef.current;
      const canvas = canvasRef.current;
      if (!canvas || !s.media) return;

      const { width, height } = getTargetDimensions(
        s.media.width,
        s.media.height,
        s.aspectMode
      );
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const vid = videoRef.current;
      if (s.media.isSample || !s.media.videoUrl || !vid) {
        renderSampleVideoScene(
          ctx,
          width,
          height,
          activeTime,
          s.media.durationSec
        );
      } else {
        renderVideoElementFrame(ctx, vid, width, height);
      }

      renderCaptionOverlay(
        ctx,
        width,
        height,
        activeTime,
        s.cues,
        s.styleConfig,
        s.showSafeZone
      );
    };

    if (!isPlaying) {
      drawSingleFrame(currentTime);
      return;
    }

    let rafId = 0;
    let lastTimestamp = performance.now();

    const drawLoop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTimestamp) / 1000);
      lastTimestamp = now;

      const s = stateRef.current;
      if (s.media) {
        let activeTime = s.currentTime;
        const vid = videoRef.current;
        const aud = audioRef.current;

        if (vid && s.media.videoUrl && !vid.paused) {
          activeTime = vid.currentTime;
        } else if (aud && s.media.audioUrl && !aud.paused) {
          activeTime = aud.currentTime;
        } else {
          activeTime = s.currentTime + dt * playbackRate;
        }

        if (activeTime >= s.media.durationSec) {
          activeTime = s.media.durationSec;
          drawSingleFrame(activeTime);
          onTimeUpdate(activeTime);
          onEnded();
          return;
        }

        if (Math.abs(activeTime - lastUiSyncRef.current) >= 0.04) {
          lastUiSyncRef.current = activeTime;
          onTimeUpdate(activeTime);
        }

        drawSingleFrame(activeTime);
      }

      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    currentTime,
    media,
    cues,
    styleConfig,
    aspectMode,
    showSafeZone,
    playbackRate,
    onTimeUpdate,
    onEnded,
  ]);

  const targetDims = media
    ? getTargetDimensions(media.width, media.height, aspectMode)
    : { width: 1280, height: 720 };

  return (
    <section
      aria-label="Video preview stage"
      className="flex-1 min-h-0 flex flex-col bg-[#0B0D12]"
    >
      {/* Top Stage Controls */}
      <div className="h-11 px-4 border-b border-[#202531] bg-[#0F1219] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#0A0C10] border border-[#222733]">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onAspectModeChange(opt.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                aspectMode === opt.id
                  ? 'bg-[#1D2330] text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 min-w-0">
          {activeCue && (
            <span className="hidden xl:inline text-xs text-zinc-400 truncate max-w-[320px]">
              Cue #{activeCue.index} · {activeCue.text}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleSafeZone}
            aria-pressed={showSafeZone}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showSafeZone
                ? 'bg-blue-600/15 border-blue-500/50 text-blue-300'
                : 'bg-[#151922] border-[#252B38] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Shield className="w-3 h-3" aria-hidden="true" />
            Safe Zone
          </button>
        </div>
      </div>

      {/* Main Viewport Canvas */}
      <div className="flex-1 min-h-[260px] p-4 flex items-center justify-center overflow-hidden relative bg-[#080A0E]">
        {media ? (
          <div
            className="relative max-w-full max-h-full rounded-lg overflow-hidden border border-[#222835] bg-black shadow-2xl flex items-center justify-center"
            style={{
              aspectRatio: `${targetDims.width} / ${targetDims.height}`,
              height: aspectMode === '9:16' ? '100%' : 'auto',
              width: aspectMode === '9:16' ? 'auto' : '100%',
              maxWidth: '100%',
              maxHeight: '100%',
            }}
          >
            <canvas
              ref={canvasRef}
              data-testid="caption-preview-canvas"
              className="w-full h-full object-contain block"
            />

            {/* Hidden synchronized HTML media sources */}
            {media.videoUrl && (
              <video
                ref={videoRef}
                src={media.videoUrl}
                playsInline
                preload="auto"
                onEnded={onEnded}
                className="hidden"
              />
            )}
            {media.audioUrl && (
              <audio
                ref={audioRef}
                src={media.audioUrl}
                preload="auto"
                onEnded={onEnded}
                className="hidden"
              />
            )}
          </div>
        ) : (
          <div className="max-w-md text-center space-y-3 p-6 rounded-xl border border-[#222733] bg-[#11141B]">
            <h1 className="font-display text-lg font-semibold text-zinc-100">
              Deterministic Video Caption Studio
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Upload any video up to 90 seconds and paste your narration script.
              Cadence analyzes spoken energy and syllable pauses to align and
              style your captions automatically without AI.
            </p>
            <button
              type="button"
              onClick={onLoadSample}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Load Sample Project
            </button>
          </div>
        )}
      </div>

      {/* Transport Bar */}
      <div className="h-12 px-4 border-t border-[#202531] bg-[#0F1219] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 1))}
            disabled={!media}
            aria-label="Step back 1 second"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!media}
            aria-label={isPlaying ? 'Pause playback' : 'Play video'}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-md bg-zinc-100 text-zinc-900 hover:bg-white disabled:bg-zinc-800 disabled:text-zinc-500 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              onSeek(Math.min(media?.durationSec ?? 0, currentTime + 1))
            }
            disabled={!media}
            aria-label="Step forward 1 second"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tabular Timecode */}
        <div
          data-testid="transport-timecode"
          className="font-mono-tabular text-xs text-zinc-200 select-none"
        >
          <span>{formatTimecode(currentTime)}</span>
          <span className="text-zinc-500 mx-1.5">/</span>
          <span className="text-zinc-400">
            {formatTimecode(media?.durationSec ?? 0)}
          </span>
        </div>

        {/* Speed & Volume */}
        <div className="flex items-center gap-2">
          <select
            aria-label="Playback speed"
            value={playbackRate}
            onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
            disabled={!media}
            className="bg-[#151922] border border-[#262D3B] text-zinc-200 text-[11px] font-mono-tabular rounded-md px-2 py-1 focus:outline-none focus:border-blue-500 cursor-pointer disabled:opacity-40"
          >
            <option value={0.75}>0.75x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
          </select>

          <button
            type="button"
            onClick={onToggleMute}
            disabled={!media}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B] disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
