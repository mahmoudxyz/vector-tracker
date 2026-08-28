import React, { useEffect, useRef, useState } from "react";
import { TRACKS, TRACK_META, staleFollowUps, collectDeadlines, flag } from "../lib/data.js";
import Modal from "./Modal.jsx";

/**
 * A custom application menu — File / Edit / View / Tools — that lives in the
 * window rather than the OS chrome, so it can be themed and carry app-specific
 * tools (quick-add, iCal export, stale-follow-up finder). Keyboard and
 * outside-click both dismiss it.
 */
export default function MenuBar({
  track, setTrack, tab, setTab, theme, onToggleTheme,
  isDesktop, writable, onOpenFile, onNewProject, onReload, onReveal,
  institutions, text, onOpenOrg, onQuickAdd,
}) {
  const [open, setOpen] = useState(null);
  const [modal, setModal] = useState(null);
  const barRef = useRef(null);
  const t = TRACK_META[track];

  useEffect(() => {
    const onDoc = (e) => { if (barRef.current && !barRef.current.contains(e.target)) setOpen(null); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, []);

  const pick = (fn) => () => { setOpen(null); fn && fn(); };
  const copyYaml = async () => { try { await navigator.clipboard.writeText(text || ""); } catch {} };
  const exportICS = () => downloadICS(collectDeadlines(institutions));

  return (
    <>
      <div className="menubar" ref={barRef}>
        <div className="menubar-menus">
          <Menu name="File" open={open} setOpen={setOpen}>
            <Item onClick={pick(onNewProject)} disabled={!isDesktop}>New project…</Item>
            <Item onClick={pick(onOpenFile)} disabled={!isDesktop} hint="⌘O">Open project (any .yaml)…</Item>
            <Item onClick={pick(onReveal)} disabled={!writable}>Reveal in folder</Item>
            <Item onClick={pick(onReload)} disabled={!isDesktop} hint="⌘R">Reload from disk</Item>
            <Sep />
            <Item onClick={pick(exportICS)}>Export deadlines (.ics)</Item>
            <Item onClick={pick(copyYaml)}>Copy all as YAML</Item>
          </Menu>

          <Menu name="Edit" open={open} setOpen={setOpen}>
            <Item onClick={pick(() => onQuickAdd("institution"))} hint="⌘N">New {t.org}…</Item>
            <Item onClick={pick(() => onQuickAdd("group"))} disabled={!institutions.length}>New {t.pos}…</Item>
          </Menu>

          <Menu name="View" open={open} setOpen={setOpen}>
            {TRACKS.map((tk) => (
              <Item key={tk} onClick={pick(() => setTrack(tk))} checked={track === tk}>{TRACK_META[tk].label} track</Item>
            ))}
            <Sep />
            {[["next", "Next up", "1"], ["pipeline", "Pipeline", "2"], ["browse", "Browse", "3"], ["add", "Add", "4"]].map(([id, label, k]) => (
              <Item key={id} onClick={pick(() => setTab(id))} checked={tab === id} hint={k}>{label}</Item>
            ))}
            <Sep />
            <Item onClick={pick(onToggleTheme)}>{theme === "dark" ? "Light theme" : "Dark theme"}</Item>
          </Menu>

          <Menu name="Tools" open={open} setOpen={setOpen}>
            <Item onClick={pick(() => setModal("stale"))}>Stale follow-ups…</Item>
            <Item onClick={pick(exportICS)}>Add deadlines to calendar…</Item>
            <Sep />
            <Item onClick={pick(() => setModal("about"))}>About Vector</Item>
          </Menu>
        </div>
      </div>

      {modal === "stale" && (
        <Modal title="Stale follow-ups" onClose={() => setModal(null)}>
          <StaleList institutions={institutions} onOpenOrg={(o) => { setModal(null); onOpenOrg(o); }} />
        </Modal>
      )}
      {modal === "about" && (
        <Modal title="About Vector" onClose={() => setModal(null)}>
          <p className="prose">
            <strong>Vector</strong> tracks PhD and industry applications on the way to a permanent
            move — one YAML file you own and git-sync, no backend, no accounts. Base-call colours
            map urgency; the deadline track reads like a genome browser. Press <code>1–4</code> to
            switch views, <code>/</code> to search, <code>⌘N</code> to add, drag cards between
            Pipeline columns, and right-click anything for actions.
          </p>
        </Modal>
      )}
    </>
  );
}

function Menu({ name, open, setOpen, children }) {
  const isOpen = open === name;
  return (
    <div className="menu">
      <button
        className={`menu-btn${isOpen ? " open" : ""}`}
        onClick={() => setOpen(isOpen ? null : name)}
        onMouseEnter={() => open && setOpen(name)}
      >
        {name}
      </button>
      {isOpen && <div className="menu-pop" role="menu">{children}</div>}
    </div>
  );
}

function Item({ children, onClick, disabled, checked, hint }) {
  return (
    <button className="menu-item" onClick={onClick} disabled={disabled} role="menuitem">
      <span className="menu-check">{checked ? "✓" : ""}</span>
      <span className="menu-label">{children}</span>
      {hint && <span className="menu-hint">{hint}</span>}
    </button>
  );
}
function Sep() { return <div className="menu-sep" />; }

function StaleList({ institutions, onOpenOrg }) {
  const stale = staleFollowUps(institutions);
  if (stale.length === 0) {
    return <p className="prose">Nothing waiting. No group has been in <em>emailed</em> long enough to chase — set <code>last_contact</code> when you email so this can track the wait.</p>;
  }
  return (
    <div>
      <p className="prose" style={{ marginTop: 0 }}>Emailed with no reply, oldest first. Time to nudge.</p>
      {stale.map((g) => (
        <button key={g.id} className="stale-row" onClick={() => onOpenOrg(g.institution)}>
          <span>{flag(g.institution.country)} <strong>{g.institution.name}</strong> · {g.pi || g.focus || "group"}</span>
          <span className="stale-age">{g.age === null ? "no date set" : `${g.age}d waiting`}</span>
        </button>
      ))}
    </div>
  );
}

/* ── iCal export ─────────────────────────────────────────── */

function icsDate(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

function downloadICS(deadlines) {
  const dated = deadlines.filter((d) => d.date);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Vector//Application Tracker//EN", "CALSCALE:GREGORIAN"];
  for (const d of dated) {
    const start = new Date(d.date);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${d.key}@vector`,
      `DTSTAMP:${icsDate(new Date())}T000000Z`,
      `DTSTART;VALUE=DATE:${icsDate(start)}`,
      `DTEND;VALUE=DATE:${icsDate(end)}`,
      `SUMMARY:${d.institution.name} — ${d.label}${d.confirmed ? "" : " (unconfirmed)"}`,
      d.url ? `URL:${d.url}` : "",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.filter(Boolean).join("\r\n")], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "vector-deadlines.ics";
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
