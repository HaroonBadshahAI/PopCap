import React, { useMemo, useRef, useState } from 'react';
import { Download, Film, X } from 'lucide-react';
import {
  AspectRatioMode,
  CaptionCue,
  CaptionStyleConfig,
  ProjectMedia,
} from '../types/caption';
import {
  exportToJSON,
  exportToSRT,
  exportToVTT,
} from '../utils/alignmentEngine';
import { exportCaptionedWebM } from '../utils/videoExporter';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  media: ProjectMedia | null;
  cues: CaptionCue[];
  styleConfig: CaptionStyleConfig;
  aspectMode: AspectRatioMode;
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
}) => {
  const [previewFormat, setPreviewFormat] = useState<'srt' | 'vtt'>('srt');
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const previewText = useMemo(() => {
    if (previewFormat === 'srt') return exportToSRT(cues);
    return exportToVTT(cues);
  }, [cues, previewFormat]);

  if (!isOpen) return null;

  const baseName = (media?.name || 'cadence-captions')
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
      const webmBlob = await exportCaptionedWebM({
        videoUrl: media.videoUrl,
        audioUrl: media.audioUrl,
        isSample: media.isSample,
        sourceWidth: media.width,
        sourceHeight: media.height,
        durationSec: media.durationSec,
        cues,
        style: styleConfig,
        aspectMode,
        onProgress: setRenderProgress,
        signal: controller.signal,
      });
      triggerDownload(`${baseName}_captioned.webm`, webmBlob, 'video/webm');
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
      <div className="w-full max-w-xl rounded-xl bg-[#11141B] border border-[#272E3D] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
          <h2
            id="export-modal-title"
            className="font-display text-base font-semibold text-zinc-100"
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
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1C222E] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Subtitle File Downloads */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-200">
                Subtitle Track Files
              </span>
              <div className="inline-flex items-center p-0.5 rounded-md bg-[#0B0D12] border border-[#222733]">
                <button
                  type="button"
                  onClick={() => setPreviewFormat('srt')}
                  className={`px-2.5 py-0.5 text-[11px] font-medium rounded cursor-pointer ${
                    previewFormat === 'srt'
                      ? 'bg-[#1D2330] text-zinc-100'
                      : 'text-zinc-400'
                  }`}
                >
                  .SRT
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFormat('vtt')}
                  className={`px-2.5 py-0.5 text-[11px] font-medium rounded cursor-pointer ${
                    previewFormat === 'vtt'
                      ? 'bg-[#1D2330] text-zinc-100'
                      : 'text-zinc-400'
                  }`}
                >
                  .VTT
                </button>
              </div>
            </div>

            <pre className="h-36 overflow-y-auto rounded-lg bg-[#090B10] border border-[#212633] p-3 text-[11px] font-mono-tabular text-zinc-300 leading-relaxed whitespace-pre-wrap">
              {previewText || 'No captions available.'}
            </pre>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  triggerDownload(`${baseName}.srt`, exportToSRT(cues), 'text/plain;charset=utf-8')
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#191E2A] hover:bg-[#222939] text-zinc-100 border border-[#2B3345] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download .SRT
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(`${baseName}.vtt`, exportToVTT(cues), 'text/vtt;charset=utf-8')
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#191E2A] hover:bg-[#222939] text-zinc-100 border border-[#2B3345] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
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
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#191E2A] hover:bg-[#222939] text-zinc-100 border border-[#2B3345] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Word JSON
              </button>
            </div>
          </div>

          {/* Burned-In Video Export */}
          <div className="pt-4 border-t border-[#1E232E] space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-zinc-200">
                Burned-In Captioned Video (.WebM)
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Renders your styled and animated captions directly onto the video
                frames in-browser ({aspectMode} framing).
              </p>
            </div>

            {isRendering && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-zinc-300">
                  <span>Rendering frames &amp; audio...</span>
                  <span>{Math.round(renderProgress * 100)}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#1C212D] overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${Math.round(renderProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {renderError && (
              <p className="text-xs text-red-400">{renderError}</p>
            )}

            <div className="flex items-center justify-end gap-2">
              {isRendering ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                >
                  Cancel Render
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRenderVideo}
                  disabled={!media || cues.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white disabled:bg-zinc-800 disabled:text-zinc-500 cursor-pointer whitespace-nowrap"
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
