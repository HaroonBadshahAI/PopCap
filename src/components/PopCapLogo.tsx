import React from 'react';

interface PopCapLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom geometric "PC" studio monogram mark for PopCap.
 * Designed as an architectural cinema-frame emblem in PopCap Orange (#FF6A1A)
 * with interlocked "P" and "C" letterforms cut cleanly in deep obsidian (#09090B).
 */
export const PopCapLogo: React.FC<PopCapLogoProps> = ({
  size = 28,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient
          id="popcap-emblem-grad"
          x1="2"
          y1="2"
          x2="34"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FF8040" />
          <stop offset="55%" stopColor="#FF6A1A" />
          <stop offset="100%" stopColor="#E55308" />
        </linearGradient>
      </defs>

      {/* Outer precision cinema-frame squircle */}
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9"
        fill="url(#popcap-emblem-grad)"
      />

      {/* Subtle inner hairline rim for crisp studio dimensionality */}
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="8"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="1"
      />

      {/* Geometric "P" stem + counter */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M7.5 10.5H13.8C16.55 10.5 18.4 12.22 18.4 14.85C18.4 17.48 16.55 19.2 13.8 19.2H10.9V25.5H7.5V10.5ZM10.9 13.45V16.25H13.45C14.48 16.25 15.1 15.72 15.1 14.85C15.1 13.98 14.48 13.45 13.45 13.45H10.9Z"
        fill="#09090B"
      />

      {/* Architectural "C" open kinetic frame */}
      <path
        d="M28.6 15.1C28.08 13.82 26.92 13.25 25.48 13.25C23.38 13.25 22.12 14.82 22.12 18C22.12 21.18 23.38 22.75 25.48 22.75C26.96 22.75 28.12 22.14 28.65 20.82L31.4 22.15C30.42 24.48 28.34 25.75 25.42 25.75C21.38 25.75 18.7 22.72 18.7 18C18.7 13.28 21.38 10.25 25.42 10.25C28.32 10.25 30.38 11.48 31.38 13.78L28.6 15.1Z"
        fill="#09090B"
      />
    </svg>
  );
};
