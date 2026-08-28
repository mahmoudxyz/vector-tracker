import React from "react";
import Logo from "./Logo.jsx";
import Icon from "./Icon.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import StatusBar from "./StatusBar.jsx";
import { TRACKS, TRACK_META } from "../lib/data.js";

const NAV = [
  { id: "next", label: "Next up", icon: "clock" },
  { id: "pipeline", label: "Pipeline", icon: "columns" },
  { id: "browse", label: "Browse", icon: "list" },
  { id: "add", label: "Add", icon: "plus" },
];

/**
 * The spine of the app: brand, the PhD/Jobs switch, primary navigation, the
 * ⌘K launcher, and — pinned to the bottom — the project file and its save
 * state. A real left rail rather than a top tab bar.
 */
export default function Sidebar({
  track, setTrack, counts, tab, setTab, navCounts,
  onOpenCmdk, theme, onToggleTheme,
  path, writable, save, onReveal, onChoose,
}) {
  return (
    <aside className="sidebar">
      <div className="side-brand">
        <Logo size={24} />
        <span className="side-word">Vector</span>
        <span className="side-sub">/ ’27</span>
      </div>

      <div className="side-track" role="tablist" aria-label="Track">
        {TRACKS.map((tk) => (
          <button key={tk} className="side-seg" role="tab" aria-selected={track === tk} onClick={() => setTrack(tk)}>
            {TRACK_META[tk].label}
            <em>{counts?.[tk] ?? 0}</em>
          </button>
        ))}
      </div>

      <button className="side-search" onClick={onOpenCmdk}>
        <Icon name="search" size={15} />
        <span>Search…</span>
        <kbd>⌘K</kbd>
      </button>

      <nav className="side-nav" aria-label="Views">
        {NAV.map((n) => (
          <button
            key={n.id}
            className={`side-item${tab === n.id ? " active" : ""}`}
            aria-current={tab === n.id ? "page" : undefined}
            onClick={() => setTab(n.id)}
          >
            <Icon name={n.icon} size={17} />
            <span className="side-item-label">{n.label}</span>
            {navCounts?.[n.id] != null && <span className="side-item-n">{navCounts[n.id]}</span>}
          </button>
        ))}
      </nav>

      <div className="side-spacer" />

      <div className="side-foot">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        <StatusBar inline path={path} writable={writable} save={save} onChoose={onChoose} onReveal={onReveal} />
      </div>
    </aside>
  );
}
