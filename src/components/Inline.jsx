import React, { useEffect, useRef, useState } from "react";

/**
 * Click-to-edit fields that commit to the YAML file on blur / Enter and flash
 * green when the write lands — the editing feel of Notion/Obsidian, but every
 * keystroke you keep is a surgical splice into your data file.
 */
function useFlash() {
  const ref = useRef(null);
  const flash = () => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove("flash-save");
    void el.offsetWidth; // restart the animation
    el.classList.add("flash-save");
  };
  return [ref, flash];
}

export function InlineText({ value, placeholder, onCommit, className = "" }) {
  const [v, setV] = useState(value ?? "");
  const [ref, flash] = useFlash();
  useEffect(() => setV(value ?? ""), [value]);
  const commit = () => {
    if (v.trim() !== (value || "").trim()) {
      onCommit(v.trim());
      flash();
    }
  };
  return (
    <input
      ref={ref}
      className={`inline-edit ${className}`}
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setV(value ?? "");
      }}
    />
  );
}

export function InlineArea({ value, placeholder, onCommit, rows = 2 }) {
  const [v, setV] = useState(value ?? "");
  const [ref, flash] = useFlash();
  useEffect(() => setV(value ?? ""), [value]);
  const commit = () => {
    if (v.trim() !== (value || "").trim()) {
      onCommit(v.trim());
      flash();
    }
  };
  return (
    <textarea
      ref={ref}
      className="inline-edit inline-area"
      rows={rows}
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Escape") setV(value ?? "");
      }}
    />
  );
}

export function InlineDate({ value, onCommit }) {
  const [v, setV] = useState(value ?? "");
  const [ref, flash] = useFlash();
  useEffect(() => setV(value ?? ""), [value]);
  return (
    <input
      ref={ref}
      type="date"
      className="inline-edit inline-date"
      value={v || ""}
      onChange={(e) => {
        setV(e.target.value);
        if (e.target.value !== value) {
          onCommit(e.target.value);
          flash();
        }
      }}
    />
  );
}

export function InlineSelect({ value, options, onCommit, className = "", style }) {
  const [ref, flash] = useFlash();
  return (
    <select
      ref={ref}
      className={`inline-edit inline-select ${className}`}
      value={value ?? ""}
      style={style}
      onChange={(e) => {
        onCommit(e.target.value);
        flash();
      }}
    >
      {options.map((o) =>
        typeof o === "string" ? (
          <option key={o} value={o}>{o}</option>
        ) : (
          <option key={o.value} value={o.value}>{o.label}</option>
        )
      )}
    </select>
  );
}

/** A labelled row in the drawer: caption on the left, editor on the right. */
export function Field({ label, children }) {
  return (
    <div className="d-field">
      <span className="d-field-k">{label}</span>
      <div className="d-field-v">{children}</div>
    </div>
  );
}

export function toISO(date) {
  if (!date) return "";
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}
