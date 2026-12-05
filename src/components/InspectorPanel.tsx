import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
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
  'word-highlight',
  'tiktok-bounce',
  'kinetic-pop',
  'lower-third',
  'typewriter-glow',
  'broadcast-bar',
];

const FONT_FAMILIES: Array<{ id: CaptionFontFamily; label: string }> = [
  { id: 'InterDisplay', label: 'Inter Display' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans' },
  { id: 'Outfit', label: 'Outfit' },
  { id: 'Oswald', label: 'Oswald' },
  { id: 'Lora', label: 'Lora' },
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

function cueNeedsReview(cue: CaptionCue): boolean {
  const dur = cue.end - cue.start;
  const words = cue.text.trim() ? cue.text.trim().split(/\s+/).length : 0;
  if (words === 0 || dur < 0.42) return true;
  return words / Math.max(0.1, dur) > 4.6;
}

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

  const cuesToCheckCount = useMemo(
    () => cues.filter((c) => cueNeedsReview(c)).length,
    [cues]
  );

  return (
    <aside className="w-full lg:w-[344px] xl:w-[364px] shrink-0 bg-[#111114] border-t lg:border-t-0 lg:border-l border-[#232329] flex flex-col min-h-0">
      {/* Segmented Inspector Tabs */}
      <div className="p-3 border-b border-[#232329] shrink-0">
        <div
          role="tablist"
          aria-label="Caption inspector sections"
          className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#09090B] border border-[#232329]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'timing'}
            onClick={() => setActiveTab('timing')}
            className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'timing'
                ? 'bg-[#1F1F24] text-[#F4F4F5]'
                : 'text-[#71717A] hover:text-[#A1A1AA]'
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
                ? 'bg-[#1F1F24] text-[#F4F4F5]'
                : 'text-[#71717A] hover:text-[#A1A1AA]'
            }`}
          >
            Style &amp; Motion
          </button>
        </div>
      </div>

      {activeTab === 'timing' ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Global Bar */}
          <div className="px-3.5 py-2.5 border-b border-[#232329] space-y-2 bg-[#111114] shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#A1A1AA] font-mono-tabular whitespace-nowrap">
                {cues.length} cues · {formatTimecode(durationSec).slice(0, 5)}
              </span>
              {cues.length > 0 && (
                cuesToCheckCount === 0 ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#34D399] whitespace-nowrap shrink-0">
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                    Looks right
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FBBF24] whitespace-nowrap shrink-0">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    {cuesToCheckCount} to check
                  </span>
                )
              )}
            </div>
            {(durationSec > 0 || cues.length > 0) && (
              <div className="flex items-center justify-between gap-2">
                {durationSec > 0 ? (
                  <button
                    type="button"
                    onClick={onAddCue}
                    title="Add caption cue at playhead"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded bg-[#FF6A1A]/14 hover:bg-[#FF6A1A]/25 text-[#FF6A1A] border border-[#FF6A1A]/45 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    Add Cue
                  </button>
                ) : (
                  <span />
                )}
                {cues.length > 0 && (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] text-[#71717A] mr-0.5">Shift:</span>
                    <button
                      type="button"
                      onClick={() => onShiftAllCues(-0.1)}
                      className="px-2 py-1 text-[11px] font-mono-tabular rounded bg-[#17171B] hover:bg-[#1F1F24] text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#303038] cursor-pointer whitespace-nowrap"
                      title="Shift all cues 100ms earlier"
                    >
                      -100ms
                    </button>
                    <button
                      type="button"
                      onClick={() => onShiftAllCues(0.1)}
                      className="px-2 py-1 text-[11px] font-mono-tabular rounded bg-[#17171B] hover:bg-[#1F1F24] text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#303038] cursor-pointer whitespace-nowrap"
                      title="Shift all cues 100ms later"
                    >
                      +100ms
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cue List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#232329]">
            {cues.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-xs font-medium text-[#F4F4F5]">
                  No caption cues yet
                </p>
                <p className="text-[11px] text-[#71717A] leading-relaxed">
                  Load a video or sample project, paste or auto-transcribe your
                  script, and click Align Captions to generate timed cues.
                </p>
              </div>
            ) : (
              cues.map((cue, idx) => {
                const isSelected = cue.id === selectedCueId;
                const isLive =
                  currentTime >= cue.start && currentTime <= cue.end;
                const needsReview = cueNeedsReview(cue);

                return (
                  <div
                    key={cue.id}
                    className={`p-3.5 transition-colors ${
                      isSelected
                        ? 'bg-[#FF6A1A]/14'
                        : isLive
                          ? 'bg-[#1F1F24]'
                          : 'hover:bg-[#17171B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCue(cue.id);
                            onSeek(cue.start);
                          }}
                          className="text-[11px] font-mono-tabular text-[#A1A1AA] hover:text-[#FF6A1A] transition-colors cursor-pointer text-left truncate"
                        >
                          #{idx + 1} · {formatTimecode(cue.start)} –{' '}
                          {formatTimecode(cue.end)}
                        </button>
                        {needsReview && (
                          <span
                            title="Fast reading pace or short cue — verify timing"
                            className="inline-flex items-center gap-1 text-[10px] font-medium text-[#FBBF24] shrink-0"
                          >
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                            Check
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSplitCue(cue.id)}
                          disabled={cue.text.trim().split(/\s+/).length < 2}
                          aria-label={`Split cue ${idx + 1}`}
                          title="Split caption into two"
                          className="p-1 rounded text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#1F1F24] disabled:opacity-30 cursor-pointer"
                        >
                          <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMergeCue(cue.id)}
                          disabled={idx >= cues.length - 1}
                          aria-label={`Merge cue ${idx + 1} with next`}
                          title="Merge with next cue"
                          className="p-1 rounded text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#1F1F24] disabled:opacity-30 cursor-pointer"
                        >
                          <Combine className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCue(cue.id)}
                          aria-label={`Delete cue ${idx + 1}`}
                          title="Delete cue"
                          className="p-1 rounded text-[#71717A] hover:text-[#F87171] hover:bg-[#F87171]/10 cursor-pointer"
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
                      className="w-full rounded-md bg-[#09090B] border border-[#303038] px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6A1A] resize-none leading-snug"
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
                                  ? 'bg-[#FF6A1A]/14 border-[#FF6A1A] text-[#FF8040]'
                                  : 'bg-[#17171B] border-[#303038] text-[#A1A1AA] hover:text-[#F4F4F5]'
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
                        <span className="text-[#71717A] mr-0.5">In:</span>
                        <button
                          type="button"
                          onClick={() => onNudgeCue(cue.id, -0.1, 0)}
                          aria-label={`Nudge cue ${idx + 1} start earlier by 100ms`}
                          className="px-1.5 py-0.5 rounded bg-[#17171B] hover:bg-[#1F1F24] text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#232329] cursor-pointer"
                        >
                          -100ms
                        </button>
                        <button
                          type="button"
                          onClick={() => onNudgeCue(cue.id, 0.1, 0)}
                          aria-label={`Nudge cue ${idx + 1} start later by 100ms`}
                          className="px-1.5 py-0.5 rounded bg-[#17171B] hover:bg-[#1F1F24] text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#232329] cursor-pointer"
                        >
                          +100ms
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[#71717A] mr-0.5">Out:</span>
                        <button
                          type="button"
                          onClick={() => onNudgeCue(cue.id, 0, -0.1)}
                          aria-label={`Nudge cue ${idx + 1} end earlier by 100ms`}
                          className="px-1.5 py-0.5 rounded bg-[#17171B] hover:bg-[#1F1F24] text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#232329] cursor-pointer"
                        >
                          -100ms
                        </button>
                        <button
                          type="button"
                          onClick={() => onNudgeCue(cue.id, 0, 0.1)}
                          aria-label={`Nudge cue ${idx + 1} end later by 100ms`}
                          className="px-1.5 py-0.5 rounded bg-[#17171B] hover:bg-[#1F1F24] text-[#A1A1AA] hover:text-[#F4F4F5] border border-[#232329] cursor-pointer"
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
            <h3 className="font-display text-xs font-bold text-[#F4F4F5]">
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
                        ? 'bg-[#FF6A1A]/14 border-[#FF6A1A] text-[#F4F4F5]'
                        : 'bg-[#17171B] border-[#232329] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1F1F24] hover:border-[#303038]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#F4F4F5]">
                      {p.label}
                    </div>
                    <div className="text-[11px] text-[#A1A1AA] mt-0.5">
                      {p.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Remotion Motion & Tempo */}
          <div className="space-y-3 pt-3 border-t border-[#232329]">
            <h3 className="font-display text-xs font-bold text-[#F4F4F5]">
              Remotion Animation
            </h3>

            <div>
              <label
                htmlFor="caption-motion-select"
                className="block text-[11px] text-[#A1A1AA] mb-1"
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
                className="w-full bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6A1A]"
              >
                {MOTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-[11px] text-[#A1A1AA] mb-1.5">
                Spring Tempo
              </span>
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-md bg-[#09090B] border border-[#232329]">
                {TEMPOS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      onStyleChange({ ...styleConfig, tempo: t.id })
                    }
                    className={`py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                      styleConfig.tempo === t.id
                        ? 'bg-[#1F1F24] text-[#F4F4F5]'
                        : 'text-[#71717A] hover:text-[#A1A1AA]'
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
                    className="text-[#A1A1AA]"
                  >
                    Word Group Window
                  </label>
                  <span className="font-mono-tabular text-[#F4F4F5]">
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
          <div className="space-y-3 pt-3 border-t border-[#232329]">
            <h3 className="font-display text-xs font-bold text-[#F4F4F5]">
              Typography &amp; Placement
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="caption-font-select"
                  className="block text-[11px] text-[#A1A1AA] mb-1"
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
                  className="w-full bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6A1A]"
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="caption-weight-select"
                  className="block text-[11px] text-[#A1A1AA] mb-1"
                >
                  Weight
                </label>
                <select
                  id="caption-weight-select"
                  value={styleConfig.fontWeight}
                  onChange={(e) =>
                    onStyleChange({
                      ...styleConfig,
                      fontWeight: Number(e.target.value) as 500 | 600 | 700 | 800,
                    })
                  }
                  className="w-full bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5 text-xs text-[#F4F4F5] focus:outline-none focus:border-[#FF6A1A]"
                >
                  <option value={600}>SemiBold (600)</option>
                  <option value={700}>Bold (700)</option>
                  <option value={800}>ExtraBold (800)</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <label htmlFor="caption-size-slider" className="text-[#A1A1AA]">
                  Font Size
                </label>
                <span className="font-mono-tabular text-[#F4F4F5]">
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
              <span className="block text-[11px] text-[#A1A1AA] mb-1.5">
                Vertical Position
              </span>
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-md bg-[#09090B] border border-[#232329]">
                {(['bottom', 'center', 'top'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() =>
                      onStyleChange({ ...styleConfig, position: pos })
                    }
                    className={`py-1 text-[11px] font-medium capitalize rounded transition-colors cursor-pointer ${
                      styleConfig.position === pos
                        ? 'bg-[#1F1F24] text-[#F4F4F5]'
                        : 'text-[#71717A] hover:text-[#A1A1AA]'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer pt-1">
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
                className="rounded border-[#303038] bg-[#09090B] accent-[#FF6A1A]"
              />
            </label>
          </div>

          {/* Colors, Pill Highlight & Overlays */}
          <div className="space-y-3 pt-3 border-t border-[#232329]">
            <h3 className="font-display text-xs font-bold text-[#F4F4F5]">
              Colors &amp; Motion Overlays
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between gap-2 text-[11px] text-[#A1A1AA] bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5">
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

              <label className="flex items-center justify-between gap-2 text-[11px] text-[#A1A1AA] bg-[#09090B] border border-[#303038] rounded-md px-2.5 py-1.5">
                <span>Highlight</span>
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
              <label className="flex items-center gap-2 text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={styleConfig.useHighlightPill}
                  onChange={(e) =>
                    onStyleChange({
                      ...styleConfig,
                      useHighlightPill: e.target.checked,
                    })
                  }
                  className="rounded border-[#303038] bg-[#09090B] accent-[#FF6A1A]"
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
                <label htmlFor="bg-opacity-slider" className="text-[#A1A1AA]">
                  Backdrop Opacity
                </label>
                <span className="font-mono-tabular text-[#F4F4F5]">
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
                <label htmlFor="stroke-width-slider" className="text-[#A1A1AA]">
                  Text Outline
                </label>
                <span className="font-mono-tabular text-[#F4F4F5]">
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
              <label className="flex items-center justify-between text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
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
                  className="rounded border-[#303038] bg-[#09090B] accent-[#FF6A1A]"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer">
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
                  className="rounded border-[#303038] bg-[#09090B] accent-[#FF6A1A]"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
