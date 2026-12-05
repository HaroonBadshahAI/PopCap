import {
  AspectRatioMode,
  CaptionCue,
  CaptionPresetId,
  CaptionStyleConfig,
} from '../types/caption';

export const STYLE_PRESETS: Record<
  CaptionPresetId,
  { label: string; description: string; config: CaptionStyleConfig }
> = {
  simple: {
    label: 'Simple Clean',
    description: 'Broadcast-ready subtitle with soft dark backing',
    config: {
      preset: 'simple',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 32,
      fontWeight: 600,
      position: 'bottom',
      marginY: 10,
      textColor: '#FFFFFF',
      highlightColor: '#60A5FA',
      bgColor: '#090B10',
      bgOpacity: 0.72,
      strokeWidth: 0,
      motion: 'none',
      uppercase: false,
    },
  },
  'lower-third': {
    label: 'Editorial Lower',
    description: 'Crisp serif/sans subtitle with smooth upward reveal',
    config: {
      preset: 'lower-third',
      fontFamily: 'Lora',
      fontSize: 33,
      fontWeight: 600,
      position: 'bottom',
      marginY: 11,
      textColor: '#F8FAFC',
      highlightColor: '#FBBF24',
      bgColor: '#090B10',
      bgOpacity: 0.55,
      strokeWidth: 1,
      motion: 'fade-up',
      uppercase: false,
    },
  },
  'word-highlight': {
    label: 'Word Highlight',
    description: 'Highlights each spoken word in sync with voiceover',
    config: {
      preset: 'word-highlight',
      fontFamily: 'Outfit',
      fontSize: 36,
      fontWeight: 700,
      position: 'bottom',
      marginY: 12,
      textColor: '#E2E8F0',
      highlightColor: '#3B82F6',
      bgColor: '#0B0D12',
      bgOpacity: 0.78,
      strokeWidth: 2,
      motion: 'fade-up',
      uppercase: false,
    },
  },
  'kinetic-pop': {
    label: 'Kinetic Pop',
    description: 'High-impact creator captions with active word bounce',
    config: {
      preset: 'kinetic-pop',
      fontFamily: 'Oswald',
      fontSize: 42,
      fontWeight: 700,
      position: 'center',
      marginY: 14,
      textColor: '#FFFFFF',
      highlightColor: '#FACC15',
      bgColor: '#000000',
      bgOpacity: 0,
      strokeWidth: 4,
      motion: 'word-pop',
      uppercase: true,
    },
  },
  'minimal-box': {
    label: 'Minimal Crisp',
    description: 'Subtle shadow-only caption with zero background box',
    config: {
      preset: 'minimal-box',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 30,
      fontWeight: 600,
      position: 'bottom',
      marginY: 9,
      textColor: '#FFFFFF',
      highlightColor: '#93C5FD',
      bgColor: '#000000',
      bgOpacity: 0,
      strokeWidth: 2.5,
      motion: 'slide-in',
      uppercase: false,
    },
  },
};

export function getTargetDimensions(
  sourceWidth: number,
  sourceHeight: number,
  aspectMode: AspectRatioMode
): { width: number; height: number } {
  const safeW = sourceWidth || 1280;
  const safeH = sourceHeight || 720;

  switch (aspectMode) {
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
      return { width: 720, height: 1280 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case 'original':
    default: {
      const scale = Math.min(1, 1280 / Math.max(safeW, safeH));
      return {
        width: Math.max(320, Math.round(safeW * scale)),
        height: Math.max(320, Math.round(safeH * scale)),
      };
    }
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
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
  if (Number.isNaN(num)) return `rgba(9, 11, 16, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Draws the procedural multi-scene studio backdrop when previewing the built-in sample project
 * (demonstrating scene transitions + caption alignment cleanly without external video codecs).
 */
export function renderSampleVideoScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  durationSec: number
): void {
  const progress = durationSec > 0 ? (currentTime % durationSec) / durationSec : 0;
  const sceneIdx = Math.min(3, Math.floor(currentTime / 3.9));

  const palettes = [
    { a: '#0F172A', b: '#1E293B', accent: '#3B82F6', label: '01 · Media Ingestion' },
    { a: '#111827', b: '#1F2937', accent: '#0EA5E9', label: '02 · Acoustic Onset VAD' },
    { a: '#131620', b: '#1E2233', accent: '#6366F1', label: '03 · Syllable Alignment' },
    { a: '#0D131A', b: '#182430', accent: '#10B981', label: '04 · Styled Export' },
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

  // Animated focal geometry per scene
  ctx.save();
  const cx = width / 2;
  const cy = height * 0.44;
  const pulse = Math.sin(currentTime * 3.2) * 8;

  if (sceneIdx === 0) {
    // Camera frame / viewfinder brackets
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
    // Live frequency spectrum bars
    const bars = 28;
    const totalW = Math.min(width * 0.62, 560);
    const barW = totalW / bars - 5;
    for (let i = 0; i < bars; i++) {
      const h =
        24 +
        Math.abs(Math.sin(currentTime * 5.2 + i * 0.48)) * (height * 0.22) +
        Math.cos(currentTime * 2.7 + i * 0.2) * 14;
      ctx.fillStyle = i % 3 === 0 ? pal.accent : 'rgba(255,255,255,0.28)';
      ctx.fillRect(
        cx - totalW / 2 + i * (barW + 5),
        cy - h / 2,
        barW,
        h
      );
    }
  } else if (sceneIdx === 2) {
    // Concentric alignment rings
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        r * 46 + Math.sin(currentTime * 2.5 + r) * 6,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle =
        r === 2 ? pal.accent : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = r === 2 ? 3 : 1.5;
      ctx.stroke();
    }
  } else {
    // Clean export progress frame
    const cardW = Math.min(width * 0.48, 440);
    const cardH = 120;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH);
    ctx.strokeRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(
      cx - cardW / 2 + 24,
      cy + 14,
      (cardW - 48) * (0.25 + 0.75 * progress),
      8
    );
  }

  // Subtle scene marker text
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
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
  ctx.fillStyle = '#07090D';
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
    // Cover-crop cleanly for social/vertical aspect ratios while preserving center focus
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
 * Renders the active CaptionCue onto a 2D canvas with crisp typography,
 * optional backdrop box, stroke, word-by-word highlight, and smooth motion.
 */
export function renderCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  currentTime: number,
  cues: CaptionCue[],
  style: CaptionStyleConfig,
  showSafeZone = false
): void {
  if (showSafeZone) {
    ctx.save();
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    const padX = width * 0.08;
    const padY = height * 0.08;
    ctx.strokeRect(padX, padY, width - padX * 2, height - padY * 2);
    ctx.restore();
  }

  const activeCue = cues.find(
    (c) => currentTime >= c.start && currentTime <= c.end
  );
  if (!activeCue || activeCue.words.length === 0) return;

  const scaleFactor = height / 720;
  const fontSize = Math.max(16, Math.round(style.fontSize * scaleFactor));
  const lineHeight = Math.round(fontSize * 1.28);
  const maxWidth = width * 0.82;

  ctx.save();
  ctx.font = `${style.fontWeight} ${fontSize}px "${style.fontFamily}", "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Entry animation progress
  const elapsed = Math.max(0, currentTime - activeCue.start);
  const animProgress = easeOutCubic(Math.min(1, elapsed / 0.14));

  let offsetY = 0;
  let offsetX = 0;
  let alpha = 1;

  if (style.motion === 'fade-up') {
    offsetY = (1 - animProgress) * 12 * scaleFactor;
    alpha = 0.3 + 0.7 * animProgress;
  } else if (style.motion === 'slide-in') {
    offsetX = (1 - animProgress) * -16 * scaleFactor;
    alpha = 0.3 + 0.7 * animProgress;
  } else if (style.motion === 'word-pop') {
    alpha = 1;
  }

  ctx.globalAlpha = alpha;

  // Build wrapped lines of words
  const spaceW = ctx.measureText(' ').width;
  interface MeasuredWord {
    text: string;
    width: number;
    isActive: boolean;
    isPast: boolean;
    wordProgress: number;
  }
  interface Line {
    words: MeasuredWord[];
    totalWidth: number;
  }

  const lines: Line[] = [];
  let currentLine: MeasuredWord[] = [];
  let currentLineWidth = 0;

  for (const w of activeCue.words) {
    const displayText = style.uppercase ? w.text.toUpperCase() : w.text;
    const wordW = ctx.measureText(displayText).width;
    const isActive = currentTime >= w.start && currentTime <= w.end;
    const isPast = currentTime > w.end;
    const wordProgress = isActive
      ? easeOutCubic(Math.min(1, (currentTime - w.start) / 0.12))
      : 1;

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
      isPast,
      wordProgress,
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

  // Optional clean translucent backdrop behind caption block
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
  }

  const hasWordHighlight =
    style.preset === 'word-highlight' ||
    style.preset === 'kinetic-pop' ||
    style.motion === 'word-pop';

  lines.forEach((line, lineIdx) => {
    const lineY =
      blockCenterY - totalBlockHeight / 2 + (lineIdx + 0.5) * lineHeight;
    let cursorX = width / 2 - line.totalWidth / 2 + offsetX;

    line.words.forEach((word, wordIdx) => {
      const wordCenterX = cursorX + word.width / 2;
      const popScale =
        style.motion === 'word-pop' && word.isActive
          ? 1 + (1 - Math.abs(word.wordProgress * 2 - 1)) * 0.14
          : 1;

      ctx.save();
      ctx.translate(wordCenterX, lineY);
      ctx.scale(popScale, popScale);
      ctx.textAlign = 'center';

      // Crisp shadow for readability on bright frames
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 8 * scaleFactor;
      ctx.shadowOffsetY = 2 * scaleFactor;

      if (style.strokeWidth > 0) {
        ctx.lineWidth = style.strokeWidth * 2 * scaleFactor;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#07090D';
        ctx.strokeText(word.text, 0, 0);
      }

      if (hasWordHighlight && word.isActive) {
        ctx.fillStyle = style.highlightColor;
      } else if (hasWordHighlight && word.isPast && style.preset === 'word-highlight') {
        ctx.fillStyle = style.textColor;
      } else {
        ctx.fillStyle = style.textColor;
      }

      ctx.fillText(word.text, 0, 0);
      ctx.restore();

      cursorX += word.width + (wordIdx < line.words.length - 1 ? spaceW : 0);
    });
  });

  ctx.restore();
}
