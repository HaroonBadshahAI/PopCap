import React from 'react';

export type InfoModalTab = 'engine' | 'shortcuts' | 'guide' | null;

interface HeaderBarProps {
  activeModal: InfoModalTab;
  onOpenModal: (tab: InfoModalTab) => void;
  onOpenExport: () => void;
  hasCues: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeModal,
  onOpenModal,
  onOpenExport,
  hasCues,
}) => {
  return (
    <header className="h-14 px-6 border-b border-[#232329] bg-[#111114] flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Single-element PopCap wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onOpenModal(null);
        }}
        className="inline-flex items-center gap-2.5 font-display text-[18px] font-extrabold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF6A1A] rounded"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <rect width="24" height="24" rx="6" fill="#FF6A1A" />
          <path
            d="M8.5 7.25H13.5C15.57 7.25 17 8.58 17 10.5C17 12.42 15.57 13.75 13.5 13.75H11V16.75H8.5V7.25ZM11 11.65H13.25C14.1 11.65 14.62 11.2 14.62 10.5C14.62 9.8 14.1 9.35 13.25 9.35H11V11.65Z"
            fill="#09090B"
          />
        </svg>
        PopCap
      </a>

      {/* Zone 2: 4 concise single-line navigation links */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A1A1AA]"
      >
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
