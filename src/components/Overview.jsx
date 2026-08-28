import React from "react";
import {
  insight, statusColor, STATUS_META, TRACK_META, statusesFor, TERMINAL, daysUntil,
} from "../lib/data.js";

/**
 * The whole board in one calm panel — not a row of dashboard boxes.
 * A hairline figure rail (how big, how much in motion, the track's quality
 * metric, the nearest date) sits over a single pipeline funnel that shows the
 * dataset flowing stage by stage. One surface, one width, aligned to everything
 * else on the page. Clicking a funnel segment jumps to that slice in Browse.
 */
export default function Overview({ institutions, track = "phd", deadlines = [], onExplore }) {
  const t = TRACK_META[track];
  const s = insight(institutions, track);
  const isStudy = track === "study";
  const isJob = track === "job";

  const live = statusesFor(track).filter((x) => !TERMINAL.has(x));
  const counts = Object.fromEntries(s.funnel.map((f) => [f.status, f.n]));
  const liveTotal = live.reduce((a, st) => a + (counts[st] || 0), 0) || 1;

  const nd = nextDeadline(deadlines);
  const metric = isStudy
    ? { value: s.advanced, unit: "", label: "mastered", note: `of ${s.groups} ${t.poss}` }
    : isJob
    ? { value: pct(s.salaried, s.institutions), unit: "%", label: "salaried", note: `${s.salaried} of ${s.institutions}` }
    : { value: pct(s.pr, s.institutions), unit: "%", label: "count for PR", note: `${s.pr} of ${s.institutions}` };

  const fourth = isStudy
    ? { value: s.teaching, unit: "", label: "teaching", note: "can explain back" }
    : nd
    ? { value: nd.days === 0 ? "•" : nd.days, unit: nd.days === 0 ? "today" : "d", label: "next deadline", note: nd.name }
    : { value: "—", unit: "", label: "no deadlines", note: isJob ? "rolling roles" : "add one to a programme" };

  const figures = [
    { value: s.institutions, unit: "", label: t.orgs, note: `${s.countries} ${s.countries === 1 ? "country" : "countries"}`, onClick: onExplore },
    { value: s.active, unit: "", label: `${t.poss} active`, note: `of ${s.groups}` },
    metric,
    fourth,
  ];

  return (
    <section className="overview">
      <div className="ov-rail">
        {figures.map((f, i) => {
          const Tag = f.onClick ? "button" : "div";
          return (
            <Tag key={i} className="ov-fig" onClick={f.onClick} type={f.onClick ? "button" : undefined}>
              <span className="ov-val">
                {f.value}
                {f.unit && <span className="ov-unit">{f.unit}</span>}
              </span>
              <span className="ov-lab">{f.label}</span>
              <span className="ov-note">{f.note}</span>
            </Tag>
          );
        })}
      </div>

      <div className="ov-funnel">
        <div className="ov-bar" role="img" aria-label="Pipeline by stage">
          {live.map((st) => {
            const n = counts[st] || 0;
            if (n === 0) return null;
            return (
              <button
                key={st}
                className="ov-seg"
                style={{ flexGrow: n, background: statusColor(st) }}
                title={`${STATUS_META[st].label}: ${n}`}
                onClick={onExplore}
              >
                {n / liveTotal > 0.06 ? n : ""}
              </button>
            );
          })}
          {liveTotal === 1 && s.groups === 0 && <span className="ov-seg empty" style={{ flexGrow: 1 }} />}
        </div>
        <div className="ov-legend">
          {live.map((st) => {
            const n = counts[st] || 0;
            return (
              <span key={st} className={`ov-leg${n === 0 ? " off" : ""}`}>
                <i style={{ background: n ? statusColor(st) : "var(--line-strong)" }} />
                {STATUS_META[st].label}
                <b>{n}</b>
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function nextDeadline(deadlines = []) {
  const up = deadlines
    .map((d) => ({ d, days: daysUntil(d.date) }))
    .filter((x) => x.days >= 0)
    .sort((a, b) => a.days - b.days)[0];
  if (!up) return null;
  return { days: up.days, name: up.d.institution?.name || up.d.label || "upcoming" };
}

function pct(n, d) {
  return d ? Math.round((n / d) * 100) : 0;
}
