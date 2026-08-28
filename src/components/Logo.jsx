import React from "react";

/**
 * Vector's mark: four base-call nodes (T·A·C·G) rising along a vector, capped
 * with an arrowhead — a trajectory built out of sequence. Colours are the
 * project's base-call tokens, so the mark re-tints with the theme.
 */
export default function Logo({ size = 28, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden
    >
      {/* the vector guide */}
      <line x1="9" y1="31" x2="30" y2="10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.3" />
      {/* arrowhead */}
      <path d="M25.5 8.5 L32.5 7 L31 14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
      {/* base-call nodes along the trajectory */}
      <circle cx="9.4" cy="30.6" r="3.2" fill="var(--t)" />
      <circle cx="15.6" cy="24.4" r="3.2" fill="var(--a)" />
      <circle cx="21.8" cy="18.2" r="3.2" fill="var(--c)" />
      <circle cx="28" cy="12" r="3.2" fill="var(--g)" />
    </svg>
  );
}
