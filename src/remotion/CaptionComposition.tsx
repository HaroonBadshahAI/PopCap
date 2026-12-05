import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
  Html5Audio,
  Html5Video,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  CaptionCue,
  CaptionStyleConfig,
  ProjectMedia,
} from '../types/caption';
import {
  buildRemotionPages,
  getSpringConfig,
  sampleEnvelopeEnergy,
} from './remotionBridge';

export interface CaptionCompositionProps extends Record<string, unknown> {
  media: ProjectMedia;
  cues: CaptionCue[];
  styleConfig: CaptionStyleConfig;
  showSafeZone: boolean;
}

const SAMPLE_PALETTES = [
  { a: '#09090B', b: '#17171B', accent: '#FF6A1A', label: '01 · Media Ingestion' },
  { a: '#0C0C0F', b: '#17171B', accent: '#FF8040', label: '02 · Acoustic Onset VAD' },
  { a: '#09090B', b: '#1F1F24', accent: '#FFD23F', label: '03 · Syllable Alignment' },
  { a: '#0C0C0F', b: '#17171B', accent: '#34D399', label: '04 · Remotion Motion' },
];

const SampleMotionBackdrop: React.FC<{ durationSec: number }> = ({
  durationSec,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const progress = durationSec > 0 ? Math.min(1, t / durationSec) : 0;
  const sceneIdx = Math.min(3, Math.floor(t / 3.9));
  const pal = SAMPLE_PALETTES[sceneIdx];

  const sceneLocalSec = t - sceneIdx * 3.9;
  const sceneEnter = spring({
    frame: Math.round(sceneLocalSec * fps),
    fps,
    config: { damping: 18, stiffness: 140, mass: 0.8 },
  });

  const pulse = Math.sin(t * 3.2) * 8;
  const gridStep = Math.max(40, Math.round(width / 16));

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(135deg, ${pal.a} 0%, ${pal.b} 100%)`,
      }}
    >
      {/* Subtle architectural grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)`,
          backgroundSize: `${gridStep}px ${gridStep}px`,
        }}
      />

      {/* Scene label & animated geometry */}
      <AbsoluteFill
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: height * 0.12,
          transform: `scale(${0.96 + 0.04 * sceneEnter})`,
        }}
      >
        <div
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: Math.max(13, Math.round(height * 0.024)),
            fontWeight: 500,
            color: 'rgba(255,255,255,0.72)',
            marginBottom: Math.round(height * 0.05),
            letterSpacing: '0.04em',
          }}
        >
          {pal.label}
        </div>

        {sceneIdx === 0 && (
          <div
            style={{
              width: Math.min(width * 0.46, 460),
              height: Math.min(width * 0.46, 460) * 0.56,
              border: '2px solid rgba(255,255,255,0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: `${pal.accent}18`,
              borderRadius: 10,
            }}
          >
            <div
              style={{
                width: 84 + pulse * 0.8,
                height: 84 + pulse * 0.8,
                borderRadius: '9999px',
                border: `2.5px solid ${pal.accent}`,
              }}
            />
          </div>
        )}

        {sceneIdx === 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              height: height * 0.28,
            }}
          >
            {Array.from({ length: 24 }).map((_, i) => {
              const barH =
                22 +
                Math.abs(Math.sin(t * 5.2 + i * 0.48)) * (height * 0.2) +
                Math.cos(t * 2.7 + i * 0.2) * 10;
              return (
                <div
                  key={i}
                  style={{
                    width: Math.max(8, Math.round((width * 0.45) / 28)),
                    height: Math.max(12, barH),
                    borderRadius: 3,
                    background:
                      i % 3 === 0 ? pal.accent : 'rgba(255,255,255,0.28)',
                  }}
                />
              );
            })}
          </div>
        )}

        {sceneIdx === 2 && (
          <div
            style={{
              position: 'relative',
              width: 280,
              height: 220,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {[1, 2, 3].map((r) => (
              <div
                key={r}
                style={{
                  position: 'absolute',
                  width: r * 78 + Math.sin(t * 2.5 + r) * 10,
                  height: r * 78 + Math.sin(t * 2.5 + r) * 10,
                  borderRadius: '9999px',
                  border:
                    r === 2
                      ? `3px solid ${pal.accent}`
                      : '1.5px solid rgba(255,255,255,0.18)',
                }}
              />
            ))}
          </div>
        )}

        {sceneIdx === 3 && (
          <div
            style={{
              width: Math.min(width * 0.48, 440),
              height: 112,
              background: 'rgba(255,255,255,0.06)',
              border: '1.5px solid rgba(255,255,255,0.18)',
              borderRadius: 10,
              padding: '24px 24px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
            }}
          >
            <div
              style={{
                width: '100%',
                height: 8,
                background: 'rgba(255,255,255,0.12)',
                borderRadius: 4,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.round((0.25 + 0.75 * progress) * 100)}%`,
                  height: '100%',
                  background: pal.accent,
                }}
              />
            </div>
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

interface DisplayToken {
  text: string;
  startSec: number;
  endSec: number;
}

export const CaptionComposition: React.FC<CaptionCompositionProps> = ({
  media,
  cues,
  styleConfig,
  showSafeZone,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const currentTime = frame / fps;
  const currentTimeMs = currentTime * 1000;
  const scaleFactor = height / 720;

  const springCfg = useMemo(
    () => getSpringConfig(styleConfig.tempo || 'snappy'),
    [styleConfig.tempo]
  );

  // Use @remotion/captions TikTok pages when preset is tiktok-bounce
  const tiktokPages = useMemo(() => {
    if (styleConfig.preset !== 'tiktok-bounce') return [];
    return buildRemotionPages(cues, styleConfig.combineTokensMs || 1100);
  }, [cues, styleConfig.preset, styleConfig.combineTokensMs]);

  const activeTokensInfo = useMemo<{
    key: string;
    startSec: number;
    endSec: number;
    tokens: DisplayToken[];
  } | null>(() => {
    if (styleConfig.preset === 'tiktok-bounce' && tiktokPages.length > 0) {
      const page = tiktokPages.find(
        (p) =>
          currentTimeMs >= p.startMs &&
          currentTimeMs <= p.startMs + p.durationMs
      );
      if (!page) return null;
      return {
        key: `tt-${page.startMs}`,
        startSec: page.startMs / 1000,
        endSec: (page.startMs + page.durationMs) / 1000,
        tokens: page.tokens.map((t) => ({
          text: t.text.trim(),
          startSec: t.fromMs / 1000,
          endSec: t.toMs / 1000,
        })),
      };
    }

    const activeCue = cues.find(
      (c) => currentTime >= c.start && currentTime <= c.end
    );
    if (!activeCue || activeCue.words.length === 0) return null;
    return {
      key: activeCue.id,
      startSec: activeCue.start,
      endSec: activeCue.end,
      tokens: activeCue.words.map((w) => ({
        text: w.text,
        startSec: w.start,
        endSec: w.end,
      })),
    };
  }, [cues, currentTime, currentTimeMs, styleConfig.preset, tiktokPages]);

  const hasSeparateAudio = Boolean(
    media.audioUrl && media.videoUrl && media.videoUrl !== media.audioUrl
  );

  // Entry spring & motion curve
  const entryProgress = useMemo(() => {
    if (!activeTokensInfo) return 1;
    const localFrame = Math.max(
      0,
      Math.round((currentTime - activeTokensInfo.startSec) * fps)
    );
    return spring({
      frame: localFrame,
      fps,
      config: springCfg,
    });
  }, [activeTokensInfo, currentTime, fps, springCfg]);

  let translateY = 0;
  let translateX = 0;
  let blockScale = 1;
  let blockOpacity = 1;
  let blockBlur = 0;

  if (activeTokensInfo) {
    switch (styleConfig.motion) {
      case 'spring-pop':
      case 'scale-bounce':
        blockScale = interpolate(entryProgress, [0, 1], [0.88, 1]);
        blockOpacity = interpolate(entryProgress, [0, 1], [0.45, 1], {
          extrapolateRight: 'clamp',
        });
        break;
      case 'fade-up':
        translateY = interpolate(entryProgress, [0, 1], [14 * scaleFactor, 0]);
        blockOpacity = interpolate(entryProgress, [0, 1], [0.4, 1], {
          extrapolateRight: 'clamp',
        });
        break;
      case 'slide-in':
        translateX = interpolate(entryProgress, [0, 1], [-22 * scaleFactor, 0]);
        blockOpacity = interpolate(entryProgress, [0, 1], [0.4, 1], {
          extrapolateRight: 'clamp',
        });
        break;
      case 'blur-reveal': {
        const linear = Math.min(
          1,
          Math.max(0, (currentTime - activeTokensInfo.startSec) / 0.16)
        );
        const eased = Easing.out(Easing.cubic)(linear);
        blockBlur = (1 - eased) * 5 * scaleFactor;
        blockOpacity = 0.45 + 0.55 * eased;
        break;
      }
      case 'word-pop':
      case 'none':
      default:
        break;
    }
  }

  const fontSize = Math.max(16, Math.round(styleConfig.fontSize * scaleFactor));
  const strokePx = styleConfig.strokeWidth * scaleFactor;
  const hasWordHighlight =
    styleConfig.preset === 'word-highlight' ||
    styleConfig.preset === 'tiktok-bounce' ||
    styleConfig.preset === 'kinetic-pop' ||
    styleConfig.preset === 'typewriter-glow' ||
    styleConfig.motion === 'word-pop' ||
    styleConfig.useHighlightPill;

  const bgHex = styleConfig.bgColor.replace('#', '');
  const bgInt = parseInt(bgHex.length === 3 ? bgHex.split('').map((c) => c + c).join('') : bgHex, 16);
  const bgRgba = Number.isNaN(bgInt)
    ? `rgba(18, 18, 20, ${styleConfig.bgOpacity})`
    : `rgba(${(bgInt >> 16) & 255}, ${(bgInt >> 8) & 255}, ${bgInt & 255}, ${styleConfig.bgOpacity})`;

  const progressRatio = interpolate(
    frame,
    [0, Math.max(1, durationInFrames - 1)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const audioBars = useMemo(() => {
    if (!styleConfig.showAudioBars) return [];
    return sampleEnvelopeEnergy(media.envelope, currentTime, 18);
  }, [media.envelope, currentTime, styleConfig.showAudioBars]);

  // Vertical position styling
  const verticalStyle: React.CSSProperties =
    styleConfig.position === 'top'
      ? {
          top: `${styleConfig.marginY}%`,
          justifyContent: 'flex-start',
        }
      : styleConfig.position === 'center'
        ? {
            top: '50%',
            transform: `translateY(-50%) translate3d(${translateX}px, ${translateY}px, 0) scale(${blockScale})`,
          }
        : {
            bottom: `${styleConfig.marginY}%`,
            justifyContent: 'flex-end',
          };

  const containerTransform =
    styleConfig.position === 'center'
      ? `translateY(-50%) translate3d(${translateX}px, ${translateY}px, 0) scale(${blockScale})`
      : `translate3d(${translateX}px, ${translateY}px, 0) scale(${blockScale})`;

  return (
    <AbsoluteFill style={{ backgroundColor: '#09090B' }}>
      {/* Base Media Layer */}
      {media.isSample || !media.videoUrl ? (
        <SampleMotionBackdrop durationSec={media.durationSec} />
      ) : (
        <Html5Video
          src={media.videoUrl}
          muted={hasSeparateAudio}
          volume={hasSeparateAudio ? 0 : 1}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      )}

      {/* Synchronized Audio Track (Sample WAV or separate Voiceover) */}
      {media.audioUrl && <Html5Audio src={media.audioUrl} />}

      {/* Optional Remotion Top Reading Progress Bar */}
      {styleConfig.showProgressBar && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: Math.max(4, Math.round(5 * scaleFactor)),
            backgroundColor: 'rgba(255,255,255,0.14)',
            zIndex: 15,
          }}
        >
          <div
            style={{
              width: `${progressRatio * 100}%`,
              height: '100%',
              backgroundColor: styleConfig.highlightColor,
            }}
          />
        </div>
      )}

      {/* Optional Audio Spectrum Layer driven by real RMS Envelope */}
      {styleConfig.showAudioBars && audioBars.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: styleConfig.position === 'top' ? undefined : Math.round(24 * scaleFactor),
            bottom: styleConfig.position === 'top' ? Math.round(24 * scaleFactor) : undefined,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: Math.max(3, Math.round(4 * scaleFactor)),
            padding: `${Math.round(6 * scaleFactor)}px ${Math.round(12 * scaleFactor)}px`,
            borderRadius: Math.round(8 * scaleFactor),
            backgroundColor: 'rgba(18, 18, 20, 0.72)',
            border: '1px solid rgba(255,255,255,0.12)',
            zIndex: 12,
          }}
        >
          {audioBars.map((val, idx) => (
            <div
              key={idx}
              style={{
                width: Math.max(3, Math.round(3.5 * scaleFactor)),
                height: Math.max(
                  4,
                  Math.round(val * 28 * scaleFactor)
                ),
                borderRadius: 2,
                backgroundColor:
                  idx >= 6 && idx <= 11
                    ? styleConfig.highlightColor
                    : 'rgba(255,255,255,0.5)',
              }}
            />
          ))}
        </div>
      )}

      {/* Safe Zone 8% Margin Guide */}
      {showSafeZone && (
        <div
          style={{
            position: 'absolute',
            left: '8%',
            right: '8%',
            top: '8%',
            bottom: '8%',
            border: '1.5px dashed rgba(255, 106, 26, 0.6)',
            pointerEvents: 'none',
            zIndex: 30,
          }}
        />
      )}

      {/* Active Caption Overlay */}
      {activeTokensInfo && (
        <div
          style={{
            position: 'absolute',
            left: '8%',
            right: '8%',
            ...verticalStyle,
            transform: containerTransform,
            opacity: blockOpacity,
            filter: blockBlur > 0.1 ? `blur(${blockBlur}px)` : undefined,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            zIndex: 20,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'center',
              columnGap: Math.round(fontSize * 0.28),
              rowGap: Math.round(fontSize * 0.18),
              padding:
                styleConfig.bgOpacity > 0.02
                  ? `${Math.round(10 * scaleFactor)}px ${Math.round(18 * scaleFactor)}px`
                  : `${Math.round(4 * scaleFactor)}px`,
              borderRadius: Math.round(10 * scaleFactor),
              backgroundColor:
                styleConfig.bgOpacity > 0.02 ? bgRgba : 'transparent',
              borderLeft:
                styleConfig.preset === 'broadcast-bar'
                  ? `${Math.max(4, Math.round(5 * scaleFactor))}px solid ${styleConfig.highlightColor}`
                  : undefined,
              maxWidth: '100%',
              textAlign: 'center',
            }}
          >
            {activeTokensInfo.tokens.map((token, idx) => {
              const displayText = styleConfig.uppercase
                ? token.text.toUpperCase()
                : token.text;
              const isActive =
                currentTime >= token.startSec && currentTime <= token.endSec;
              const isFuture = currentTime < token.startSec;

              const wordLocalFrame = Math.max(
                0,
                Math.round((currentTime - token.startSec) * fps)
              );
              const wordSpring = isActive
                ? spring({
                    frame: wordLocalFrame,
                    fps,
                    config: springCfg,
                  })
                : 0;

              const popScale =
                isActive &&
                (styleConfig.motion === 'word-pop' ||
                  styleConfig.motion === 'scale-bounce' ||
                  styleConfig.preset === 'kinetic-pop' ||
                  styleConfig.preset === 'tiktok-bounce')
                  ? 1 + (1 - Math.abs(wordSpring * 2 - 1)) * 0.13
                  : 1;

              // Progressive typewriter opacity
              const tokenOpacity =
                styleConfig.preset === 'typewriter-glow' && isFuture
                  ? 0.28
                  : 1;

              const usePill =
                isActive &&
                (styleConfig.useHighlightPill ||
                  styleConfig.preset === 'tiktok-bounce');

              const wordColor =
                hasWordHighlight && isActive && !usePill
                  ? styleConfig.highlightColor
                  : styleConfig.textColor;

              return (
                <span
                  key={`${activeTokensInfo.key}-${idx}`}
                  style={{
                    display: 'inline-block',
                    fontFamily: `"${styleConfig.fontFamily}", "InterDisplay", "Inter", sans-serif`,
                    fontSize,
                    fontWeight: styleConfig.fontWeight,
                    lineHeight: 1.24,
                    color: wordColor,
                    opacity: tokenOpacity,
                    transform: `scale(${popScale})`,
                    transformOrigin: 'center center',
                    padding: usePill
                      ? `${Math.round(2 * scaleFactor)}px ${Math.round(8 * scaleFactor)}px`
                      : undefined,
                    borderRadius: usePill ? Math.round(7 * scaleFactor) : undefined,
                    backgroundColor: usePill
                      ? styleConfig.highlightBoxColor
                      : 'transparent',
                    WebkitTextStroke:
                      strokePx > 0
                        ? `${strokePx * 2}px #09090B`
                        : undefined,
                    paintOrder: 'stroke fill',
                    textShadow: `0 ${Math.round(2 * scaleFactor)}px ${Math.round(8 * scaleFactor)}px rgba(0, 0, 0, 0.72)`,
                  }}
                >
                  {displayText}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
