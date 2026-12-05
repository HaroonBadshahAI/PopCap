import React from 'react';
import { X } from 'lucide-react';
import { InfoModalTab } from './HeaderBar';

interface InfoModalProps {
  tab: InfoModalTab;
  onClose: () => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({ tab, onClose }) => {
  if (!tab) return null;

  const titles: Record<Exclude<InfoModalTab, null>, string> = {
    engine: 'How Deterministic Sync Works (Zero AI)',
    shortcuts: 'Keyboard Shortcuts',
    guide: 'Voiceover & Script Preparation Guide',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#11141B] border border-[#272E3D] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E232E] flex items-center justify-between">
          <h2
            id="info-modal-title"
            className="font-display text-base font-semibold text-zinc-100"
          >
            {titles[tab]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-[#1C222E] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 text-xs text-zinc-300 leading-relaxed space-y-3">
          {tab === 'engine' && (
            <>
              <p>
                Because you provide the exact narration script, Cadence does not
                need speech-recognition AI. Instead, it solves forced alignment
                using deterministic signal processing directly in your browser:
              </p>
              <ol className="list-decimal pl-4 space-y-2 text-zinc-300">
                <li>
                  <strong className="text-zinc-100">
                    10ms Energy &amp; Consonant Flux Envelope:
                  </strong>{' '}
                  Decodes PCM audio via Web Audio API and computes root-mean-square
                  loudness plus high-frequency syllable onset flux.
                </li>
                <li>
                  <strong className="text-zinc-100">
                    Adaptive Voice Activity Detection (VAD):
                  </strong>{' '}
                  Estimates the room noise floor and segments spoken phrases into
                  highlighted speech islands separated by natural pauses.
                </li>
                <li>
                  <strong className="text-zinc-100">
                    Dynamic Programming Phrase Alignment:
                  </strong>{' '}
                  Counts phonetic syllables and punctuation pauses in your script,
                  aligning phrases monotonically across speech islands and snapping
                  word boundaries to local energy valleys.
                </li>
              </ol>
            </>
          )}

          {tab === 'shortcuts' && (
            <div className="divide-y divide-[#1E232E]">
              {[
                ['Space', 'Play / Pause video preview'],
                ['Left / Right Arrow', 'Seek backward / forward 1 second'],
                ['M', 'Stamp cue start in Tap-to-Sync mode'],
                ['Escape', 'Close active modal dialog'],
              ].map(([key, desc]) => (
                <div
                  key={key}
                  className="py-2.5 flex items-center justify-between gap-4"
                >
                  <span className="text-zinc-300">{desc}</span>
                  <kbd className="px-2 py-1 rounded bg-[#0A0C10] border border-[#282F3E] font-mono-tabular text-[11px] text-zinc-100 whitespace-nowrap">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          )}

          {tab === 'guide' && (
            <ul className="list-disc pl-4 space-y-2 text-zinc-300">
              <li>
                Keep videos up to <strong className="text-zinc-100">1:30 (90 seconds)</strong>{' '}
                for crisp timing. Longer videos automatically unlock a 90-second
                alignment window selector.
              </li>
              <li>
                Match your script text to the spoken words and use line breaks or
                periods at natural breathing pauses for the tightest alignment.
              </li>
              <li>
                If your video has loud background music, upload the clean dry
                voiceover track using <strong className="text-zinc-100">+ Voiceover</strong>{' '}
                or use <strong className="text-zinc-100">Tap-to-Sync</strong> to
                stamp cue starts with <kbd className="px-1 py-0.5 bg-[#0A0C10] border border-[#282F3E] rounded">M</kbd>.
              </li>
              <li>
                Start with <strong className="text-zinc-100">Simple Clean</strong>{' '}
                to verify alignment, then switch to{' '}
                <strong className="text-zinc-100">Word Highlight</strong> or{' '}
                <strong className="text-zinc-100">Kinetic Pop</strong> for stylized motion.
              </li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
