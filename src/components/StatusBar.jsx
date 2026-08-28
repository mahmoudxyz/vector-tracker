import React, { useEffect, useState } from "react";
import { isDesktop } from "../lib/dataSource.js";

/**
 * Bottom status bar, read like an editor's: where the data lives, and whether
 * the last edit made it to disk. In the browser it says plainly that changes
 * are held in this browser only — the desktop app is what writes the file.
 */
export default function StatusBar({ path, writable, save, onChoose, onReveal, inline }) {
  const ago = useAgo(save.at);
  const label = save.state === "saved" ? ago : null;

  return (
    <footer className={`statusbar${inline ? " inline" : ""}`}>
      <div className="statusbar-left">
        {writable ? (
          <button
            className="path"
            onClick={onReveal}
            title="Reveal in folder"
          >
            <span className="path-dot" />
            {shorten(path)}
          </button>
        ) : (
          <span className="path browser">
            <span className="path-dot" />
            Browser storage — the desktop app writes the file
          </span>
        )}
      </div>

      <div className="statusbar-right">
        <SaveState state={save.state} label={label} msg={save.msg} />
        {isDesktop && (
          <button className="linkish" onClick={onChoose}>
            Change file…
          </button>
        )}
      </div>
    </footer>
  );
}

function SaveState({ state, label, msg }) {
  if (state === "saving") return <span className="save saving"><span className="spinner" />saving…</span>;
  if (state === "saved") return <span className="save saved">saved · {label}</span>;
  if (state === "error")
    return <span className="save error" title={msg}>save failed</span>;
  return <span className="save idle">up to date</span>;
}

function shorten(p) {
  if (!p) return "no file";
  const parts = p.split(/[\\/]/);
  return parts.slice(-2).join("/");
}

// Re-render the "saved" timestamp label as it ages, cheaply.
function useAgo(at) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!at) return;
    const id = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, [at]);
  if (!at) return "";
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  return `${m}m ago`;
}
