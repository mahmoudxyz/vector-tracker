import React from "react";
import { weeklyPulse } from "../lib/data.js";

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Late one" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/**
 * The board's heartbeat — one editorial line at the very top of Next. It states
 * what wants you now, what you moved this week, and what's dated within seven
 * days, so opening the app immediately answers "where do things stand?".
 */
export default function Pulse({ institutions, track }) {
  const p = weeklyPulse(institutions);
  const isStudy = track === "study";

  const parts = [];
  if (p.doNow > 0)
    parts.push(<span key="now" className="pulse-hot"><b>{p.doNow}</b> {p.doNow === 1 ? "thing needs" : "things need"} you now</span>);
  if (!isStudy && p.contacted7 > 0)
    parts.push(<span key="c"><b>{p.contacted7}</b> reached out to this week</span>);
  if (!isStudy && p.deadlines7 > 0)
    parts.push(<span key="d"><b>{p.deadlines7}</b> {p.deadlines7 === 1 ? "deadline" : "deadlines"} within 7 days</span>);

  return (
    <p className="pulse">
      <span className="pulse-hi">{greeting()}.</span>{" "}
      {parts.length ? (
        parts.map((el, i) => (
          <React.Fragment key={i}>
            {i > 0 && <span className="pulse-sep">·</span>}
            {el}
          </React.Fragment>
        ))
      ) : (
        <span className="pulse-calm">all quiet — a good moment to add targets or send a note.</span>
      )}
    </p>
  );
}
