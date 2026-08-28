import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * A right-click menu. `menu` is { x, y, items } where each item is one of:
 *   { label, onClick, hint, danger, checked, disabled }
 *   { header: "Move to" }
 *   { sep: true }
 * Positions itself inside the viewport and dismisses on outside click,
 * Escape, scroll, resize, or after any item runs.
 */
export default function ContextMenu({ menu, onClose }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ x: menu.x, y: menu.y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const pad = 8;
    let x = menu.x, y = menu.y;
    if (x + width + pad > window.innerWidth) x = window.innerWidth - width - pad;
    if (y + height + pad > window.innerHeight) y = window.innerHeight - height - pad;
    setPos({ x: Math.max(pad, x), y: Math.max(pad, y) });
  }, [menu]);

  useEffect(() => {
    const close = () => onClose();
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [onClose]);

  return (
    <div className="ctx" ref={ref} style={{ left: pos.x, top: pos.y }} role="menu">
      {menu.items.map((it, i) => {
        if (it.sep) return <div className="menu-sep" key={i} />;
        if (it.header) return <div className="ctx-header" key={i}>{it.header}</div>;
        return (
          <button
            key={i}
            className={`menu-item${it.danger ? " danger" : ""}`}
            disabled={it.disabled}
            role="menuitem"
            onClick={() => { onClose(); it.onClick && it.onClick(); }}
          >
            <span className="menu-check">{it.checked ? "✓" : ""}</span>
            <span className="menu-label">{it.label}</span>
            {it.hint && <span className="menu-hint">{it.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}
