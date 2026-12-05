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
    <header className="h-14 px-6 border-b border-[#222733] bg-[#0E1016] flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Single-line brand wordmark */}
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onOpenModal(null);
        }}
        className="font-display text-lg font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 rounded"
      >
        Cadence
      </a>

      {/* Zone 2: 4 concise single-line navigation links */}
      <nav
        aria-label="Primary navigation"
        className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
      >
        <button
          type="button"
          onClick={() => onOpenModal(null)}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-blue-500 rounded cursor-pointer ${
            activeModal === null
              ? 'text-zinc-100 underline underline-offset-8 decoration-blue-500 decoration-2'
              : ''
          }`}
        >
          Studio
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('engine')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-blue-500 rounded cursor-pointer ${
            activeModal === 'engine'
              ? 'text-zinc-100 underline underline-offset-8 decoration-blue-500 decoration-2'
              : ''
          }`}
        >
          Sync Engine
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('shortcuts')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-blue-500 rounded cursor-pointer ${
            activeModal === 'shortcuts'
              ? 'text-zinc-100 underline underline-offset-8 decoration-blue-500 decoration-2'
              : ''
          }`}
        >
          Shortcuts
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('guide')}
          className={`py-1 transition-colors whitespace-nowrap shrink-0 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-blue-500 rounded cursor-pointer ${
            activeModal === 'guide'
              ? 'text-zinc-100 underline underline-offset-8 decoration-blue-500 decoration-2'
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
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-400"
        >
          Export
        </button>
      </div>
    </header>
  );
};
