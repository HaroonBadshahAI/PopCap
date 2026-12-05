import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { CaptionCue, ProjectMedia } from '../types/caption';
import { formatTimecode } from '../utils/alignmentEngine';

interface WaveformTimelineProps {
  media: ProjectMedia | null;
  cues: CaptionCue[];
  selectedCueId: string | null;
  currentTime: number;
  onSeek: (timeSec: number) => void;
  onSelectCue: (cueId: string) => void;
  onUpdateCueBounds: (cueId: string, startSec: number, endSec: number) => void;
}

type DragKind = 'move' | 'start' | 'end';

export const WaveformTimeline: React.FC<WaveformTimelineProps> = ({
  media,
  cues,
  selectedCueId,
  currentTime,
  onSeek,
  onSelectCue,
  onUpdateCueBounds,
}) => {
  const [zoom, setZoom] = useState(1);
  const trackContainerRef = useRef<HTMLDivElement>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);

  const dragRef = useRef<{
    cueId: string;
    kind: DragKind;
    initialX: number;
    origStart: number;
    origEnd: number;
    trackWidth: number;
    durationSec: number;
  } | null>(null);

  const durationSec = media?.durationSec ?? 16;

  // Render acoustic waveform & detected speech islands on <canvas>
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const width = Math.max(300, parent.clientWidth);
    const height = 56;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, width, height);

    if (!media) {
      ctx.strokeStyle = '#232329';
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      return;
    }

    // Highlight detected acoustic speech islands
    for (const seg of media.speechSegments) {
      const sx = (seg.start / durationSec) * width;
      const sw = Math.max(2, ((seg.end - seg.start) / durationSec) * width);
      ctx.fillStyle = 'rgba(255, 106, 26, 0.14)';
      ctx.fillRect(sx, 0, sw, height);
      ctx.fillStyle = 'rgba(255, 106, 26, 0.55)';
      ctx.fillRect(sx, 0, sw, 2);
    }

    // Draw center hairline
    ctx.strokeStyle = '#232329';
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    // Draw waveform amplitude bars
    const peaks = media.waveformPeaks;
    const barCount = peaks.length;
    const step = width / barCount;
    const barW = Math.max(1, step * 0.65);

    for (let i = 0; i < barCount; i++) {
      const amp = Math.max(0.04, peaks[i]);
      const barH = amp * (height * 0.78);
      const x = i * step;
      const y = (height - barH) / 2;
      const barTime = (i / barCount) * durationSec;
      ctx.fillStyle =
        barTime <= currentTime ? '#FF6A1A' : 'rgba(161, 161, 170, 0.34)';
      ctx.fillRect(x, y, barW, barH);
    }
  }, [media, durationSec, zoom, currentTime]);

  // Pointer drag handling for moving/trimming caption blocks
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.initialX;
      const dt = (dx / Math.max(1, drag.trackWidth)) * drag.durationSec;

      if (drag.kind === 'move') {
        const len = drag.origEnd - drag.origStart;
        const nextStart = Math.max(
          0,
          Math.min(drag.durationSec - len, drag.origStart + dt)
        );
        onUpdateCueBounds(
          drag.cueId,
          Number(nextStart.toFixed(3)),
          Number((nextStart + len).toFixed(3))
        );
      } else if (drag.kind === 'start') {
        const nextStart = Math.max(
          0,
          Math.min(drag.origEnd - 0.15, drag.origStart + dt)
        );
        onUpdateCueBounds(
          drag.cueId,
          Number(nextStart.toFixed(3)),
          drag.origEnd
        );
      } else if (drag.kind === 'end') {
        const nextEnd = Math.min(
          drag.durationSec,
          Math.max(drag.origStart + 0.15, drag.origEnd + dt)
        );
        onUpdateCueBounds(
          drag.cueId,
          drag.origStart,
          Number(nextEnd.toFixed(3))
        );
      }
    };

    const handlePointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [onUpdateCueBounds]);

  const handleRulerOrWaveClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!media) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(Number((ratio * durationSec).toFixed(3)));
  };

  const tickStepSec =
    durationSec <= 20 ? 2 : durationSec <= 45 ? 5 : 10;
  const ticks: number[] = [];
  for (let t = 0; t <= durationSec; t += tickStepSec) {
    ticks.push(t);
  }

  const playheadPct =
    durationSec > 0 ? Math.min(100, Math.max(0, (currentTime / durationSec) * 100)) : 0;

  return (
    <section
      aria-label="Waveform and caption timeline"
      className="h-[192px] shrink-0 border-t border-[#232329] bg-[#111114] flex flex-col"
    >
      {/* Timeline Toolbar */}
      <div className="h-9 px-4 border-b border-[#232329] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-display font-bold text-[#F4F4F5]">Timeline</span>
          {media && (
            <span className="text-[11px] text-[#A1A1AA] font-mono-tabular">
              {cues.length} cues · {media.speechSegments.length} voiceover spans
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {zoom > 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Fit timeline to view"
              title="Fit to view (1x)"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1F1F24] cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" aria-hidden="true" />
              Fit
            </button>
          )}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            disabled={zoom <= 1}
            aria-label="Zoom out timeline"
            className="p-1 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1F1F24] disabled:opacity-35 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="font-mono-tabular text-[11px] text-[#A1A1AA] w-8 text-center">
            {zoom}x
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
            disabled={zoom >= 4}
            aria-label="Zoom in timeline"
            className="p-1 rounded text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1F1F24] disabled:opacity-35 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable Track Area */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden relative">
        {!media ? (
          <div className="h-full flex items-center justify-center text-xs text-[#71717A]">
            Load a video or sample project to inspect the audio waveform and caption track.
          </div>
        ) : (
        <div
          ref={trackContainerRef}
          className="h-full relative select-none"
          style={{ width: `${zoom * 100}%`, minWidth: '100%' }}
        >
          {/* Time Ruler */}
          <div
            onClick={handleRulerOrWaveClick}
            className="h-6 border-b border-[#232329] bg-[#09090B] relative cursor-pointer"
          >
            {ticks.map((t) => (
              <div
                key={t}
                className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                style={{ left: `${(t / durationSec) * 100}%` }}
              >
                <span className="text-[10px] font-mono-tabular text-[#71717A] pl-1 pt-0.5">
                  {formatTimecode(t).slice(0, 5)}
                </span>
                <div className="w-px h-1.5 bg-[#303038]" />
              </div>
            ))}
          </div>

          {/* Acoustic Waveform Track */}
          <div
            onClick={handleRulerOrWaveClick}
            className="h-14 border-b border-[#232329] relative cursor-pointer"
          >
            <canvas ref={waveCanvasRef} className="block w-full h-full" />
          </div>

          {/* Draggable Caption Track */}
          <div className="h-[66px] bg-[#111114] relative px-0 py-2">
            {cues.map((cue) => {
              const leftPct = (cue.start / durationSec) * 100;
              const widthPct = Math.max(
                1.2,
                ((cue.end - cue.start) / durationSec) * 100
              );
              const isSelected = cue.id === selectedCueId;
              const isCurrent =
                currentTime >= cue.start && currentTime <= cue.end;

              return (
                <div
                  key={cue.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectCue(cue.id);
                    onSeek(cue.start);
                    const parentRect =
                      e.currentTarget.parentElement?.getBoundingClientRect();
                    if (!parentRect) return;
                    dragRef.current = {
                      cueId: cue.id,
                      kind: 'move',
                      initialX: e.clientX,
                      origStart: cue.start,
                      origEnd: cue.end,
                      trackWidth: parentRect.width,
                      durationSec,
                    };
                  }}
                  style={{
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                  }}
                  title={`${cue.text} (${formatTimecode(cue.start)} - ${formatTimecode(cue.end)})`}
                  className={`absolute top-2 bottom-2 rounded-md border flex items-center px-2 cursor-grab active:cursor-grabbing transition-colors overflow-hidden ${
                    isSelected
                      ? 'bg-[#FF6A1A]/14 border-[#FF6A1A] text-[#F4F4F5] z-10'
                      : isCurrent
                        ? 'bg-[#FF6A1A]/10 border-[#FF6A1A]/60 text-[#F4F4F5]'
                        : 'bg-[#17171B] border-[#303038] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-[#40404A]'
                  }`}
                >
                  {/* Left Trim Handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelectCue(cue.id);
                      const parentRect =
                        e.currentTarget.parentElement?.parentElement?.getBoundingClientRect();
                      if (!parentRect) return;
                      dragRef.current = {
                        cueId: cue.id,
                        kind: 'start',
                        initialX: e.clientX,
                        origStart: cue.start,
                        origEnd: cue.end,
                        trackWidth: parentRect.width,
                        durationSec,
                      };
                    }}
                    className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-[#FF6A1A]/75"
                  />

                  <span className="text-[11px] font-medium truncate pointer-events-none">
                    {cue.text}
                  </span>

                  {/* Right Trim Handle */}
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onSelectCue(cue.id);
                      const parentRect =
                        e.currentTarget.parentElement?.parentElement?.getBoundingClientRect();
                      if (!parentRect) return;
                      dragRef.current = {
                        cueId: cue.id,
                        kind: 'end',
                        initialX: e.clientX,
                        origStart: cue.start,
                        origEnd: cue.end,
                        trackWidth: parentRect.width,
                        durationSec,
                      };
                    }}
                    className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-[#FF6A1A]/75"
                  />
                </div>
              );
            })}
          </div>

          {/* Playhead Vertical Line */}
          <div
            className="absolute top-0 bottom-0 w-px bg-[#FF6A1A] pointer-events-none z-20"
            style={{ left: `${playheadPct}%` }}
          >
            <div className="w-2.5 h-2.5 -ml-[4.5px] bg-[#FF6A1A] rotate-45 -mt-1 rounded-[1px]" />
          </div>
        </div>
        )}
      </div>
    </section>
  );
};
