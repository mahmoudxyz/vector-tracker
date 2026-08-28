import React from "react";
import Icon from "./Icon.jsx";

/** A small light/dark switch. Controlled — App owns the theme state so the
 *  menu bar can flip it too. */
export default function ThemeToggle({ theme, onToggle }) {
  const dark = theme === "dark";
  return (
    <button
      className="theme-toggle"
      onClick={onToggle}
      title={`Switch to ${dark ? "light" : "dark"} theme`}
      aria-label={`Switch to ${dark ? "light" : "dark"} theme`}
    >
      <span className="glyph" aria-hidden><Icon name={dark ? "moon" : "sun"} size={15} /></span>
      {dark ? "Dark" : "Light"}
    </button>
  );
}
