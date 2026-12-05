import {
  AspectRatioMode,
  CaptionCue,
  CaptionStyleConfig,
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
  onProgress: (ratio: number) => void;
  signal?: AbortSignal;
}

/**
 * Renders the video frames + burned-in styled captions + synced audio track
 * into a downloadable WebM video completely inside the browser.
 */
export async function exportCaptionedWebM({
  videoUrl,
  audioUrl,
  isSample,
  sourceWidth,
  sourceHeight,
  durationSec,
  cues,
  style,
  aspectMode,
  onProgress,
  signal,
}: ExportVideoParams): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video export is not supported in this browser.');
  }

  const { width, height } = getTargetDimensions(
    sourceWidth,
    sourceHeight,
    aspectMode
  );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize 2D export canvas.');

  const canvasStream = canvas.captureStream(30);

  // Set up offscreen media elements & audio routing
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const dest = audioCtx.createMediaStreamDestination();

  let videoEl: HTMLVideoElement | null = null;
  let audioEl: HTMLAudioElement | null = null;

  if (videoUrl && !isSample) {
    videoEl = document.createElement('video');
    videoEl.src = videoUrl;
    videoEl.crossOrigin = 'anonymous';
    videoEl.playsInline = true;
    videoEl.muted = !!audioUrl; // mute video if separate voiceover audio overrides it
    await new Promise<void>((resolve, reject) => {
      if (!videoEl) return resolve();
      videoEl.onloadeddata = () => resolve();
      videoEl.onerror = () => reject(new Error('Failed to load video for export.'));
    });

    if (!audioUrl) {
      try {
        const src = audioCtx.createMediaElementSource(videoEl);
        src.connect(dest);
      } catch {
        // Video may not contain an audio track; continue silent video export cleanly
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
      // Ignore if audio routing is unavailable
    }
  }

  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  const recorder = mimeType
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 4_500_000 })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<Blob>((resolve, reject) => {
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
      resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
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

      renderCaptionOverlay(ctx, width, height, elapsed, cues, style, false);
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
