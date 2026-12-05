import React, { useMemo, useRef, useState } from 'react';
import { Download, Film, X } from 'lucide-react';
import {
  AspectRatioMode,
  CaptionCue,
  CaptionStyleConfig,
  ExportBitrateMbps,
  ExportContainerFormat,
  ExportFps,
  ExportQualityConfig,
  ExportResolution,
  ProjectMedia,
} from '../types/caption';
import {
  exportToJSON,
  exportToSRT,
  exportToVTT,
} from '../utils/alignmentEngine';
import {
  exportCaptionedVideo,
  isMp4SupportedInBrowser,
} from '../utils/videoExporter';
import { getExportDimensions } from '../remotion/remotionBridge';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  media: ProjectMedia | null;
  cues: CaptionCue[];
  styleConfig: CaptionStyleConfig;
  aspectMode: AspectRatioMode;
  defaultFps?: ExportFps;
}

function triggerDownload(filename: string, content: BlobPart, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  media,
  cues,
  styleConfig,
  aspectMode,
  defaultFps = 30,
}) => {
  const [previewFormat, setPreviewFormat] = useState<'srt' | 'vtt'>('srt');
  const [quality, setQuality] = useState<ExportQualityConfig>({
    resolution: '1080p',
    fps: defaultFps,
    bitrateMbps: 8,
    format: 'webm',
  });
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const mp4Supported = useMemo(() => isMp4SupportedInBrowser(), []);

  const previewText = useMemo(() => {
    if (previewFormat === 'srt') return exportToSRT(cues);
    return exportToVTT(cues);
  }, [cues, previewFormat]);

  const targetDims = useMemo(() => {
    if (!media) return { width: 1920, height: 1080 };
    return getExportDimensions(
      media.width,
      media.height,
      aspectMode,
      quality.resolution
    );
  }, [aspectMode, media, quality.resolution]);

  if (!isOpen) return null;

  const baseName = (media?.name || 'popcap-captions')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .toLowerCase();

  const handleRenderVideo = async () => {
    if (!media) return;
    setRenderError(null);
    setIsRendering(true);
    setRenderProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await exportCaptionedVideo({
        videoUrl: media.videoUrl,
        audioUrl: media.audioUrl,
        isSample: media.isSample,
        sourceWidth: media.width,
        sourceHeight: media.height,
        durationSec: media.durationSec,
        cues,
        style: styleConfig,
        aspectMode,
        quality,
        envelope: media.envelope,
        onProgress: setRenderProgress,
        signal: controller.signal,
      });
      triggerDownload(
        `${baseName}_captioned_${quality.resolution}.${result.extension}`,
        result.blob,
        result.mimeType
      );
    } catch (err) {
      if ((err as Error).message !== 'Export cancelled.') {
        setRenderError((err as Error).message || 'Failed to render video.');
      }
    } finally {
      setIsRendering(false);
      abortRef.current = null;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl rounded-xl bg-[#111114] border border-[#232329] overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#232329] flex items-center justify-between shrink-0">
          <h2
            id="export-modal-title"
            className="font-display text-base font-bold text-[#F4F4F5]"
          >
            Export Captions &amp; Video
          </h2>
          <button
            type="button"
            onClick={() => {
              if (isRendering) abortRef.current?.abort();
              onClose();
            }}
            aria-label="Close export dialog"
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1F1F24] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Subtitle File Downloads */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold text-[#F4F4F5]">
                Subtitle Track Files
              </span>
              <div className="inline-flex items-center p-0.5 rounded-md bg-[#09090B] border border-[#232329]">
                <button
                  type="button"
                  onClick={() => setPreviewFormat('srt')}
                  className={`px-2.5 py-0.5 text-[11px] font-medium rounded cursor-pointer ${
                    previewFormat === 'srt'
                      ? 'bg-[#1F1F24] text-[#F4F4F5]'
                      : 'text-[#71717A] hover:text-[#A1A1AA]'
                  }`}
                >
                  .SRT
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFormat('vtt')}
                  className={`px-2.5 py-0.5 text-[11px] font-medium rounded cursor-pointer ${
                    previewFormat === 'vtt'
                      ? 'bg-[#1F1F24] text-[#F4F4F5]'
                      : 'text-[#71717A] hover:text-[#A1A1AA]'
                  }`}
                >
                  .VTT
                </button>
              </div>
            </div>

            <pre className="h-32 overflow-y-auto rounded-lg bg-[#09090B] border border-[#232329] p-3 text-[11px] font-mono-tabular text-[#A1A1AA] leading-relaxed whitespace-pre-wrap">
              {previewText || 'No captions available.'}
            </pre>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    `${baseName}.srt`,
                    exportToSRT(cues),
                    'text/plain;charset=utf-8'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#17171B] hover:bg-[#1F1F24] text-[#F4F4F5] border border-[#303038] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#FF6A1A]" aria-hidden="true" />
                Download .SRT
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    `${baseName}.vtt`,
                    exportToVTT(cues),
                    'text/vtt;charset=utf-8'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#17171B] hover:bg-[#1F1F24] text-[#F4F4F5] border border-[#303038] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#FF6A1A]" aria-hidden="true" />
                Download .VTT
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    `${baseName}_timings.json`,
                    exportToJSON(cues),
                    'application/json'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#17171B] hover:bg-[#1F1F24] text-[#F4F4F5] border border-[#303038] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#FF6A1A]" aria-hidden="true" />
                Word JSON
              </button>
            </div>
          </div>

          {/* Burned-In Video Export & Quality Settings */}
          <div className="pt-4 border-t border-[#232329] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-xs font-bold text-[#F4F4F5]">
                  Burned-In Video Quality
                </h3>
                <p className="text-[11px] text-[#A1A1AA] mt-0.5 font-mono-tabular">
                  Output: {targetDims.width}×{targetDims.height} · {quality.fps}fps ·{' '}
                  {quality.bitrateMbps} Mbps · {aspectMode}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="export-resolution"
                  className="block text-[11px] text-[#A1A1AA] mb-1"
                >
                  Resolution
                </label>
                <select
                  id="export-resolution"
                  value={quality.resolution}
                  disabled={isRendering}
                  onChange={(e) =>
                    setQuality((q) => ({
                      ...q,
                      resolution: e.target.value as ExportResolution,
                    }))
                  }
                  className="w-full bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6A1A]"
                >
                  <option value="720p">720p HD (Fast)</option>
                  <option value="1080p">1080p Full HD</option>
                  <option value="source">Source Native</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="export-fps"
                  className="block text-[11px] text-[#A1A1AA] mb-1"
                >
                  Frame Rate
                </label>
                <select
                  id="export-fps"
                  value={quality.fps}
                  disabled={isRendering}
                  onChange={(e) =>
                    setQuality((q) => ({
                      ...q,
                      fps: Number(e.target.value) as ExportFps,
                    }))
                  }
                  className="w-full bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6A1A]"
                >
                  <option value={30}>30 fps (Standard)</option>
                  <option value={60}>60 fps (Ultra Smooth)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="export-bitrate"
                  className="block text-[11px] text-[#A1A1AA] mb-1"
                >
                  Video Bitrate
                </label>
                <select
                  id="export-bitrate"
                  value={quality.bitrateMbps}
                  disabled={isRendering}
                  onChange={(e) =>
                    setQuality((q) => ({
                      ...q,
                      bitrateMbps: Number(e.target.value) as ExportBitrateMbps,
                    }))
                  }
                  className="w-full bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6A1A]"
                >
                  <option value={4}>Standard (4 Mbps)</option>
                  <option value={8}>High (8 Mbps)</option>
                  <option value={14}>Master (14 Mbps)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="export-format"
                  className="block text-[11px] text-[#A1A1AA] mb-1"
                >
                  Container Format
                </label>
                <select
                  id="export-format"
                  value={quality.format}
                  disabled={isRendering}
                  onChange={(e) =>
                    setQuality((q) => ({
                      ...q,
                      format: e.target.value as ExportContainerFormat,
                    }))
                  }
                  className="w-full bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6A1A]"
                >
                  <option value="webm">.WebM (VP9 + Opus)</option>
                  <option value="mp4" disabled={!mp4Supported}>
                    {mp4Supported
                      ? '.MP4 (H.264 + AAC)'
                      : '.MP4 (Unavailable in this browser)'}
                  </option>
                </select>
              </div>
            </div>

            {isRendering && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#A1A1AA]">
                  <span>Rendering {targetDims.width}×{targetDims.height} frames...</span>
                  <span className="text-[#F4F4F5]">{Math.round(renderProgress * 100)}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#1F1F24] overflow-hidden">
                  <div
                    className="h-full bg-[#FF6A1A] transition-all"
                    style={{ width: `${Math.round(renderProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {renderError && (
              <p className="text-xs text-[#F87171]">{renderError}</p>
            )}

            <div className="flex items-center justify-end gap-2">
              {isRendering ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-[#17171B] hover:bg-[#1F1F24] text-[#F87171] border border-[#303038] cursor-pointer"
                >
                  Cancel Render
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRenderVideo}
                  disabled={!media || cues.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#FF6A1A] hover:bg-[#FF8040] text-[#09090B] disabled:bg-[#17171B] disabled:text-[#71717A] disabled:border disabled:border-[#232329] cursor-pointer whitespace-nowrap"
                >
                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                  Render &amp; Download Video
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
