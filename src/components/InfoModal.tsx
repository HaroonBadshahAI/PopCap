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
    engine: 'How Cadence Sync & Remotion Engine Works',
    shortcuts: 'Keyboard Shortcuts',
    guide: 'Voiceover & Export Quality Guide',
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
                Cadence runs 100% locally in your browser using open-source
                audio signal processing, optional on-device speech recognition,
                and Remotion motion rendering:
              </p>
              <ol className="list-decimal pl-4 space-y-2 text-zinc-300">
                <li>
                  <strong className="text-zinc-100">
                    Free Local Speech Recognition (Optional):
                  </strong>{' '}
                  Click <em>Auto-Transcribe</em> to run quantized Whisper (~40 MB
                  cached in browser) on your CPU via WebAssembly with zero API
                  keys or paid servers.
                </li>
                <li>
                  <strong className="text-zinc-100">
                    Acoustic Voice Activity Detection &amp; DP Alignment:
                  </strong>{' '}
                  Web Audio API extracts a 10ms RMS + flux envelope, aligns
                  phrases to speech spans, and distributes word timings by
                  syllables and punctuation pauses.
                </li>
                <li>
                  <strong className="text-zinc-100">
                    Remotion Player &amp; Motion Engine:
                  </strong>{' '}
                  Open-source Remotion (<code className="text-zinc-200">@remotion/player</code> &amp;{' '}
                  <code className="text-zinc-200">@remotion/captions</code>) drives
                  frame-accurate spring animations, TikTok pill highlights, top
                  progress bars, and audio spectrum overlays.
                </li>
              </ol>
            </>
          )}

          {tab === 'shortcuts' && (
            <div className="divide-y divide-[#1E232E]">
              {[
                ['Space', 'Play / Pause Remotion player'],
                ['Left / Right Arrow', 'Seek backward / forward 1 second'],
                ['Shift + Left / Right', 'Step backward / forward 1 frame'],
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
                Upload videos up to <strong className="text-zinc-100">1:30 (90 seconds)</strong>{' '}
                or select any 90-second window from longer clips.
              </li>
              <li>
                Paste your narration script, click <strong className="text-zinc-100">Auto-Transcribe</strong>{' '}
                to generate a timestamped draft, or click <strong className="text-zinc-100">Timed Slots</strong>{' '}
                for 0 MB instant cue boxes.
              </li>
              <li>
                Try <strong className="text-zinc-100">TikTok Pill Pop</strong> or{' '}
                <strong className="text-zinc-100">Word Highlight</strong> in Style
                &amp; Motion, and click any word chip under a selected cue to
                scrub directly to that spoken word.
              </li>
              <li>
                When exporting video, choose <strong className="text-zinc-100">1080p Full HD</strong>{' '}
                and <strong className="text-zinc-100">60 fps</strong> at 8–14 Mbps
                for crisp social and YouTube uploads.
              </li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
