import React, { useMemo, useState } from "react";
import {
  startOfToday,
  daysUntil,
  urgency,
  URGENCY_COLOR,
  fmt,
} from "../lib/data.js";

/**
 * A coordinate axis with features plotted on it — the same way you'd
 * read a genome browser lane, except the coordinate is time. Deadlines are
 * lollipop markers coloured by urgency; rolling positions have no date and
 * are counted underneath rather than plotted.
 */
export default function DeadlineTrack({ deadlines, rolling, onPick }) {
  const today = startOfToday();

  const { start, end, months } = useMemo(() => {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const last = deadlines.length ? deadlines[deadlines.length - 1].date : null;
    const minEnd = new Date(start.getFullYear(), start.getMonth() + 14, 1);
    const end =
      last && last > minEnd
        ? new Date(last.getFullYear(), last.getMonth() + 2, 1)
        : minEnd;

    const months = [];
    const cur = new Date(start);
    while (cur <= end) {
      months.push(new Date(cur));
      cur.setMonth(cur.getMonth() + 1);
    }
    return { start, end, months };
  }, [deadlines, today]);

  const span = end - start;
  const pct = (d) => Math.max(0, Math.min(100, ((d - start) / span) * 100));

  // Stagger stems so near-simultaneous deadlines stay readable.
  const rows = [];
  const placed = deadlines.map((d) => {
    const x = pct(d.date);
    let row = 0;
    while (rows[row] !== undefined && x - rows[row] < 7) row++;
    rows[row] = x;
    return { ...d, x, row };
  });

  const upcoming = deadlines.filter((d) => daysUntil(d.date, today) >= 0);
  const [active, setActive] = useState(null);
  const activeDays = active ? daysUntil(active.date, today) : null;

  return (
    <section className="track" aria-label="Deadline track">
      <div className="track-head">
        <h2 className="track-title">
          Deadline track
          <span className="sep">·</span> {upcoming.length} dated
          <span className="sep">·</span> {months.length} months plotted
        </h2>
        {active ? (
          <div className="track-readout" style={{ color: URGENCY_COLOR[urgency(activeDays)] }}>
            <span className="track-readout-name">{active.institution.name}</span>
            <span className="track-readout-meta">
              {fmt(active.date)}
              {activeDays >= 0 ? ` · ${activeDays}d` : " · passed"}
              {!active.confirmed ? " · unconfirmed" : ""}
            </span>
          </div>
        ) : (
          <div className="track-legend">
            <span style={{ color: "var(--t)" }}><i style={{ background: "currentColor" }} />≤30 days</span>
            <span style={{ color: "var(--g)" }}><i style={{ background: "currentColor" }} />≤90 days</span>
            <span style={{ color: "var(--c)" }}><i style={{ background: "currentColor" }} />later</span>
          </div>
        )}
      </div>

      <div className="track-scroll">
        <div className="track-lane">
          {/* faint alternating month bands, like a browser's ruler */}
          {months.map((m, i) =>
            i % 2 === 0 ? (
              <div
                key={`band-${i}`}
                className="track-band"
                style={{ left: `${pct(m)}%`, width: `${pct(months[i + 1] || end) - pct(m)}%` }}
              />
            ) : null
          )}

          <div className="track-axis" />

          <div className="track-now" style={{ left: `${pct(today)}%` }}>
            <span className="pulse" />
          </div>

          {months.map((m, i) => {
            const isYearStart = m.getMonth() === 0 || i === 0;
            return (
              <div
                key={m.toISOString()}
                className={`track-tick${isYearStart ? " year" : ""}`}
                style={{ left: `${pct(m)}%` }}
              >
                <b />
                <span>
                  {m.toLocaleDateString("en-GB", { month: "short" })}
                  {isYearStart ? ` ’${String(m.getFullYear()).slice(2)}` : ""}
                </span>
              </div>
            );
          })}

          {placed.map((d) => {
            const days = daysUntil(d.date, today);
            const color = URGENCY_COLOR[urgency(days)];
            const height = 22 + d.row * 18;
            const isActive = active?.key === d.key;
            return (
              <button
                key={d.key}
                className={`marker${isActive ? " active" : ""}`}
                style={{ left: `${d.x}%`, color, height }}
                onClick={() => onPick?.(d)}
                onMouseEnter={() => setActive(d)}
                onMouseLeave={() => setActive((cur) => (cur?.key === d.key ? null : cur))}
                onFocus={() => setActive(d)}
                onBlur={() => setActive((cur) => (cur?.key === d.key ? null : cur))}
                title={`${d.institution.name} — ${fmt(d.date)}`}
              >
                <span className="marker-stem" style={{ height: height - 11 }} />
                <span className="marker-dot" />
              </button>
            );
          })}
        </div>
      </div>

      <p className="track-rolling">
        <span className="rolling-dot" />
        <b>{rolling}</b> more open on a rolling basis — no date to miss, apply
        as they open
      </p>
    </section>
  );
}
