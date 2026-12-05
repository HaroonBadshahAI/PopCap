import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Repeat,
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
  ExportFps,
  ProjectMedia,
} from '../types/caption';
import { formatTimecode } from '../utils/alignmentEngine';
import { CaptionComposition } from '../remotion/CaptionComposition';
import { getExportDimensions } from '../remotion/remotionBridge';

interface VideoStageProps {
  media: ProjectMedia | null;
  cues: CaptionCue[];
  styleConfig: CaptionStyleConfig;
  aspectMode: AspectRatioMode;
  onAspectModeChange: (mode: AspectRatioMode) => void;
  showSafeZone: boolean;
  onToggleSafeZone: () => void;
  currentTime: number;
  seekRequest: { timeSec: number; seq: number };
  isPlaying: boolean;
  playbackRate: number;
  volume: number;
  isMuted: boolean;
  isLooping: boolean;
  previewFps: ExportFps;
  onTimeUpdate: (timeSec: number) => void;
  onPlayStateChange: (playing: boolean) => void;
  onSeek: (timeSec: number) => void;
  onPlaybackRateChange: (rate: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleLoop: () => void;
  onPreviewFpsChange: (fps: ExportFps) => void;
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
  seekRequest,
  isPlaying,
  playbackRate,
  volume,
  isMuted,
  isLooping,
  previewFps,
  onTimeUpdate,
  onPlayStateChange,
  onSeek,
  onPlaybackRateChange,
  onVolumeChange,
  onToggleMute,
  onToggleLoop,
  onPreviewFpsChange,
  onEnded,
  onLoadSample,
}) => {
  const playerRef = useRef<PlayerRef>(null);
  const scrubberRef = useRef<HTMLDivElement>(null);
  const [showFrames, setShowFrames] = useState(false);
  const lastHandledSeekSeqRef = useRef<number>(seekRequest.seq);

  const activeCue = cues.find(
    (c) => currentTime >= c.start && currentTime <= c.end
  );

  const targetDims = useMemo(() => {
    if (!media) return { width: 1280, height: 720 };
    return getExportDimensions(media.width, media.height, aspectMode, '720p');
  }, [aspectMode, media]);

  const durationInFrames = useMemo(() => {
    if (!media) return 1;
    return Math.max(1, Math.round(media.durationSec * previewFps));
  }, [media, previewFps]);

  const inputProps = useMemo(
    () =>
      media
        ? {
            media,
            cues,
            styleConfig,
            showSafeZone,
          }
        : null,
    [cues, media, showSafeZone, styleConfig]
  );

  // Attach Remotion Player event listeners
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !media) return;

    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      const nextTime = Math.min(
        media.durationSec,
        Math.max(0, e.detail.frame / previewFps)
      );
      onTimeUpdate(nextTime);
    };

    const onPlayerPlay = () => onPlayStateChange(true);
    const onPlayerPause = () => onPlayStateChange(false);
    const onPlayerEnded = () => {
      if (!isLooping) {
        onEnded();
      }
    };

    player.addEventListener('frameupdate', onFrameUpdate);
    player.addEventListener('play', onPlayerPlay);
    player.addEventListener('pause', onPlayerPause);
    player.addEventListener('ended', onPlayerEnded);

    return () => {
      player.removeEventListener('frameupdate', onFrameUpdate);
      player.removeEventListener('play', onPlayerPlay);
      player.removeEventListener('pause', onPlayerPause);
      player.removeEventListener('ended', onPlayerEnded);
    };
  }, [
    isLooping,
    media,
    onEnded,
    onPlayStateChange,
    onTimeUpdate,
    previewFps,
  ]);

  // Sync ONLY explicit external seeks (timeline click, cue jump, frame step, scrubber)
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !media) return;
    if (lastHandledSeekSeqRef.current === seekRequest.seq) return;
    lastHandledSeekSeqRef.current = seekRequest.seq;

    const targetFrame = Math.min(
      durationInFrames - 1,
      Math.max(0, Math.round(seekRequest.timeSec * previewFps))
    );
    if (player.getCurrentFrame() !== targetFrame) {
      player.seekTo(targetFrame);
    }
  }, [seekRequest, durationInFrames, media, previewFps]);

  // Sync external play/pause toggle (e.g. Space shortcut) to Remotion Player
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !media) return;

    if (isPlaying && !player.isPlaying()) {
      player.play();
    } else if (!isPlaying && player.isPlaying()) {
      player.pause();
    }
  }, [isPlaying, media]);

  // Sync volume & mute to Remotion Player
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !media) return;
    const clampedVol = Math.max(0, Math.min(1, volume));
    player.setVolume(clampedVol);
    if (isMuted && !player.isMuted()) {
      player.mute();
    } else if (!isMuted && player.isMuted()) {
      player.unmute();
    }
  }, [isMuted, media, volume]);

  const handleTogglePlayClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!media || !playerRef.current) return;
    if (!isPlaying && currentTime >= media.durationSec - 0.05) {
      playerRef.current.seekTo(0);
      onTimeUpdate(0);
    }
    playerRef.current.toggle(e);
  };

  const handleFrameStep = (deltaFrames: number) => {
    if (!media) return;
    if (isPlaying) {
      playerRef.current?.pause();
    }
    const stepSec = deltaFrames / previewFps;
    onSeek(Math.max(0, Math.min(media.durationSec, currentTime + stepSec)));
  };

  const handleScrub = (clientX: number) => {
    if (!media || !scrubberRef.current) return;
    const rect = scrubberRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(Number((ratio * media.durationSec).toFixed(3)));
  };

  const currentFrameIdx = Math.min(
    durationInFrames - 1,
    Math.max(0, Math.round(currentTime * previewFps))
  );
  const progressPct =
    media && media.durationSec > 0
      ? Math.min(100, Math.max(0, (currentTime / media.durationSec) * 100))
      : 0;

  return (
    <section
      aria-label="Video preview stage"
      className="flex-1 min-h-0 flex flex-col bg-[#0B0D12]"
    >
      {/* Top Stage Controls */}
      <div className="min-h-11 px-3 sm:px-4 py-1.5 border-b border-[#202531] bg-[#0F1219] flex flex-wrap items-center justify-between gap-2 shrink-0">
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

        <div className="flex items-center gap-2 min-w-0">
          {activeCue && (
            <span className="hidden xl:inline text-xs text-zinc-400 truncate max-w-[280px]">
              Cue #{activeCue.index} · {activeCue.text}
            </span>
          )}

          <select
            aria-label="Preview frame rate"
            value={previewFps}
            onChange={(e) =>
              onPreviewFpsChange(Number(e.target.value) as ExportFps)
            }
            disabled={!media}
            className="bg-[#151922] border border-[#252B38] text-zinc-300 text-[11px] font-mono-tabular rounded-md px-2 py-1 focus:outline-none focus:border-blue-500 cursor-pointer disabled:opacity-40"
          >
            <option value={30}>30 fps</option>
            <option value={60}>60 fps</option>
          </select>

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

          <button
            type="button"
            onClick={() => playerRef.current?.requestFullscreen()}
            disabled={!media}
            aria-label="Toggle fullscreen preview"
            title="Fullscreen player"
            className="p-1.5 rounded-md bg-[#151922] border border-[#252B38] text-zinc-400 hover:text-zinc-100 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Remotion Player Viewport */}
      <div className="flex-1 min-h-[250px] p-4 flex items-center justify-center overflow-hidden relative bg-[#080A0E]">
        {media && inputProps ? (
          <div
            data-testid="remotion-stage-container"
            className="relative max-w-full max-h-full rounded-lg overflow-hidden border border-[#222835] bg-black shadow-2xl flex items-center justify-center"
            style={{
              aspectRatio: `${targetDims.width} / ${targetDims.height}`,
              height: aspectMode === '9:16' ? '100%' : 'auto',
              width: aspectMode === '9:16' ? 'auto' : '100%',
              maxWidth: '100%',
              maxHeight: '100%',
            }}
          >
            <Player
              ref={playerRef}
              component={CaptionComposition}
              inputProps={inputProps}
              durationInFrames={durationInFrames}
              fps={previewFps}
              compositionWidth={targetDims.width}
              compositionHeight={targetDims.height}
              loop={isLooping}
              playbackRate={playbackRate}
              controls={false}
              clickToPlay
              doubleClickToFullscreen
              spaceKeyToPlayOrPause={false}
              initiallyMuted={isMuted}
              initialVolume={volume}
              noSuspense
              acknowledgeRemotionLicense
              style={{
                width: '100%',
                height: '100%',
              }}
            />
          </div>
        ) : (
          <div className="max-w-md text-center space-y-3 p-6 rounded-xl border border-[#222733] bg-[#11141B]">
            <h1 className="font-display text-lg font-semibold text-zinc-100">
              Caption &amp; Voiceover Studio
            </h1>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Upload any video up to 1:30 and paste your script—or auto-transcribe
              directly in-browser. Animate and preview captions in real time with
              Remotion, then export in HD or Full HD.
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

      {/* Cue-Aware Scrubber Strip */}
      <div className="px-4 pt-2 pb-1 bg-[#0F1219] border-t border-[#202531] shrink-0">
        <div
          ref={scrubberRef}
          role="slider"
          aria-label="Video playback scrubber"
          aria-valuemin={0}
          aria-valuemax={media?.durationSec ?? 0}
          aria-valuenow={Number(currentTime.toFixed(2))}
          tabIndex={media ? 0 : -1}
          onPointerDown={(e) => {
            if (!media) return;
            handleScrub(e.clientX);
            const onMove = (ev: PointerEvent) => handleScrub(ev.clientX);
            const onUp = () => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
          }}
          className={`relative h-2 rounded-full bg-[#191E2A] overflow-hidden ${
            media ? 'cursor-pointer' : 'opacity-40'
          }`}
        >
          {/* Cue span markers */}
          {media &&
            cues.map((cue) => {
              const left = (cue.start / media.durationSec) * 100;
              const width = Math.max(
                0.5,
                ((cue.end - cue.start) / media.durationSec) * 100
              );
              return (
                <div
                  key={cue.id}
                  className="absolute top-0 bottom-0 bg-blue-400/25 pointer-events-none"
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              );
            })}
          {/* Active progress fill */}
          <div
            className="absolute top-0 bottom-0 left-0 bg-blue-500 pointer-events-none"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Rich Transport Controls */}
      <div className="min-h-11 px-3 sm:px-4 py-1.5 bg-[#0F1219] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 1))}
            disabled={!media}
            aria-label="Step back 1 second"
            title="Back 1s"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => handleFrameStep(-1)}
            disabled={!media}
            aria-label="Previous frame"
            title="Previous frame (-1f)"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleTogglePlayClick}
            disabled={!media}
            aria-label={isPlaying ? 'Pause playback' : 'Play video'}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-md bg-zinc-100 text-zinc-900 hover:bg-white disabled:bg-zinc-800 disabled:text-zinc-500 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer mx-0.5"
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
            onClick={() => handleFrameStep(1)}
            disabled={!media}
            aria-label="Next frame"
            title="Next frame (+1f)"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              onSeek(Math.min(media?.durationSec ?? 0, currentTime + 1))
            }
            disabled={!media}
            aria-label="Step forward 1 second"
            title="Forward 1s"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B] disabled:opacity-40 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            disabled={!media}
            aria-pressed={isLooping}
            aria-label="Toggle loop playback"
            title="Loop playback"
            className={`p-1.5 rounded-md transition-colors cursor-pointer disabled:opacity-40 ${
              isLooping
                ? 'bg-blue-600/20 text-blue-300'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Tabular Timecode / Frame Counter */}
        <button
          type="button"
          onClick={() => setShowFrames((f) => !f)}
          title="Click to switch between timecode and frame count"
          data-testid="transport-timecode"
          className="font-mono-tabular text-xs text-zinc-200 select-none hover:text-blue-300 transition-colors cursor-pointer whitespace-nowrap"
        >
          {showFrames ? (
            <>
              <span>Frame {currentFrameIdx}</span>
              <span className="text-zinc-500 mx-1.5">/</span>
              <span className="text-zinc-400">{durationInFrames}</span>
            </>
          ) : (
            <>
              <span>{formatTimecode(currentTime)}</span>
              <span className="text-zinc-500 mx-1.5">/</span>
              <span className="text-zinc-400">
                {formatTimecode(media?.durationSec ?? 0)}
              </span>
            </>
          )}
        </button>

        {/* Speed & Volume */}
        <div className="flex items-center gap-2">
          <select
            aria-label="Playback speed"
            value={playbackRate}
            onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
            disabled={!media}
            className="bg-[#151922] border border-[#262D3B] text-zinc-200 text-[11px] font-mono-tabular rounded-md px-2 py-1 focus:outline-none focus:border-blue-500 cursor-pointer disabled:opacity-40"
          >
            <option value={0.5}>0.5x</option>
            <option value={0.75}>0.75x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>

          <button
            type="button"
            onClick={onToggleMute}
            disabled={!media}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1B202B] disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <input
            type="range"
            aria-label="Player volume"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            disabled={!media}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            className="hidden sm:block w-16 studio-slider disabled:opacity-40"
          />
        </div>
      </div>
    </section>
  );
};
