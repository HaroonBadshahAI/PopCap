import React from 'react';
import { PopCapLogo } from './PopCapLogo';

export type InfoModalTab = 'engine' | 'shortcuts' | 'guide' | null;

interface HeaderBarProps {
  activeModal: InfoModalTab;
  onOpenModal: (tab: InfoModalTab) => void;
  onOpenExport: () => void;
  onBackToLanding?: () => void;
  hasCues: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeModal,
  onOpenModal,
  onOpenExport,
  onBackToLanding,
  hasCues,
}) => {
  return (
    <header className="h-14 px-6 border-b border-[#232329] bg-[#111114] flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Single-element PopCap wordmark with custom PC emblem */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onOpenModal(null);
          onBackToLanding?.();
        }}
        className="inline-flex items-center gap-2.5 font-display text-[18px] font-extrabold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF6A1A] rounded"
      >
        <PopCapLogo size={24} />
        PopCap
      </a>

      {/* Zone 2: 5 concise single-line navigation links */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A1A1AA]"
      >
        {onBackToLanding && (
          <button
            type="button"
            onClick={() => {
              onOpenModal(null);
              onBackToLanding();
            }}
            className="py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-[#FF6A1A] rounded cursor-pointer"
          >
            Overview
          </button>
        )}
        <button
          type="button"
          onClick={() => onOpenModal(null)}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-[#FF6A1A] rounded cursor-pointer ${
            activeModal === null
              ? 'text-[#F4F4F5] underline underline-offset-8 decoration-[#FF6A1A] decoration-2'
              : ''
          }`}
        >
          Studio
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('engine')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-[#FF6A1A] rounded cursor-pointer ${
            activeModal === 'engine'
              ? 'text-[#F4F4F5] underline underline-offset-8 decoration-[#FF6A1A] decoration-2'
              : ''
          }`}
        >
          Sync Engine
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('shortcuts')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-[#FF6A1A] rounded cursor-pointer ${
            activeModal === 'shortcuts'
              ? 'text-[#F4F4F5] underline underline-offset-8 decoration-[#FF6A1A] decoration-2'
              : ''
          }`}
        >
          Shortcuts
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('guide')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#F4F4F5] focus-visible:outline-2 focus-visible:outline-[#FF6A1A] rounded cursor-pointer ${
            activeModal === 'guide'
              ? 'text-[#F4F4F5] underline underline-offset-8 decoration-[#FF6A1A] decoration-2'
              : ''
          }`}
        >
          Guide
        </button>
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          disabled={!hasCues}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF6A1A] text-[#09090B] hover:bg-[#FF8040] disabled:bg-[#17171B] disabled:text-[#71717A] disabled:border disabled:border-[#232329] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF8040]"
        >
          Export
        </button>
      </div>
    </header>
  );
};
