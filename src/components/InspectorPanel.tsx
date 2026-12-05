import React, { useState } from 'react';
import {
  Combine,
  Plus,
  Scissors,
  Trash2,
} from 'lucide-react';
import {
  AnimationTempo,
  CaptionCue,
  CaptionFontFamily,
  CaptionMotionId,
  CaptionPresetId,
  CaptionStyleConfig,
} from '../types/caption';
import { formatTimecode } from '../utils/alignmentEngine';
import { STYLE_PRESETS } from '../utils/captionPresets';

interface InspectorPanelProps {
  cues: CaptionCue[];
  selectedCueId: string | null;
  currentTime: number;
  durationSec: number;
  styleConfig: CaptionStyleConfig;
  onSelectCue: (cueId: string) => void;
  onSeek: (timeSec: number) => void;
  onAddCue: () => void;
  onUpdateCueText: (cueId: string, text: string) => void;
  onNudgeCue: (cueId: string, deltaStart: number, deltaEnd: number) => void;
  onSplitCue: (cueId: string) => void;
  onMergeCue: (cueId: string) => void;
  onDeleteCue: (cueId: string) => void;
  onShiftAllCues: (deltaSec: number) => void;
  onStyleChange: (next: CaptionStyleConfig) => void;
}

const PRESET_LIST: CaptionPresetId[] = [
  'simple',
  'lower-third',
  'word-highlight',
  'tiktok-bounce',
  'kinetic-pop',
  'typewriter-glow',
  'broadcast-bar',
];

const FONT_FAMILIES: CaptionFontFamily[] = [
  'Plus Jakarta Sans',
  'Outfit',
  'Oswald',
  'Lora',
];

const MOTIONS: Array<{ id: CaptionMotionId; label: string }> = [
  { id: 'none', label: 'Simple (None)' },
  { id: 'spring-pop', label: 'Spring Pop (Remotion)' },
  { id: 'scale-bounce', label: 'Scale Bounce' },
  { id: 'fade-up', label: 'Fade Up' },
  { id: 'word-pop', label: 'Word Pop' },
  { id: 'slide-in', label: 'Slide In' },
  { id: 'blur-reveal', label: 'Blur Reveal' },
];

const TEMPOS: Array<{ id: AnimationTempo; label: string }> = [
  { id: 'snappy', label: 'Snappy' },
  { id: 'smooth', label: 'Smooth' },
  { id: 'bouncy', label: 'Bouncy' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  cues,
  selectedCueId,
  currentTime,
  durationSec,
  styleConfig,
  onSelectCue,
  onSeek,
  onAddCue,
  onUpdateCueText,
  onNudgeCue,
  onSplitCue,
  onMergeCue,
  onDeleteCue,
  onShiftAllCues,
  onStyleChange,
}) => {
  const [activeTab, setActiveTab] = useState<'timing' | 'style'>('timing');

  return (
    <aside className="w-full lg:w-[340px] xl:w-[360px] shrink-0 bg-[#11141B] border-t lg:border-t-0 lg:border-l border-[#222733] flex flex-col min-h-0">
      {/* Segmented Inspector Tabs */}
      <div className="p-3 border-b border-[#1E232E] shrink-0">
        <div
          role="tablist"
          aria-label="Caption inspector sections"
          className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0D12] border border-[#222733]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'timing'}
            onClick={() => setActiveTab('timing')}
            className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'timing'
                ? 'bg-[#1D2330] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Timing &amp; Text
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'style'}
            onClick={() => setActiveTab('style')}
            className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'style'
                ? 'bg-[#1D2330] text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Style &amp; Motion
          </button>
        </div>
      </div>

      {activeTab === 'timing' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Global Bar */}
          <div className="px-3.5 py-2.5 border-b border-[#1E232E] flex items-center justify-between gap-2 bg-[#0F1219] shrink-0">
            <span className="text-[11px] text-zinc-400 font-mono-tabular whitespace-nowrap">
              {cues.length} cues · {formatTimecode(durationSec).slice(0, 5)}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {durationSec > 0 && (
                <button
                  type="button"
                  onClick={onAddCue}
                  title="Add caption cue at playhead"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  Add Cue
                </button>
              )}
              {cues.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => onShiftAllCues(-0.1)}
                    className="px-1.5 py-1 text-[11px] font-mono-tabular rounded bg-[#181D27] hover:bg-[#222938] text-zinc-300 border border-[#272E3D] cursor-pointer whitespace-nowrap"
                    title="Shift all cues 100ms earlier"
                  >
                    -100ms
                  </button>
                  <button
                    type="button"
                    onClick={() => onShiftAllCues(0.1)}
                    className="px-1.5 py-1 text-[11px] font-mono-tabular rounded bg-[#181D27] hover:bg-[#222938] text-zinc-300 border border-[#272E3D] cursor-pointer whitespace-nowrap"
                    title="Shift all cues 100ms later"
                  >
                    +100ms
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Cue List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#1D222D]">
            {cues.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs font-medium text-zinc-300">
                  No caption cues yet
                </p>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Load a video or sample project, paste or auto-transcribe your
                  script, and click Align Captions to generate timed cues.
                </p>
              </div>
            ) : (
              cues.map((cue, idx) => {
                const isSelected = cue.id === selectedCueId;
                const isLive =
                  currentTime >= cue.start && currentTime <= cue.end;

                return (
                  <div
                    key={cue.id}
                    className={`p-3.5 transition-colors ${
                      isSelected
                        ? 'bg-[#171D29]'
                        : isLive
                          ? 'bg-[#141923]'
                          : 'hover:bg-[#141820]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCue(cue.id);
                          onSeek(cue.start);
                        }}
                        className="text-[11px] font-mono-tabular text-zinc-400 hover:text-blue-400 transition-colors cursor-pointer text-left"
                      >
                        #{idx + 1} · {formatTimecode(cue.start)} –{' '}
                        {formatTimecode(cue.end)}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSplitCue(cue.id)}
                          disabled={cue.text.trim().split(/\s+/).length < 2}
                          aria-label={`Split cue ${idx + 1}`}
                          title="Split caption into two"
                          className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-[#222836] disabled:opacity-30 cursor-pointer"
                        >
                          <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMergeCue(cue.id)}
                          disabled={idx >= cues.length - 1}
                          aria-label={`Merge cue ${idx + 1} with next`}
                          title="Merge with next cue"
                          className="p-1 rounded text-zinc-400 hover:text-zinc-100 hover:bg-[#222836] disabled:opacity-30 cursor-pointer"
                        >
                          <Combine className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCue(cue.id)}
                          aria-label={`Delete cue ${idx + 1}`}
                          title="Delete cue"
                          className="p-1 rounded text-zinc-400 hover:text-red-400 hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      aria-label={`Caption text for cue ${idx + 1}`}
                      value={cue.text}
                      onFocus={() => onSelectCue(cue.id)}
                      onChange={(e) => onUpdateCueText(cue.id, e.target.value)}
                      className="w-full rounded-md bg-[#0B0D12] border border-[#242A37] px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500 resize-none leading-snug"
                    />

                    {/* Per-word clickable sync scrubbers on selected cue */}
                    {isSelected && cue.words.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {cue.words.map((w) => {
                          const wordLive =
                            currentTime >= w.start && currentTime <= w.end;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => onSeek(w.start)}
                              title={`Jump to "${w.text}" (${formatTimecode(w.start)})`}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular border transition-colors cursor-pointer ${
                                wordLive
                                  ? 'bg-blue-600/25 border-blue-500/60 text-blue-200'
                                  : 'bg-[#0D1017] border-[#222938] text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {w.text}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Fine Nudge Controls */}
                    <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
                      <div className="flex items-center gap-1">
                        <span className="text-zinc-500 mr-0.5">In:</span>
                        <button
                          type="button"
                          onClick={() => onNudgeCue(cue.id, -0.1, 0)}
                          aria-label={`Nudge cue ${idx + 1} start earlier by 100ms`}
                          className="px-1.5 py-0.5 rounded bg-[#1B202B] hover:bg-[#262D3C] text-zinc-300 cursor-pointer"
                        >
                          -100ms
                        </button>
                        <button
                          type="button"
                          onClick={() => onNudgeCue(cue.id, 0.1, 0)}
                          aria-label={`Nudge cue ${idx + 1} start later by 100ms`}
                          className="px-1.5 py-0.5 rounded bg-[#1B202B] hover:bg-[#262D3C] text-zinc-300 cursor-pointer"
                        >
                          +100ms
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-zinc-500 mr-0.5">Out:</span>
                        <button
                          type="button"
                          onClick={() => onNudgeCue(cue.id, 0, -0.1)}
                          aria-label={`Nudge cue ${idx + 1} end earlier by 100ms`}
                          className="px-1.5 py-0.5 rounded bg-[#1B202B] hover:bg-[#262D3C] text-zinc-300 cursor-pointer"
                        >
                          -100ms
                        </button>
                        <button
                          type="button"
                          onClick={() => onNudgeCue(cue.id, 0, 0.1)}
                          aria-label={`Nudge cue ${idx + 1} end later by 100ms`}
                          className="px-1.5 py-0.5 rounded bg-[#1B202B] hover:bg-[#262D3C] text-zinc-300 cursor-pointer"
                        >
                          +100ms
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* Style & Remotion Motion Tab */
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Presets */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-200">
              Caption Preset
            </h3>
            <div className="grid grid-cols-1 gap-1.5">
              {PRESET_LIST.map((presetId) => {
                const p = STYLE_PRESETS[presetId];
                const active = styleConfig.preset === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    onClick={() => onStyleChange({ ...p.config })}
                    className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600/15 border-blue-500/70 text-zinc-100'
                        : 'bg-[#151922] border-[#242A37] text-zinc-300 hover:border-[#364055]'
                    }`}
                  >
                    <div className="text-xs font-medium">{p.label}</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">
                      {p.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Remotion Motion & Tempo */}
          <div className="space-y-3 pt-3 border-t border-[#1E232E]">
            <h3 className="text-xs font-semibold text-zinc-200">
              Remotion Animation
            </h3>

            <div>
              <label
                htmlFor="caption-motion-select"
                className="block text-[11px] text-zinc-400 mb-1"
              >
                Entry &amp; Word Curve
              </label>
              <select
                id="caption-motion-select"
                value={styleConfig.motion}
                onChange={(e) =>
                  onStyleChange({
                    ...styleConfig,
                    motion: e.target.value as CaptionMotionId,
                  })
                }
                className="w-full bg-[#0C0E14] border border-[#252B38] rounded-md px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
              >
                {MOTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-[11px] text-zinc-400 mb-1.5">
                Spring Tempo
              </span>
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-md bg-[#0B0D12] border border-[#222733]">
                {TEMPOS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      onStyleChange({ ...styleConfig, tempo: t.id })
                    }
                    className={`py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                      styleConfig.tempo === t.id
                        ? 'bg-[#1D2330] text-zinc-100'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {styleConfig.preset === 'tiktok-bounce' && (
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <label
                    htmlFor="combine-tokens-slider"
                    className="text-zinc-400"
                  >
                    Word Group Window
                  </label>
                  <span className="font-mono-tabular text-zinc-300">
                    {styleConfig.combineTokensMs}ms
                  </span>
                </div>
                <input
                  id="combine-tokens-slider"
                  type="range"
                  min={400}
                  max={2400}
                  step={100}
                  value={styleConfig.combineTokensMs}
                  onChange={(e) =>
                    onStyleChange({
                      ...styleConfig,
                      combineTokensMs: Number(e.target.value),
                    })
                  }
                  className="w-full studio-slider"
                />
              </div>
            )}
          </div>

          {/* Typography & Placement */}
          <div className="space-y-3 pt-3 border-t border-[#1E232E]">
            <h3 className="text-xs font-semibold text-zinc-200">
              Typography &amp; Placement
            </h3>

            <div>
              <label
                htmlFor="caption-font-select"
                className="block text-[11px] text-zinc-400 mb-1"
              >
                Font Family
              </label>
              <select
                id="caption-font-select"
                value={styleConfig.fontFamily}
                onChange={(e) =>
                  onStyleChange({
                    ...styleConfig,
                    fontFamily: e.target.value as CaptionFontFamily,
                  })
                }
                className="w-full bg-[#0C0E14] border border-[#252B38] rounded-md px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-blue-500"
              >
                {FONT_FAMILIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <label htmlFor="caption-size-slider" className="text-zinc-400">
                  Font Size
                </label>
                <span className="font-mono-tabular text-zinc-300">
                  {styleConfig.fontSize}px
                </span>
              </div>
              <input
                id="caption-size-slider"
                type="range"
                min={20}
                max={54}
                step={1}
                value={styleConfig.fontSize}
                onChange={(e) =>
                  onStyleChange({
                    ...styleConfig,
                    fontSize: Number(e.target.value),
                  })
                }
                className="w-full studio-slider"
              />
            </div>

            <div>
              <span className="block text-[11px] text-zinc-400 mb-1.5">
                Vertical Position
              </span>
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-md bg-[#0B0D12] border border-[#222733]">
                {(['bottom', 'center', 'top'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() =>
                      onStyleChange({ ...styleConfig, position: pos })
                    }
                    className={`py-1 text-[11px] font-medium capitalize rounded transition-colors cursor-pointer ${
                      styleConfig.position === pos
                        ? 'bg-[#1D2330] text-zinc-100'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer pt-1">
              <span>All Uppercase</span>
              <input
                type="checkbox"
                checked={styleConfig.uppercase}
                onChange={(e) =>
                  onStyleChange({
                    ...styleConfig,
                    uppercase: e.target.checked,
                  })
                }
                className="rounded border-zinc-600 bg-[#0C0E14] text-blue-600 focus:ring-blue-500"
              />
            </label>
          </div>

          {/* Colors, Pill Highlight & Overlays */}
          <div className="space-y-3 pt-3 border-t border-[#1E232E]">
            <h3 className="text-xs font-semibold text-zinc-200">
              Colors &amp; Motion Overlays
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 bg-[#0C0E14] border border-[#252B38] rounded-md px-2.5 py-1.5">
                <span>Text</span>
                <input
                  type="color"
                  aria-label="Caption text color"
                  value={styleConfig.textColor}
                  onChange={(e) =>
                    onStyleChange({
                      ...styleConfig,
                      textColor: e.target.value,
                    })
                  }
                  className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 bg-[#0C0E14] border border-[#252B38] rounded-md px-2.5 py-1.5">
                <span>Accent</span>
                <input
                  type="color"
                  aria-label="Active word highlight color"
                  value={styleConfig.highlightColor}
                  onChange={(e) =>
                    onStyleChange({
                      ...styleConfig,
                      highlightColor: e.target.value,
                    })
                  }
                  className="w-5 h-5 rounded bg-transparent border-0 cursor-pointer"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={styleConfig.useHighlightPill}
                  onChange={(e) =>
                    onStyleChange({
                      ...styleConfig,
                      useHighlightPill: e.target.checked,
                    })
                  }
                  className="rounded border-zinc-600 bg-[#0C0E14] text-blue-600 focus:ring-blue-500"
                />
                <span>Active Word Pill</span>
              </label>
              <input
                type="color"
                aria-label="Active word pill color"
                value={styleConfig.highlightBoxColor}
                onChange={(e) =>
                  onStyleChange({
                    ...styleConfig,
                    highlightBoxColor: e.target.value,
                  })
                }
                className="w-6 h-5 rounded bg-transparent border-0 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <label htmlFor="bg-opacity-slider" className="text-zinc-400">
                  Backdrop Opacity
                </label>
                <span className="font-mono-tabular text-zinc-300">
                  {Math.round(styleConfig.bgOpacity * 100)}%
                </span>
              </div>
              <input
                id="bg-opacity-slider"
                type="range"
                min={0}
                max={0.95}
                step={0.05}
                value={styleConfig.bgOpacity}
                onChange={(e) =>
                  onStyleChange({
                    ...styleConfig,
                    bgOpacity: Number(e.target.value),
                  })
                }
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <label htmlFor="stroke-width-slider" className="text-zinc-400">
                  Text Outline
                </label>
                <span className="font-mono-tabular text-zinc-300">
                  {styleConfig.strokeWidth}px
                </span>
              </div>
              <input
                id="stroke-width-slider"
                type="range"
                min={0}
                max={6}
                step={0.5}
                value={styleConfig.strokeWidth}
                onChange={(e) =>
                  onStyleChange({
                    ...styleConfig,
                    strokeWidth: Number(e.target.value),
                  })
                }
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                <span>Top Progress Bar</span>
                <input
                  type="checkbox"
                  checked={styleConfig.showProgressBar}
                  onChange={(e) =>
                    onStyleChange({
                      ...styleConfig,
                      showProgressBar: e.target.checked,
                    })
                  }
                  className="rounded border-zinc-600 bg-[#0C0E14] text-blue-600 focus:ring-blue-500"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                <span>Voice Spectrum Bars</span>
                <input
                  type="checkbox"
                  checked={styleConfig.showAudioBars}
                  onChange={(e) =>
                    onStyleChange({
                      ...styleConfig,
                      showAudioBars: e.target.checked,
                    })
                  }
                  className="rounded border-zinc-600 bg-[#0C0E14] text-blue-600 focus:ring-blue-500"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
