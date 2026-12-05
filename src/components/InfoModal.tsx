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
    engine: 'How PopCap Sync & Remotion Engine Works',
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
      <div className="w-full max-w-lg rounded-xl bg-[#111114] border border-[#232329] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232329] flex items-center justify-between">
          <h2
            id="info-modal-title"
            className="font-display text-base font-bold text-[#F4F4F5]"
          >
            {titles[tab]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-md text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1F1F24] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 text-xs text-[#A1A1AA] leading-relaxed space-y-3">
          {tab === 'engine' && (
            <>
              <p>
                PopCap runs 100% locally in your browser using open-source
                audio signal processing, optional on-device speech recognition,
                and Remotion motion rendering:
              </p>
              <ol className="list-decimal pl-4 space-y-2 text-[#A1A1AA]">
                <li>
                  <strong className="text-[#F4F4F5]">
                    Free Local Speech Recognition (Optional):
                  </strong>{' '}
                  Click <em>Auto-Transcribe</em> to run quantized Whisper (~40 MB
                  cached in browser) on your CPU via WebAssembly with zero API
                  keys or paid servers.
                </li>
                <li>
                  <strong className="text-[#F4F4F5]">
                    Acoustic Voice Activity Detection &amp; DP Alignment:
                  </strong>{' '}
                  Web Audio API extracts a 10ms RMS + flux envelope, aligns
                  phrases to speech spans, and distributes word timings by
                  syllables and punctuation pauses.
                </li>
                <li>
                  <strong className="text-[#F4F4F5]">
                    Remotion Player &amp; Motion Engine:
                  </strong>{' '}
                  Open-source Remotion (<code className="text-[#FF6A1A]">@remotion/player</code> &amp;{' '}
                  <code className="text-[#FF6A1A]">@remotion/captions</code>) drives
                  frame-accurate spring animations, TikTok pill highlights, top
                  progress bars, and audio spectrum overlays.
                </li>
              </ol>
            </>
          )}

          {tab === 'shortcuts' && (
            <div className="divide-y divide-[#232329]">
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
                  <span className="text-[#A1A1AA]">{desc}</span>
                  <kbd className="px-2 py-1 rounded bg-[#09090B] border border-[#303038] font-mono-tabular text-[11px] text-[#F4F4F5] whitespace-nowrap">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          )}

          {tab === 'guide' && (
            <ul className="list-disc pl-4 space-y-2 text-[#A1A1AA]">
              <li>
                Upload videos up to <strong className="text-[#F4F4F5]">1:30 (90 seconds)</strong>{' '}
                or select any 90-second window from longer clips.
              </li>
              <li>
                Paste your narration script, click <strong className="text-[#F4F4F5]">Auto-Transcribe</strong>{' '}
                to generate a timestamped draft, or click <strong className="text-[#F4F4F5]">Timed Slots</strong>{' '}
                for 0 MB instant cue boxes.
              </li>
              <li>
                Try <strong className="text-[#F4F4F5]">TikTok Pill Pop</strong> or{' '}
                <strong className="text-[#F4F4F5]">Word Highlight</strong> in Style
                &amp; Motion, and click any word chip under a selected cue to
                scrub directly to that spoken word.
              </li>
              <li>
                When exporting video, choose <strong className="text-[#F4F4F5]">1080p Full HD</strong>{' '}
                and <strong className="text-[#F4F4F5]">60 fps</strong> at 8–14 Mbps
                for crisp social and YouTube uploads.
              </li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
