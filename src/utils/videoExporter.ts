import {
  AspectRatioMode,
  CaptionCue,
  CaptionStyleConfig,
  EnvelopeData,
  ExportContainerFormat,
  ExportQualityConfig,
} from '../types/caption';
import {
  getTargetDimensions,
  renderCaptionOverlay,
  renderSampleVideoScene,
  renderVideoElementFrame,
} from './captionRenderer';

export interface ExportVideoParams {
  videoUrl: string | null;
  audioUrl: string | null;
  isSample: boolean;
  sourceWidth: number;
  sourceHeight: number;
  durationSec: number;
  cues: CaptionCue[];
  style: CaptionStyleConfig;
  aspectMode: AspectRatioMode;
  quality: ExportQualityConfig;
  envelope?: EnvelopeData | null;
  onProgress: (ratio: number) => void;
  signal?: AbortSignal;
}

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: ExportContainerFormat;
}

export function getSupportedVideoMimeType(
  preferredFormat: ExportContainerFormat
): { mimeType: string; extension: ExportContainerFormat } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }

  if (preferredFormat === 'mp4') {
    const mp4Candidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=h264,aac',
      'video/mp4',
    ];
    const mp4Match = mp4Candidates.find((m) => MediaRecorder.isTypeSupported(m));
    if (mp4Match) {
      return { mimeType: mp4Match, extension: 'mp4' };
    }
  }

  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const webmMatch = webmCandidates.find((m) => MediaRecorder.isTypeSupported(m));
  return { mimeType: webmMatch || 'video/webm', extension: 'webm' };
}

export function isMp4SupportedInBrowser(): boolean {
  if (typeof MediaRecorder === 'undefined') return false;
  return (
    MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E,mp4a.40.2') ||
    MediaRecorder.isTypeSupported('video/mp4')
  );
}

/**
 * Renders video frames + burned-in Remotion-styled captions + synced audio track
 * at the user's chosen resolution, FPS, bitrate, and container format.
 */
export async function exportCaptionedVideo({
  videoUrl,
  audioUrl,
  isSample,
  sourceWidth,
  sourceHeight,
  durationSec,
  cues,
  style,
  aspectMode,
  quality,
  envelope,
  onProgress,
  signal,
}: ExportVideoParams): Promise<ExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video export is not supported in this browser.');
  }

  const { width, height } = getTargetDimensions(
    sourceWidth,
    sourceHeight,
    aspectMode,
    quality.resolution
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D export canvas.');

  const canvasStream = canvas.captureStream(quality.fps);

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const audioCtx = new AudioCtx();
  const dest = audioCtx.createMediaStreamDestination();

  let videoEl: HTMLVideoElement | null = null;
  let audioEl: HTMLAudioElement | null = null;

  if (videoUrl && !isSample) {
    videoEl = document.createElement('video');
    videoEl.src = videoUrl;
    videoEl.crossOrigin = 'anonymous';
    videoEl.playsInline = true;
    videoEl.muted = !!audioUrl;
    await new Promise<void>((resolve, reject) => {
      if (!videoEl) return resolve();
      videoEl.onloadeddata = () => resolve();
      videoEl.onerror = () =>
        reject(new Error('Failed to load video for export.'));
    });

    if (!audioUrl) {
      try {
        const src = audioCtx.createMediaElementSource(videoEl);
        src.connect(dest);
      } catch {
        // Video has no audio track; continue silent video export cleanly
      }
    }
  }

  if (audioUrl) {
    audioEl = document.createElement('audio');
    audioEl.src = audioUrl;
    audioEl.crossOrigin = 'anonymous';
    await new Promise<void>((resolve) => {
      if (!audioEl) return resolve();
      audioEl.oncanplaythrough = () => resolve();
      audioEl.onerror = () => resolve();
    });
    try {
      const src = audioCtx.createMediaElementSource(audioEl);
      src.connect(dest);
    } catch {
      // Ignore if audio routing unavailable
    }
  }

  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const { mimeType, extension } = getSupportedVideoMimeType(quality.format);
  const bps = quality.bitrateMbps * 1_000_000;

  const recorder = MediaRecorder.isTypeSupported(mimeType)
    ? new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: bps,
      })
    : new MediaRecorder(combinedStream, { videoBitsPerSecond: bps });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<ExportResult>((resolve, reject) => {
    let rafId = 0;
    let stopped = false;

    const cleanup = () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      if (videoEl) {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      }
      if (audioEl) {
        audioEl.pause();
        audioEl.removeAttribute('src');
        audioEl.load();
      }
      void audioCtx.close().catch(() => {});
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          cleanup();
          if (recorder.state !== 'inactive') recorder.stop();
          reject(new Error('Export cancelled.'));
        },
        { once: true }
      );
    }

    recorder.onstop = () => {
      cleanup();
      resolve({
        blob: new Blob(chunks, { type: mimeType }),
        mimeType,
        extension,
      });
    };

    recorder.onerror = () => {
      cleanup();
      reject(new Error('MediaRecorder encountered an error during export.'));
    };

    const startWall = performance.now();
    recorder.start(250);
    if (videoEl) void videoEl.play().catch(() => {});
    if (audioEl) void audioEl.play().catch(() => {});

    const step = () => {
      if (stopped) return;
      const elapsed = videoEl
        ? videoEl.currentTime
        : (performance.now() - startWall) / 1000;

      if (isSample || !videoEl) {
        renderSampleVideoScene(ctx, width, height, elapsed, durationSec);
      } else {
        renderVideoElementFrame(ctx, videoEl, width, height);
      }

      renderCaptionOverlay(
        ctx,
        width,
        height,
        elapsed,
        cues,
        style,
        false,
        durationSec,
        envelope,
        quality.fps
      );
      onProgress(Math.min(0.99, elapsed / Math.max(0.1, durationSec)));

      const finished =
        elapsed >= durationSec - 0.03 || (videoEl ? videoEl.ended : false);

      if (finished) {
        onProgress(1);
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  });
}
