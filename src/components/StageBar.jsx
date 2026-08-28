import React from "react";
import { statusesFor, statusColor, STATUS_META, TERMINAL } from "../lib/data.js";

/**
 * A segmented progress bar for a pipeline: pips light up to the current stage
 * in that stage's colour. Turns "status: emailed" into a glanceable sense of
 * how far along an application (or a topic you're learning) actually is.
 */
export default function StageBar({ track, status, labelled }) {
  const stages = statusesFor(track).filter((s) => !TERMINAL.has(s));
  const rejected = TERMINAL.has(status);
  const idx = stages.indexOf(status);
  const color = statusColor(status);

  return (
    <div className={`stagebar${rejected ? " done" : ""}`} title={STATUS_META[status]?.label || status}>
      <div className="stagebar-pips">
        {stages.map((s, i) => (
          <span
            key={s}
            className={`spip${!rejected && i <= idx ? " on" : ""}`}
            style={!rejected && i <= idx ? { background: color } : undefined}
          />
        ))}
      </div>
      {labelled && (
        <span className="stagebar-label" style={{ color: rejected ? "var(--ink-4)" : color }}>
          {STATUS_META[status]?.label || status}
        </span>
      )}
    </div>
  );
}
