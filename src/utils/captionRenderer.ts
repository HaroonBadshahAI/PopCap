import { Easing, interpolate, spring } from 'remotion';
import {
  AspectRatioMode,
  CaptionCue,
  CaptionStyleConfig,
  EnvelopeData,
  ExportResolution,
} from '../types/caption';
import {
  buildRemotionPages,
  getExportDimensions,
  getSpringConfig,
  sampleEnvelopeEnergy,
} from '../remotion/remotionBridge';

export { STYLE_PRESETS } from './captionPresets';

export function getTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  aspectMode: AspectRatioMode,
  resolution: ExportResolution = '720p'
): { width: number; height: number } {
  return getExportDimensions(sourceWidth, sourceHeight, aspectMode, resolution);
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(18, 18, 20, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Draws the procedural multi-scene studio backdrop when exporting the built-in sample project
 * (mirroring SampleMotionBackdrop in CaptionComposition.tsx).
 */
export function renderSampleVideoScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  durationSec: number
): void {
  const progress =
    durationSec > 0 ? Math.min(1, currentTime / durationSec) : 0;
  const sceneIdx = Math.min(3, Math.floor(currentTime / 3.9));

  const palettes = [
    { a: '#09090B', b: '#17171B', accent: '#FF6A1A', label: '01 · Media Ingestion' },
    { a: '#0C0C0F', b: '#17171B', accent: '#FF8040', label: '02 · Acoustic Onset VAD' },
    { a: '#09090B', b: '#1F1F24', accent: '#FFD23F', label: '03 · Syllable Alignment' },
    { a: '#0C0C0F', b: '#17171B', accent: '#34D399', label: '04 · Remotion Motion' },
  ];

  const pal = palettes[sceneIdx];
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, pal.a);
  grad.addColorStop(1, pal.b);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  const step = Math.max(40, Math.round(width / 16));
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  const cx = width / 2;
  const cy = height * 0.44;
  const pulse = Math.sin(currentTime * 3.2) * 8;

  if (sceneIdx === 0) {
    const boxW = Math.min(width * 0.46, 460);
    const boxH = boxW * 0.56;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);
    ctx.fillStyle = hexToRgba(pal.accent, 0.14);
    ctx.fillRect(cx - boxW / 2 + 12, cy - boxH / 2 + 12, boxW - 24, boxH - 24);
    ctx.beginPath();
    ctx.arc(cx, cy, 42 + pulse * 0.4, 0, Math.PI * 2);
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (sceneIdx === 1) {
    const bars = 24;
    const totalW = Math.min(width * 0.48, 520);
    const barW = totalW / bars - 5;
    for (let i = 0; i < bars; i++) {
      const h =
        22 +
        Math.abs(Math.sin(currentTime * 5.2 + i * 0.48)) * (height * 0.2) +
        Math.cos(currentTime * 2.7 + i * 0.2) * 10;
      ctx.fillStyle = i % 3 === 0 ? pal.accent : 'rgba(255,255,255,0.28)';
      ctx.fillRect(cx - totalW / 2 + i * (barW + 5), cy - h / 2, barW, h);
    }
  } else if (sceneIdx === 2) {
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        r * 39 + Math.sin(currentTime * 2.5 + r) * 5,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle =
        r === 2 ? pal.accent : 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = r === 2 ? 3 : 1.5;
      ctx.stroke();
    }
  } else {
    const cardW = Math.min(width * 0.48, 440);
    const cardH = 112;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH);
    ctx.strokeRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(
      cx - cardW / 2 + 24,
      cy + 16,
      (cardW - 48) * (0.25 + 0.75 * progress),
      8
    );
  }

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = `500 ${Math.max(13, Math.round(height * 0.024))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pal.label, cx, cy - Math.min(height * 0.22, 130));
  ctx.restore();
}

/**
 * Draws the uploaded HTMLVideoElement onto the canvas with cover/contain framing
 * matching the selected aspect ratio mode.
 */
export function renderVideoElementFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  canvasWidth: number,
  canvasHeight: number
): void {
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return;
  }

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const targetRatio = canvasWidth / canvasHeight;
  const videoRatio = vw / vh;

  let drawW = canvasWidth;
  let drawH = canvasHeight;
  let drawX = 0;
  let drawY = 0;

  if (Math.abs(targetRatio - videoRatio) > 0.02) {
    if (videoRatio > targetRatio) {
      drawH = canvasHeight;
      drawW = canvasHeight * videoRatio;
      drawX = (canvasWidth - drawW) / 2;
    } else {
      drawW = canvasWidth;
      drawH = canvasWidth / videoRatio;
      drawY = (canvasHeight - drawH) / 2;
    }
  }

  ctx.drawImage(video, drawX, drawY, drawW, drawH);
}

/**
 * Renders the active caption layer & Remotion overlays onto a 2D export canvas,
 * using the exact same Remotion `spring()`, `interpolate()`, and `@remotion/captions`
 * TikTok paging math as `CaptionComposition.tsx`.
 */
export function renderCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  cues: CaptionCue[],
  style: CaptionStyleConfig,
  showSafeZone = false,
  durationSec = 16,
  envelope?: EnvelopeData | null,
  fps = 30
): void {
  const scaleFactor = height / 720;

  // Optional Top Progress Bar
  if (style.showProgressBar && durationSec > 0) {
    const barH = Math.max(4, Math.round(5 * scaleFactor));
    const ratio = Math.max(0, Math.min(1, currentTime / durationSec));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillStyle = style.highlightColor;
    ctx.fillRect(0, 0, width * ratio, barH);
  }

  // Optional Audio Spectrum Overlay
  if (style.showAudioBars) {
    const bars = sampleEnvelopeEnergy(envelope, currentTime, 18);
    const barW = Math.max(3, Math.round(3.5 * scaleFactor));
    const gap = Math.max(3, Math.round(4 * scaleFactor));
    const padX = Math.round(12 * scaleFactor);
    const padY = Math.round(6 * scaleFactor);
    const pillW = bars.length * barW + (bars.length - 1) * gap + padX * 2;
    const pillH = Math.round(32 * scaleFactor) + padY * 2;
    const pillX = width / 2 - pillW / 2;
    const pillY =
      style.position === 'top'
        ? height - Math.round(24 * scaleFactor) - pillH
        : Math.round(24 * scaleFactor);

    ctx.save();
    ctx.fillStyle = 'rgba(18, 18, 20, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, Math.round(8 * scaleFactor));
    ctx.fill();
    ctx.stroke();

    bars.forEach((val, idx) => {
      const h = Math.max(4, Math.round(val * 28 * scaleFactor));
      const bx = pillX + padX + idx * (barW + gap);
      const by = pillY + pillH / 2 - h / 2;
      ctx.fillStyle =
        idx >= 6 && idx <= 11 ? style.highlightColor : 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, h, 2);
      ctx.fill();
    });
    ctx.restore();
  }

  if (showSafeZone) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 106, 26, 0.6)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    const padX = width * 0.08;
    const padY = height * 0.08;
    ctx.strokeRect(padX, padY, width - padX * 2, height - padY * 2);
    ctx.restore();
  }

  // Resolve active tokens via @remotion/captions TikTok pages or cue words
  interface Token {
    text: string;
    startSec: number;
    endSec: number;
  }

  let tokens: Token[] = [];
  let blockStartSec = 0;

  if (style.preset === 'tiktok-bounce') {
    const pages = buildRemotionPages(cues, style.combineTokensMs || 1100);
    const ms = currentTime * 1000;
    const page = pages.find(
      (p) => ms >= p.startMs && ms <= p.startMs + p.durationMs
    );
    if (!page) return;
    blockStartSec = page.startMs / 1000;
    tokens = page.tokens.map((t) => ({
      text: t.text.trim(),
      startSec: t.fromMs / 1000,
      endSec: t.toMs / 1000,
    }));
  } else {
    const activeCue = cues.find(
      (c) => currentTime >= c.start && currentTime <= c.end
    );
    if (!activeCue || activeCue.words.length === 0) return;
    blockStartSec = activeCue.start;
    tokens = activeCue.words.map((w) => ({
      text: w.text,
      startSec: w.start,
      endSec: w.end,
    }));
  }

  if (tokens.length === 0) return;

  const fontSize = Math.max(16, Math.round(style.fontSize * scaleFactor));
  const lineHeight = Math.round(fontSize * 1.28);
  const maxWidth = width * 0.82;

  ctx.save();
  ctx.font = `${style.fontWeight} ${fontSize}px "${style.fontFamily}", "InterDisplay", "Inter", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const springCfg = getSpringConfig(style.tempo || 'snappy');
  const localFrame = Math.max(0, Math.round((currentTime - blockStartSec) * fps));
  const entryProgress = spring({
    frame: localFrame,
    fps,
    config: springCfg,
  });

  let offsetY = 0;
  let offsetX = 0;
  let alpha = 1;
  let blockScale = 1;

  if (style.motion === 'spring-pop' || style.motion === 'scale-bounce') {
    blockScale = interpolate(entryProgress, [0, 1], [0.88, 1]);
    alpha = interpolate(entryProgress, [0, 1], [0.45, 1], {
      extrapolateRight: 'clamp',
    });
  } else if (style.motion === 'fade-up') {
    offsetY = interpolate(entryProgress, [0, 1], [14 * scaleFactor, 0]);
    alpha = interpolate(entryProgress, [0, 1], [0.4, 1], {
      extrapolateRight: 'clamp',
    });
  } else if (style.motion === 'slide-in') {
    offsetX = interpolate(entryProgress, [0, 1], [-22 * scaleFactor, 0]);
    alpha = interpolate(entryProgress, [0, 1], [0.4, 1], {
      extrapolateRight: 'clamp',
    });
  } else if (style.motion === 'blur-reveal') {
    const linear = Math.min(1, Math.max(0, (currentTime - blockStartSec) / 0.16));
    const eased = Easing.out(Easing.cubic)(linear);
    alpha = 0.45 + 0.55 * eased;
  }

  ctx.globalAlpha = alpha;

  const spaceW = ctx.measureText(' ').width;
  interface MeasuredWord {
    text: string;
    width: number;
    isActive: boolean;
    isFuture: boolean;
    wordSpring: number;
  }
  interface Line {
    words: MeasuredWord[];
    totalWidth: number;
  }

  const lines: Line[] = [];
  let currentLine: MeasuredWord[] = [];
  let currentLineWidth = 0;

  for (const w of tokens) {
    const displayText = style.uppercase ? w.text.toUpperCase() : w.text;
    const wordW = ctx.measureText(displayText).width;
    const isActive = currentTime >= w.startSec && currentTime <= w.endSec;
    const isFuture = currentTime < w.startSec;
    const wordFrame = Math.max(0, Math.round((currentTime - w.startSec) * fps));
    const wordSpring = isActive
      ? spring({ frame: wordFrame, fps, config: springCfg })
      : 0;

    const addedW = (currentLine.length > 0 ? spaceW : 0) + wordW;
    if (currentLine.length > 0 && currentLineWidth + addedW > maxWidth) {
      lines.push({ words: currentLine, totalWidth: currentLineWidth });
      currentLine = [];
      currentLineWidth = 0;
    }

    currentLine.push({
      text: displayText,
      width: wordW,
      isActive,
      isFuture,
      wordSpring,
    });
    currentLineWidth += (currentLine.length > 1 ? spaceW : 0) + wordW;
  }
  if (currentLine.length > 0) {
    lines.push({ words: currentLine, totalWidth: currentLineWidth });
  }

  const totalBlockHeight = lines.length * lineHeight;
  let blockCenterY = height * 0.5;
  if (style.position === 'bottom') {
    blockCenterY = height * (1 - style.marginY / 100) - totalBlockHeight / 2;
  } else if (style.position === 'top') {
    blockCenterY = height * (style.marginY / 100) + totalBlockHeight / 2;
  }
  blockCenterY += offsetY;

  ctx.translate(width / 2 + offsetX, blockCenterY);
  ctx.scale(blockScale, blockScale);
  ctx.translate(-(width / 2 + offsetX), -blockCenterY);

  // Backdrop box
  if (style.bgOpacity > 0.02) {
    const maxLineW = Math.max(...lines.map((l) => l.totalWidth));
    const padX = Math.round(18 * scaleFactor);
    const padY = Math.round(10 * scaleFactor);
    const boxW = maxLineW + padX * 2;
    const boxH = totalBlockHeight + padY * 2;
    const boxX = width / 2 - boxW / 2 + offsetX;
    const boxY = blockCenterY - boxH / 2;
    const radius = Math.round(10 * scaleFactor);

    ctx.fillStyle = hexToRgba(style.bgColor, style.bgOpacity);
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, radius);
    ctx.fill();

    if (style.preset === 'broadcast-bar') {
      ctx.fillStyle = style.highlightColor;
      ctx.fillRect(
        boxX,
        boxY,
        Math.max(4, Math.round(5 * scaleFactor)),
        boxH
      );
    }
  }

  const hasWordHighlight =
    style.preset === 'word-highlight' ||
    style.preset === 'tiktok-bounce' ||
    style.preset === 'kinetic-pop' ||
    style.preset === 'typewriter-glow' ||
    style.motion === 'word-pop' ||
    style.useHighlightPill;

  lines.forEach((line, lineIdx) => {
    const lineY =
      blockCenterY - totalBlockHeight / 2 + (lineIdx + 0.5) * lineHeight;
    let cursorX = width / 2 - line.totalWidth / 2 + offsetX;

    line.words.forEach((word, wordIdx) => {
      const wordCenterX = cursorX + word.width / 2;
      const shouldPop =
        word.isActive &&
        (style.motion === 'word-pop' ||
          style.motion === 'scale-bounce' ||
          style.preset === 'kinetic-pop' ||
          style.preset === 'tiktok-bounce');
      const popScale = shouldPop
        ? 1 + (1 - Math.abs(word.wordSpring * 2 - 1)) * 0.13
        : 1;

      const usePill =
        word.isActive &&
        (style.useHighlightPill || style.preset === 'tiktok-bounce');

      ctx.save();
      ctx.translate(wordCenterX, lineY);
      ctx.scale(popScale, popScale);
      ctx.textAlign = 'center';

      if (style.preset === 'typewriter-glow' && word.isFuture) {
        ctx.globalAlpha = alpha * 0.28;
      }

      if (usePill) {
        const pillPadX = Math.round(8 * scaleFactor);
        const pillPadY = Math.round(4 * scaleFactor);
        ctx.fillStyle = style.highlightBoxColor;
        ctx.beginPath();
        ctx.roundRect(
          -word.width / 2 - pillPadX,
          -fontSize * 0.58 - pillPadY * 0.5,
          word.width + pillPadX * 2,
          fontSize * 1.16 + pillPadY,
          Math.round(7 * scaleFactor)
        );
        ctx.fill();
      }

      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 8 * scaleFactor;
      ctx.shadowOffsetY = 2 * scaleFactor;

      if (style.strokeWidth > 0) {
        ctx.lineWidth = style.strokeWidth * 2 * scaleFactor;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090B';
        ctx.strokeText(word.text, 0, 0);
      }

      ctx.fillStyle =
        hasWordHighlight && word.isActive && !usePill
          ? style.highlightColor
          : style.textColor;

      ctx.fillText(word.text, 0, 0);
      ctx.restore();

      cursorX += word.width + (wordIdx < line.words.length - 1 ? spaceW : 0);
    });
  });

  ctx.restore();
}
