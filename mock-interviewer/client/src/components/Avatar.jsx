import React from "react";

/**
 * Interviewer Avatar component
 *
 * Features:
 * - SVG avatar in a circle
 * - CSS pulse animation when the interviewer is "active" or "speaking"
 * - Simple, accessible design
 */
function Avatar({ isActive }) {
  return (
    <div className={`avatar-container ${isActive ? "pulse-animation" : ""}`} aria-label="Interviewer">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        className="h-8 w-8"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M8 12l4-4 4 4M8 12L4 8" />
      </svg>
    </div>
  );
}

export default Avatar;