import { AnimationTempo } from '../types/caption';
import { getSpringConfig } from '../remotion/remotionBridge';

export interface DemoWord {
  text: string;
  startSec: number;
  endSec: number;
}

export interface DemoCaptionPhrase {
  id: string;
  startSec: number;
  endSec: number;
  words: DemoWord[];
}

export const HERO_DEMO_DURATION_SEC = 9.0;

export const HERO_DEMO_PHRASES: DemoCaptionPhrase[] = [
  {
    id: 'demo-1',
    startSec: 0.25,
    endSec: 2.95,
    words: [
      { text: 'Captions', startSec: 0.25, endSec: 0.85 },
      { text: 'in', startSec: 0.85, endSec: 1.15 },
      { text: 'motion,', startSec: 1.15, endSec: 1.85 },
      { text: 'timed', startSec: 1.85, endSec: 2.35 },
      { text: 'to', startSec: 2.35, endSec: 2.55 },
      { text: 'speech.', startSec: 2.55, endSec: 2.95 },
    ],
  },
  {
    id: 'demo-2',
    startSec: 3.25,
    endSec: 5.95,
    words: [
      { text: 'Every', startSec: 3.25, endSec: 3.75 },
      { text: 'syllable', startSec: 3.75, endSec: 4.45 },
      { text: 'snaps', startSec: 4.45, endSec: 5.0 },
      { text: 'right', startSec: 5.0, endSec: 5.45 },
      { text: 'on', startSec: 5.45, endSec: 5.65 },
      { text: 'beat.', startSec: 5.65, endSec: 5.95 },
    ],
  },
  {
    id: 'demo-3',
    startSec: 6.25,
    endSec: 8.75,
    words: [
      { text: 'Render', startSec: 6.25, endSec: 6.75 },
      { text: '60fps', startSec: 6.75, endSec: 7.4 },
      { text: 'Remotion', startSec: 7.4, endSec: 8.1 },
      { text: 'captions', startSec: 8.1, endSec: 8.5 },
      { text: 'locally.', startSec: 8.5, endSec: 8.75 },
    ],
  },
];

export interface ActiveDemoState {
  phrase: DemoCaptionPhrase;
  activeWordIndex: number;
  loopTimeSec: number;
  progress: number;
}

/**
 * Resolves the active hero demo caption phrase and word index at an arbitrary elapsed time.
 */
export function getDemoPhraseAtTime(
  elapsedSec: number,
  phrases: DemoCaptionPhrase[] = HERO_DEMO_PHRASES,
  durationSec: number = HERO_DEMO_DURATION_SEC
): ActiveDemoState {
  const safeDuration = Math.max(0.5, durationSec);
  const loopTimeSec = ((elapsedSec % safeDuration) + safeDuration) % safeDuration;
  const progress = loopTimeSec / safeDuration;

  const matched =
    phrases.find(
      (p) => loopTimeSec >= p.startSec && loopTimeSec <= p.endSec
    ) ??
    phrases.find((p) => p.startSec >= loopTimeSec) ??
    phrases[phrases.length - 1];

  const activeWordIndex = matched.words.findIndex(
    (w) => loopTimeSec >= w.startSec && loopTimeSec <= w.endSec
  );

  return {
    phrase: matched,
    activeWordIndex: activeWordIndex === -1 ? 0 : activeWordIndex,
    loopTimeSec,
    progress,
  };
}

/**
 * Samples a damped harmonic spring trajectory over [0, 1] normalized time
 * matching the Remotion spring tempo configs for real visual plotting.
 */
export function sampleSpringCurve(
  tempo: AnimationTempo,
  steps = 32
): number[] {
  const { damping, stiffness, mass } = getSpringConfig(tempo);
  const count = Math.max(4, steps);
  const dt = 0.016;
  const totalSimSteps = Math.max(count, 50);

  let pos = 0;
  let vel = 0;
  const raw: number[] = [];

  for (let i = 0; i < totalSimSteps; i++) {
    raw.push(pos);
    const force = stiffness * (1 - pos);
    const damper = damping * vel;
    const accel = (force - damper) / mass;
    vel += accel * dt;
    pos += vel * dt;
  }

  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.min(
      raw.length - 1,
      Math.round((i / (count - 1)) * (raw.length - 1))
    );
    out.push(Number(raw[idx].toFixed(4)));
  }
  return out;
}

/**
 * Computes clamped 3D perspective tilt angles (degrees) from normalized cursor coordinates [-0.5, 0.5].
 */
export function computeTiltAngles(
  normX: number,
  normY: number,
  maxDeg = 10
): { rotateX: number; rotateY: number } {
  const cx = Math.max(-0.5, Math.min(0.5, normX));
  const cy = Math.max(-0.5, Math.min(0.5, normY));
  return {
    rotateX: Number((-cy * maxDeg * 2).toFixed(2)),
    rotateY: Number((cx * maxDeg * 2).toFixed(2)),
  };
}
