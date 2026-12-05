import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  AudioLines,
  Check,
  Download,
  Film,
  Layers,
  Play,
  Sliders,
  Sparkles,
  Subtitles,
} from 'lucide-react';
import {
  AnimationTempo,
  AspectRatioMode,
  CaptionPresetId,
} from '../types/caption';
import { STYLE_PRESETS } from '../utils/captionPresets';
import {
  computeTiltAngles,
  getDemoPhraseAtTime,
  HERO_DEMO_DURATION_SEC,
  sampleSpringCurve,
} from '../utils/landingMotion';
import { PopCapLogo } from './PopCapLogo';
import { InfoModalTab } from './HeaderBar';

interface LandingPageProps {
  onOpenStudio: (options?: {
    loadSample?: boolean;
    presetId?: CaptionPresetId;
  }) => void;
  onOpenInfoModal: (tab: InfoModalTab) => void;
}

const HERO_PRESET_IDS: CaptionPresetId[] = [
  'tiktok-bounce',
  'word-highlight',
  'simple',
  'kinetic-pop',
];

const ALL_PRESET_IDS: CaptionPresetId[] = [
  'simple',
  'word-highlight',
  'tiktok-bounce',
  'kinetic-pop',
  'lower-third',
  'typewriter-glow',
  'broadcast-bar',
];

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenStudio,
  onOpenInfoModal,
}) => {
  const [heroPresetId, setHeroPresetId] =
    useState<CaptionPresetId>('tiktok-bounce');
  const [showcasePresetId, setShowcasePresetId] =
    useState<CaptionPresetId>('tiktok-bounce');
  const [demoTimeSec, setDemoTimeSec] = useState(1.25);
  const [activeTempo, setActiveTempo] = useState<AnimationTempo>('bouncy');
  const [alignmentTab, setAlignmentTab] = useState<'dsp' | 'whisper'>('dsp');
  const [previewAspect, setPreviewAspect] = useState<AspectRatioMode>('16:9');
  const [exportQuality, setExportQuality] = useState<'720p' | '1080p'>('1080p');

  // Lightweight 20Hz clock driving the live hero & preset showcase previews
  useEffect(() => {
    const start = performance.now();
    const id = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      setDemoTimeSec(elapsed);
    }, 50);
    return () => window.clearInterval(id);
  }, []);

  const demoState = useMemo(
    () => getDemoPhraseAtTime(demoTimeSec),
    [demoTimeSec]
  );

  // Scroll-linked subtle 3D stage elevation
  const heroContainerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroContainerRef,
    offset: ['start start', 'end start'],
  });
  const scrollScale = useTransform(scrollYProgress, [0, 1], [1, 0.96]);

  // Smooth spring-damped pointer 3D tilt on the Hero Studio stage
  const rawRotateX = useMotionValue(2.5);
  const rawRotateY = useMotionValue(-2);
  const smoothRotateX = useSpring(rawRotateX, {
    stiffness: 170,
    damping: 24,
    mass: 0.7,
  });
  const smoothRotateY = useSpring(rawRotateY, {
    stiffness: 170,
    damping: 24,
    mass: 0.7,
  });

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    const { rotateX, rotateY } = computeTiltAngles(normX, normY, 5);
    rawRotateX.set(rotateX);
    rawRotateY.set(rotateY);
  };

  const handleStagePointerLeave = () => {
    rawRotateX.set(2.5);
    rawRotateY.set(-2);
  };

  // Spring trajectory SVG coordinates for Bento Card 2
  const springPoints = useMemo(
    () => sampleSpringCurve(activeTempo, 38),
    [activeTempo]
  );
  const springPathD = useMemo(() => {
    return springPoints
      .map((val, idx) => {
        const x = (idx / (springPoints.length - 1)) * 280;
        const y = 96 - val * 62;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [springPoints]);

  const heroPreset = STYLE_PRESETS[heroPresetId].config;
  const showcasePreset = STYLE_PRESETS[showcasePresetId].config;

  const waveformHeights = useMemo(() => {
    return Array.from({ length: 42 }).map((_, idx) => {
      const n = idx / 42;
      const islandMask =
        (n > 0.04 && n < 0.31) ||
        (n > 0.36 && n < 0.65) ||
        (n > 0.7 && n < 0.96)
          ? 1
          : 0.16;
      const harmonic =
        0.48 +
        0.34 * Math.abs(Math.sin(idx * 0.72 + demoTimeSec * 2.6)) +
        0.18 * Math.cos(idx * 1.4 - demoTimeSec * 1.8);
      return Math.round(Math.max(12, Math.min(100, islandMask * harmonic * 100)));
    });
  }, [demoTimeSec]);

  return (
    <div
      id="top"
      className="min-h-screen bg-[#09090B] text-[#F4F4F5] selection:bg-[#FF6A1A] selection:text-[#09090B]"
    >
      {/* Fixed 3-Zone Architectural Top Bar */}
      <header className="sticky top-0 z-40 h-14 px-6 border-b border-[#232329] bg-[#09090B]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 font-display text-[18px] font-extrabold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF6A1A] rounded"
          >
            <PopCapLogo size={26} />
            <span>PopCap</span>
          </a>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A1A1AA]"
          >
            <a
              href="#showcase"
              className="py-1 hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Showcase
            </a>
            <a
              href="#pipeline"
              className="py-1 hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Pipeline
            </a>
            <a
              href="#presets"
              className="py-1 hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Presets
            </a>
            <a
              href="#specs"
              className="py-1 hover:text-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
            >
              Specs
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onOpenStudio({ loadSample: false })}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF6A1A] text-[#09090B] hover:bg-[#FF8040] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF8040]"
            >
              Open Studio
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with 3D Interactive Multi-Plane Stage */}
      <section
        id="showcase"
        ref={heroContainerRef}
        className="relative pt-8 pb-16 lg:pt-10 lg:pb-22 px-6 overflow-x-clip"
      >
        {/* Subtle studio architectural grid & warm spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 68% 48% at 50% 18%, rgba(255, 106, 26, 0.11), transparent 72%), linear-gradient(to right, rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.025) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 56px 56px, 56px 56px',
          }}
        />

        <div className="relative max-w-7xl mx-auto">
          {/* Editorial Hero Typography */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
            className="text-center max-w-4xl mx-auto"
          >
            <p className="text-xs font-medium tracking-wide text-[#A1A1AA] mb-2.5">
              PopCap Studio · Acoustic Alignment & Remotion Motion
            </p>

            <h1
              style={{
                fontSize: 'clamp(2.25rem, 4.3vw, 3.85rem)',
                textWrap: 'balance',
              }}
              className="font-display font-extrabold tracking-tight leading-[1.03] text-[#F4F4F5]"
            >
              Voice-synced captions with{' '}
              <span className="text-[#FF6A1A]">studio motion.</span>
            </h1>

            <p className="mt-3.5 text-[15px] lg:text-[16px] text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
              Upload any clip up to 90 seconds, align your narration script with
              acoustic syllable detection or local browser speech recognition,
              and export frame-accurate Remotion captions.
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onOpenStudio({ loadSample: false })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF6A1A] hover:bg-[#FF8040] text-[#09090B] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF8040]"
              >
                Open PopCap Studio
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onOpenStudio({ loadSample: true })}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#17171B] hover:bg-[#1F1F24] border border-[#303038] text-[#F4F4F5] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6A1A]"
              >
                <Play
                  className="w-3.5 h-3.5 text-[#FF6A1A] fill-[#FF6A1A]"
                  aria-hidden="true"
                />
                Launch Sample Project
              </button>
            </div>
          </motion.div>

          {/* 3D Interactive Motion Viewport */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.12, ease: EASE_OUT_EXPO }}
            className="mt-7 lg:mt-8 max-w-[860px] mx-auto"
            style={{ perspective: '1400px' }}
          >
            <motion.div
              onPointerMove={handleStagePointerMove}
              onPointerLeave={handleStagePointerLeave}
              style={{
                rotateX: smoothRotateX,
                rotateY: smoothRotateY,
                scale: scrollScale,
              }}
              className="relative rounded-2xl border border-[#232329] bg-[#111114] p-3.5 sm:p-4 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)]"
            >
              {/* Layer 0: Studio Chrome Header inside 3D stage */}
              <div className="flex items-center justify-between gap-4 pb-3 mb-3 border-b border-[#232329]">
                <div className="flex items-center gap-3 min-w-0">
                  <PopCapLogo size={20} />
                  <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                    PopCap Stage Preview
                  </span>
                  <span className="hidden sm:inline text-xs text-[#71717A] font-mono-tabular">
                    · 1280×720 · 60fps
                  </span>
                </div>

                <div className="flex items-center gap-4 text-xs font-mono-tabular text-[#A1A1AA] shrink-0">
                  <span className="text-[#34D399]">Synced</span>
                  <span>
                    00:0{demoState.loopTimeSec.toFixed(2)} / 00:0
                    {HERO_DEMO_DURATION_SEC.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Inner 16:9 Stage Screen (flat compositing inside 3D tilted chassis prevents Z-plane clipping) */}
              <div className="relative aspect-[16/8.6] w-full rounded-xl overflow-hidden border border-[#232329] bg-[#09090B]">
                {/* Background Cinema Grid & Kinetic Orbit Geometry */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(135deg, #09090B 0%, #17171B 58%, #111114 100%)',
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-45"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
                    backgroundSize: '44px 44px',
                  }}
                />

                {/* Animated Top Reading Progress Strip */}
                <div className="absolute top-0 inset-x-0 h-1 bg-white/10 z-20">
                  <div
                    className="h-full bg-[#FF6A1A] transition-[width] duration-75 ease-linear"
                    style={{
                      width: `${Math.round(demoState.progress * 100)}%`,
                    }}
                  />
                </div>

                {/* Perimeter Motion Telemetry Strip */}
                <div className="hidden sm:flex items-center justify-between px-5 pt-4 text-xs text-[#A1A1AA] relative z-20">
                  <div className="flex items-center gap-2 font-mono-tabular">
                    <AudioLines
                      className="w-3.5 h-3.5 text-[#FF6A1A]"
                      aria-hidden="true"
                    />
                    <span>Acoustic VAD Onset · 120Hz Envelope</span>
                  </div>
                  <div className="font-mono-tabular text-[#71717A]">
                    Preset: {STYLE_PRESETS[heroPresetId].label}
                  </div>
                </div>

                {/* Central Animated Cinema Target Geometry */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center pointer-events-none pb-8"
                >
                  <motion.div
                    animate={{
                      rotateZ: [0, 90, 180, 270, 360],
                    }}
                    transition={{
                      duration: 28,
                      repeat: Infinity,
                      ease: 'linear',
                    }}
                    className="w-44 h-44 sm:w-56 sm:h-56 rounded-full border border-[#FF6A1A]/25 flex items-center justify-center"
                  >
                    <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full border border-white/12 flex items-center justify-center">
                      <div className="w-14 h-14 rounded-full border border-[#FF6A1A]/35" />
                    </div>
                  </motion.div>
                </div>

                {/* Middle Plane: Real-Time Active PopCap Caption Layer */}
                <div className="absolute inset-0 flex items-center justify-center px-6 pb-10 z-20">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${demoState.phrase.id}-${heroPresetId}`}
                      initial={{ opacity: 0, y: 12, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                      className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 max-w-2xl text-center px-5 py-3 rounded-xl"
                      style={{
                        backgroundColor:
                          heroPreset.bgOpacity > 0.05
                            ? `rgba(18, 18, 20, ${heroPreset.bgOpacity})`
                            : 'transparent',
                        fontFamily: `"${heroPreset.fontFamily}", "InterDisplay", "Inter", sans-serif`,
                      }}
                    >
                      {demoState.phrase.words.map((word, idx) => {
                        const isActive = idx === demoState.activeWordIndex;
                        const label = heroPreset.uppercase
                          ? word.text.toUpperCase()
                          : word.text;
                        const usePill =
                          isActive &&
                          (heroPreset.useHighlightPill ||
                            heroPresetId === 'tiktok-bounce');

                        return (
                          <motion.span
                            key={`${demoState.phrase.id}-${idx}`}
                            animate={{
                              scale: isActive ? 1.09 : 1,
                              y: isActive ? -2 : 0,
                            }}
                            transition={{
                              type: 'spring',
                              stiffness: 380,
                              damping: 22,
                            }}
                            className="inline-block text-xl sm:text-3xl md:text-[34px] font-extrabold tracking-tight leading-tight px-2 py-0.5 rounded-lg"
                            style={{
                              color:
                                isActive && !usePill
                                  ? heroPreset.highlightColor
                                  : heroPreset.textColor,
                              backgroundColor: usePill
                                ? heroPreset.highlightBoxColor
                                : 'transparent',
                              textShadow: '0 4px 16px rgba(0, 0, 0, 0.72)',
                            }}
                          >
                            {label}
                          </motion.span>
                        );
                      })}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Bottom Waveform Strip */}
                <div className="absolute bottom-3.5 inset-x-4 sm:inset-x-5 rounded-lg bg-[#111114]/90 backdrop-blur-sm px-4 py-2 z-20">
                  <div className="relative h-7 flex items-center gap-[3px]">
                    {waveformHeights.map((pct, idx) => {
                      const barPos = idx / waveformHeights.length;
                      const isBehindHead = barPos <= demoState.progress;
                      return (
                        <div
                          key={idx}
                          className="flex-1 rounded-full transition-colors duration-100"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: isBehindHead
                              ? '#FF6A1A'
                              : '#303038',
                          }}
                        />
                      );
                    })}
                    {/* Sweeping playhead */}
                    <div
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-0.5 bg-[#F4F4F5] transition-[left] duration-75 ease-linear"
                      style={{
                        left: `${Math.round(demoState.progress * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Interactive Live Preset Bar Directly Attached to 3D Stage */}
              <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 bg-[#09090B] p-1 rounded-lg border border-[#232329]">
                  {HERO_PRESET_IDS.map((pid) => {
                    const active = heroPresetId === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => setHeroPresetId(pid)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#FF6A1A] text-[#09090B] font-semibold'
                            : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#17171B]'
                        }`}
                      >
                        {STYLE_PRESETS[pid].label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOpenStudio({
                      loadSample: true,
                      presetId: heroPresetId,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF6A1A] hover:text-[#FF8040] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open "{STYLE_PRESETS[heroPresetId].label}" in Studio
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Section 01: Asymmetric Kinetic Bento Capabilities */}
      <section
        id="pipeline"
        className="py-20 lg:py-28 px-6 border-t border-[#232329]"
      >
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
            className="max-w-2xl mb-12"
          >
            <p className="text-xs font-medium text-[#FF6A1A] mb-2">
              01. Acoustic & Remotion Pipeline
            </p>
            <h2
              style={{ textWrap: 'balance' }}
              className="font-display text-3xl lg:text-4xl font-extrabold tracking-tight text-[#F4F4F5]"
            >
              Built to snap script lines to voiceover without leaving your
              browser.
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Bento Card 1: Dual Alignment Engine */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
              className="lg:col-span-7 rounded-2xl border border-[#232329] bg-[#111114] p-7 flex flex-col justify-between gap-6 hover:border-[#303038] transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#F4F4F5]">
                    Dual-Mode Timing Sync
                  </h3>
                  <p className="mt-2 text-sm text-[#A1A1AA] max-w-lg leading-relaxed">
                    Run instant deterministic syllable alignment with Web Audio
                    energy envelopes, or auto-transcribe locally with cached
                    browser Whisper weights and reconcile against your clean
                    script.
                  </p>
                </div>

                <div className="inline-flex p-1 rounded-lg bg-[#09090B] border border-[#232329] shrink-0">
                  <button
                    type="button"
                    onClick={() => setAlignmentTab('dsp')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      alignmentTab === 'dsp'
                        ? 'bg-[#FF6A1A] text-[#09090B] font-semibold'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    Auto DSP
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlignmentTab('whisper')}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      alignmentTab === 'whisper'
                        ? 'bg-[#FF6A1A] text-[#09090B] font-semibold'
                        : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    Local Whisper
                  </button>
                </div>
              </div>

              <div className="pt-5 border-t border-[#232329]">
                <div className="flex items-center justify-between text-xs font-mono-tabular text-[#71717A] mb-3.5">
                  <span>
                    {alignmentTab === 'dsp'
                      ? 'Web Audio RMS Onset · Zero Model Download'
                      : 'In-Browser Whisper WASM · Word Timestamp Reconciliation'}
                  </span>
                  <span className="text-[#34D399]">Ready in ms</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      range: '00:00.66 – 00:03.44',
                      text:
                        alignmentTab === 'dsp'
                          ? 'Speech Island 01 · 8 words'
                          : 'Whisper + Script Match · 8/8',
                    },
                    {
                      range: '00:04.15 – 00:07.24',
                      text:
                        alignmentTab === 'dsp'
                          ? 'Speech Island 02 · 8 words'
                          : 'Whisper + Script Match · 8/8',
                    },
                    {
                      range: '00:07.95 – 00:11.14',
                      text:
                        alignmentTab === 'dsp'
                          ? 'Speech Island 03 · 7 words'
                          : 'Whisper + Script Match · 7/7',
                    },
                  ].map((slot, i) => (
                    <motion.div
                      key={`${alignmentTab}-${i}`}
                      initial={{ opacity: 0.6, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: i * 0.04 }}
                      className="rounded-lg bg-[#09090B] p-3.5"
                    >
                      <div className="text-[11px] font-mono-tabular text-[#FF6A1A] mb-1">
                        {slot.range}
                      </div>
                      <div className="text-xs font-medium text-[#F4F4F5]">
                        {slot.text}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* Bento Card 2: Interactive Remotion Spring Curve */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE_OUT_EXPO }}
              className="lg:col-span-5 rounded-2xl border border-[#232329] bg-[#111114] p-7 flex flex-col justify-between gap-5 hover:border-[#303038] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#F4F4F5]">
                    Remotion Spring Physics
                  </h3>
                  <Sliders
                    className="w-4 h-4 text-[#FF6A1A]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">
                  Tune caption entrances and active word pops with real harmonic
                  spring presets rather than rigid linear fades.
                </p>
              </div>

              <div className="pt-4 border-t border-[#232329]">
                <svg
                  viewBox="0 0 280 100"
                  className="w-full h-24 overflow-visible"
                  aria-label={`Remotion spring trajectory for ${activeTempo} tempo`}
                >
                  <line
                    x1="0"
                    y1="30"
                    x2="280"
                    y2="30"
                    stroke="#232329"
                    strokeDasharray="4 4"
                  />
                  <line x1="0" y1="90" x2="280" y2="90" stroke="#232329" />
                  <motion.path
                    d={springPathD}
                    fill="none"
                    stroke="#FF6A1A"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    initial={false}
                    animate={{ d: springPathD }}
                    transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                  />
                </svg>

                <div className="mt-3 flex items-center gap-1.5">
                  {(['snappy', 'smooth', 'bouncy'] as AnimationTempo[]).map(
                    (tempo) => (
                      <button
                        key={tempo}
                        type="button"
                        onClick={() => setActiveTempo(tempo)}
                        className={`flex-1 py-1.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                          activeTempo === tempo
                            ? 'bg-[#FF6A1A]/14 text-[#FF6A1A] border border-[#FF6A1A]/60'
                            : 'bg-[#17171B] text-[#A1A1AA] border border-[#232329] hover:text-[#F4F4F5]'
                        }`}
                      >
                        {tempo}
                      </button>
                    )
                  )}
                </div>
              </div>
            </motion.div>

            {/* Bento Card 3: Multi-Aspect Framing */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: 0.1, ease: EASE_OUT_EXPO }}
              className="lg:col-span-5 rounded-2xl border border-[#232329] bg-[#111114] p-7 flex flex-col justify-between gap-5 hover:border-[#303038] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#F4F4F5]">
                    Multi-Aspect Safe Zones
                  </h3>
                  <Layers
                    className="w-4 h-4 text-[#FF6A1A]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-sm text-[#A1A1AA] leading-relaxed">
                  Preview and reframe directly for YouTube landscape, Reels
                  vertical, or square feeds with 8% safe-margin guides.
                </p>
              </div>

              <div className="pt-4 border-t border-[#232329] flex flex-col items-center gap-4">
                <div className="h-28 w-full flex items-center justify-center">
                  <motion.div
                    layout
                    transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                    className="relative border border-dashed border-[#FF6A1A]/75 bg-[#09090B] rounded-lg flex items-center justify-center px-3"
                    style={{
                      width:
                        previewAspect === '16:9'
                          ? 176
                          : previewAspect === '9:16'
                            ? 64
                            : 108,
                      height:
                        previewAspect === '16:9'
                          ? 99
                          : previewAspect === '9:16'
                            ? 112
                            : 108,
                    }}
                  >
                    <span className="font-display text-[11px] font-bold text-[#F4F4F5] text-center">
                      SAFE ZONE
                    </span>
                  </motion.div>
                </div>

                <div className="w-full flex items-center gap-1.5">
                  {(['16:9', '9:16', '1:1'] as AspectRatioMode[]).map(
                    (aspect) => (
                      <button
                        key={aspect}
                        type="button"
                        onClick={() => setPreviewAspect(aspect)}
                        className={`flex-1 py-1.5 rounded-md text-xs font-mono-tabular transition-colors cursor-pointer ${
                          previewAspect === aspect
                            ? 'bg-[#FF6A1A] text-[#09090B] font-semibold'
                            : 'bg-[#17171B] text-[#A1A1AA] border border-[#232329] hover:text-[#F4F4F5]'
                        }`}
                      >
                        {aspect}
                      </button>
                    )
                  )}
                </div>
              </div>
            </motion.div>

            {/* Bento Card 4: HD & Full HD Export Matrix */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.55, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="lg:col-span-7 rounded-2xl border border-[#232329] bg-[#111114] p-7 flex flex-col justify-between gap-5 hover:border-[#303038] transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#F4F4F5]">
                    Burned-In Video & Subtitle Tracks
                  </h3>
                  <p className="mt-2 text-sm text-[#A1A1AA] max-w-lg leading-relaxed">
                    Render burned-in MP4 or WebM videos up to 1080p 60fps at
                    14 Mbps, or download clean SRT, VTT, and word-level JSON
                    tracks in one click.
                  </p>
                </div>

                <div className="inline-flex p-1 rounded-lg bg-[#09090B] border border-[#232329] shrink-0">
                  {(['720p', '1080p'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setExportQuality(q)}
                      className={`px-3 py-1.5 rounded-md text-xs font-mono-tabular transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        exportQuality === q
                          ? 'bg-[#FF6A1A] text-[#09090B] font-semibold'
                          : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                      }`}
                    >
                      {q === '1080p' ? '1080p HD' : '720p Fast'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-[#232329] flex flex-col gap-3">
                <div className="rounded-lg bg-[#09090B] px-4 py-3 font-mono-tabular text-xs text-[#A1A1AA] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[#71717A]">
                    00:00:00,661 {'-->'} 00:00:02,045
                  </span>
                  <span className="text-[#F4F4F5]">
                    Upload any video clip and
                  </span>
                  <span className="text-[#34D399]">Valid SRT · VTT</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
                  <div className="rounded-lg bg-[#09090B] p-3.5">
                    <div className="text-xs text-[#71717A] mb-1">Resolution</div>
                    <div className="text-base font-bold text-[#F4F4F5]">
                      {exportQuality === '1080p' ? '1920×1080' : '1280×720'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#09090B] p-3.5">
                    <div className="text-xs text-[#71717A] mb-1">Frame Rate</div>
                    <div className="text-base font-bold text-[#F4F4F5]">
                      {exportQuality === '1080p' ? '60 fps' : '30 fps'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#09090B] p-3.5">
                    <div className="text-xs text-[#71717A] mb-1">Bitrate</div>
                    <div className="text-base font-bold text-[#FF6A1A]">
                      {exportQuality === '1080p' ? '14 Mbps' : '8 Mbps'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#09090B] p-3.5">
                    <div className="text-xs text-[#71717A] mb-1">Formats</div>
                    <div className="text-base font-bold text-[#34D399]">
                      MP4 · SRT
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Section 02: Interactive Seven Motion Presets Stage */}
      <section
        id="presets"
        className="py-20 lg:py-28 px-6 border-t border-[#232329] bg-[#111114]"
      >
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#FF6A1A] mb-2">
                02. Seven Motion Presets
              </p>
              <h2
                style={{ textWrap: 'balance' }}
                className="font-display text-3xl lg:text-4xl font-extrabold tracking-tight text-[#F4F4F5]"
              >
                Click any caption system to inspect its live spring choreography.
              </h2>
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenStudio({
                  loadSample: true,
                  presetId: showcasePresetId,
                })
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF6A1A] hover:bg-[#FF8040] text-[#09090B] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
            >
              Launch With {STYLE_PRESETS[showcasePresetId].label}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Preset Selection Rail */}
            <div className="lg:col-span-5 flex flex-col gap-2">
              {ALL_PRESET_IDS.map((pid) => {
                const preset = STYLE_PRESETS[pid];
                const isSelected = showcasePresetId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setShowcasePresetId(pid)}
                    className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                      isSelected
                        ? 'bg-[#FF6A1A]/14 border-[#FF6A1A] text-[#F4F4F5]'
                        : 'bg-[#17171B] border-[#232329] text-[#A1A1AA] hover:border-[#303038] hover:text-[#F4F4F5]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {preset.label}
                      </div>
                      <div className="text-xs text-[#71717A] truncate mt-0.5">
                        {preset.description}
                      </div>
                    </div>
                    {isSelected && (
                      <Check
                        className="w-4 h-4 text-[#FF6A1A] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* 3D Animated Oversized Preset Stage */}
            <div
              className="lg:col-span-7 flex"
              style={{ perspective: '1200px' }}
            >
              <motion.div
                key={showcasePresetId}
                initial={{ opacity: 0.7, rotateY: -4, scale: 0.98 }}
                animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
                className="w-full rounded-2xl border border-[#232329] bg-[#09090B] p-8 flex flex-col justify-between min-h-[360px]"
              >
                <div className="flex items-center justify-between text-xs font-mono-tabular text-[#71717A]">
                  <span>
                    {showcasePreset.fontFamily} · Weight{' '}
                    {showcasePreset.fontWeight}
                  </span>
                  <span>
                    Motion: {showcasePreset.motion} · {showcasePreset.tempo}
                  </span>
                </div>

                <div className="my-auto py-12 flex items-center justify-center">
                  <div
                    className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-2 px-6 py-4 rounded-xl text-center"
                    style={{
                      backgroundColor:
                        showcasePreset.bgOpacity > 0.05
                          ? `rgba(18, 18, 20, ${showcasePreset.bgOpacity})`
                          : 'transparent',
                      fontFamily: `"${showcasePreset.fontFamily}", "InterDisplay", "Inter", sans-serif`,
                    }}
                  >
                    {demoState.phrase.words.map((word, idx) => {
                      const isActive = idx === demoState.activeWordIndex;
                      const isFuture = idx > demoState.activeWordIndex;
                      const display = showcasePreset.uppercase
                        ? word.text.toUpperCase()
                        : word.text;
                      const usePill =
                        isActive &&
                        (showcasePreset.useHighlightPill ||
                          showcasePresetId === 'tiktok-bounce');

                      return (
                        <motion.span
                          key={`${showcasePresetId}-${demoState.phrase.id}-${idx}`}
                          animate={{
                            scale: isActive ? 1.1 : 1,
                            opacity:
                              showcasePresetId === 'typewriter-glow' && isFuture
                                ? 0.28
                                : 1,
                          }}
                          transition={{
                            type: 'spring',
                            stiffness: 360,
                            damping: 20,
                          }}
                          className="inline-block text-2xl sm:text-4xl font-extrabold tracking-tight px-2.5 py-1 rounded-lg"
                          style={{
                            color:
                              isActive && !usePill
                                ? showcasePreset.highlightColor
                                : showcasePreset.textColor,
                            backgroundColor: usePill
                              ? showcasePreset.highlightBoxColor
                              : 'transparent',
                            fontWeight: showcasePreset.fontWeight,
                            textShadow: '0 4px 18px rgba(0,0,0,0.75)',
                          }}
                        >
                          {display}
                        </motion.span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#232329] text-xs text-[#A1A1AA]">
                  <span className="font-mono-tabular">
                    Text {showcasePreset.textColor} · Highlight{' '}
                    {showcasePreset.highlightColor}
                  </span>
                  <span className="text-[#34D399] font-medium">
                    Ready for 1080p Burn-In
                  </span>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 03: Quantitative Outcomes & Conversion */}
      <section id="specs" className="py-20 lg:py-28 px-6 border-t border-[#232329]">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-16 border-b border-[#232329]">
            <div>
              <div className="font-display font-mono-tabular text-4xl font-extrabold text-[#F4F4F5]">
                90s
              </div>
              <div className="mt-2 text-sm font-semibold text-[#F4F4F5]">
                Clip Duration & 60fps Preview
              </div>
              <p className="mt-1.5 text-sm text-[#A1A1AA] leading-relaxed">
                Frame-accurate scrubbing, word-level dragging, and 100ms cue
                nudging across your waveform timeline.
              </p>
            </div>

            <div>
              <div className="font-display font-mono-tabular text-4xl font-extrabold text-[#FF6A1A]">
                100%
              </div>
              <div className="mt-2 text-sm font-semibold text-[#F4F4F5]">
                In-Browser Privacy & Speed
              </div>
              <p className="mt-1.5 text-sm text-[#A1A1AA] leading-relaxed">
                Audio RMS analysis, cached Whisper WASM transcription, and
                Remotion video rendering stay entirely on your device.
              </p>
            </div>

            <div>
              <div className="font-display font-mono-tabular text-4xl font-extrabold text-[#34D399]">
                4 Formats
              </div>
              <div className="mt-2 text-sm font-semibold text-[#F4F4F5]">
                Burned-In Video + Subtitles
              </div>
              <p className="mt-1.5 text-sm text-[#A1A1AA] leading-relaxed">
                Export finished MP4 or WebM video alongside standard SRT, WebVTT,
                and timed word JSON deliverables.
              </p>
            </div>
          </div>

          {/* Final Call-To-Action Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="mt-16 rounded-2xl border border-[#232329] bg-[#111114] px-6 py-14 sm:p-14 text-center"
          >
            <div className="inline-flex items-center justify-center mb-6">
              <PopCapLogo size={52} />
            </div>

            <h2
              style={{ textWrap: 'balance' }}
              className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F4F4F5] max-w-2xl mx-auto"
            >
              Put every spoken word in motion.
            </h2>

            <p className="mt-4 text-base text-[#A1A1AA] max-w-xl mx-auto leading-relaxed">
              Open PopCap Studio to upload your clip and script, or start with
              the built-in 16-second interactive sample project.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => onOpenStudio({ loadSample: false })}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#FF6A1A] hover:bg-[#FF8040] text-[#09090B] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Film className="w-4 h-4" aria-hidden="true" />
                Open PopCap Studio
              </button>
              <button
                type="button"
                onClick={() => onOpenStudio({ loadSample: true })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#17171B] hover:bg-[#1F1F24] border border-[#303038] text-[#F4F4F5] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles
                  className="w-4 h-4 text-[#FF6A1A]"
                  aria-hidden="true"
                />
                Try Sample Walkthrough
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Quiet Studio Footer */}
      <footer className="border-t border-[#232329] bg-[#09090B] px-6 py-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <PopCapLogo size={22} />
            <span className="font-display text-sm font-bold text-[#F4F4F5]">
              PopCap
            </span>
            <span className="text-xs text-[#71717A]">
              · Client-Side Caption Studio
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#A1A1AA]">
            <button
              type="button"
              onClick={() => onOpenStudio({ loadSample: false })}
              className="inline-flex items-center gap-1.5 hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <Subtitles className="w-3.5 h-3.5" aria-hidden="true" />
              Studio
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoModal('engine')}
              className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Sync Engine
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoModal('shortcuts')}
              className="hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Shortcuts
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoModal('guide')}
              className="inline-flex items-center gap-1.5 hover:text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Guide
            </button>
          </div>

          <p className="text-xs text-[#71717A]">
            © {new Date().getFullYear()} PopCap Studio
          </p>
        </div>
      </footer>
    </div>
  );
};
