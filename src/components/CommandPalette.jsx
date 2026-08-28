import React, { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import { TRACK_META, positionName, flag } from "../lib/data.js";

/**
 * ⌘K launcher: one box to jump to any organization or run any command.
 * Type to filter, ↑/↓ to move, Enter to run, Esc to close.
 */
export default function CommandPalette({ commands, institutions, onOpenOrg, onClose }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const query = q.trim().toLowerCase();

  const cmds = useMemo(
    () => (query ? commands.filter((c) => c.label.toLowerCase().includes(query)) : commands),
    [commands, query]
  );
  const orgs = useMemo(() => {
    if (!query) return [];
    return institutions
      .filter((i) => `${i.name} ${i.city || ""} ${i.country} ${(i.fields || []).join(" ")} ${i.groups.map((g) => positionName(g, i.track)).join(" ")}`.toLowerCase().includes(query))
      .slice(0, 8);
  }, [institutions, query]);

  const items = useMemo(
    () => [...cmds.map((c) => ({ kind: "cmd", ...c })), ...orgs.map((o) => ({ kind: "org", org: o }))],
    [cmds, orgs]
  );

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-i="${sel}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const run = (it) => {
    if (!it) return;
    onClose();
    if (it.kind === "cmd") it.run();
    else onOpenOrg(it.org);
  };

  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); run(items[sel]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };

  let idx = -1;
  const row = (it, label, sub, iconEl) => {
    idx += 1;
    const i = idx;
    const active = i === sel;
    return (
      <button
        key={`${it.kind}-${label}-${i}`}
        data-i={i}
        className={`cmdk-row${active ? " active" : ""}`}
        onMouseMove={() => setSel(i)}
        onClick={() => run(it)}
      >
        <span className="cmdk-ico">{iconEl}</span>
        <span className="cmdk-label">{label}</span>
        {sub && <span className="cmdk-sub">{sub}</span>}
        {it.hint && <span className="cmdk-hint">{it.hint}</span>}
      </button>
    );
  };

  return (
    <div className="cmdk-scrim" onMouseDown={onClose}>
      <div className="cmdk" role="dialog" aria-label="Command palette" onMouseDown={(e) => e.stopPropagation()}>
        <div className="cmdk-input">
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Search organizations or run a command…"
            spellCheck={false}
          />
          <span className="cmdk-esc">esc</span>
        </div>

        <div className="cmdk-list" ref={listRef}>
          {cmds.length > 0 && <div className="cmdk-group">Commands</div>}
          {cmds.map((c) => row({ kind: "cmd", ...c }, c.label, null, <Icon name={c.icon || "arrowRight"} size={16} />))}

          {orgs.length > 0 && <div className="cmdk-group">{query ? "Results" : ""}</div>}
          {orgs.map((o) =>
            row(
              { kind: "org", org: o },
              `${flag(o.country)} ${o.name}`,
              [o.city, TRACK_META[o.track].label].filter(Boolean).join(" · "),
              <Icon name="open" size={16} />
            )
          )}

          {items.length === 0 && <div className="cmdk-empty">No matches for “{q}”.</div>}
        </div>
      </div>
    </div>
  );
}
