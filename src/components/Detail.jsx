import React, { useEffect, useState } from "react";
import {
  statusesFor,
  STATUS_META,
  COUNTRY_NAMES,
  TRACK_META,
  WORK_MODES,
  SENIORITY,
  STUDY_MODES,
  statusColor,
  positionName,
  emailDraft,
  flag,
  fmt,
  fmtShort,
  EVENT_KINDS,
} from "../lib/data.js";
import { InlineText, InlineArea, InlineDate, InlineSelect, Field, toISO } from "./Inline.jsx";
import { Chips } from "./Views.jsx";
import Icon from "./Icon.jsx";
import StageBar from "./StageBar.jsx";

/**
 * The record, opened. A right-side drawer that shows everything about one
 * organization and lets you edit any of it in place — org priority and fit,
 * the programme deadline, every role/group and its status — each change a
 * surgical write to the YAML file. Also drafts a cold email, the main channel
 * for rolling positions.
 */
export default function Detail({ org, writable, onClose, onEditInst, onEditProg, onEditGroup, onAddPosition, onReveal, onDelete, onDeleteGroup, onCtxGroup, onLogEvent, onCompose }) {
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!org) return;
    const onKey = (e) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org]);

  if (!org) return null;
  const t = TRACK_META[org.track];

  const close = () => {
    setClosing(true);
    setTimeout(() => { setClosing(false); onClose(); }, 180);
  };

  const inst = (key, val) => onEditInst(org.iIndex, key, val);
  const prog = (key, val) => onEditProg(org.iIndex, key, val);

  const addPosition = () => {
    const idKey = org.track === "job" ? "title" : org.track === "study" ? "topic" : "pi";
    const st = org.track === "study" ? "backlog" : "not-contacted";
    const block = `      - ${idKey}: ""\n        status: ${st}`;
    onAddPosition(org.iIndex, block, org.positionsKey);
  };

  return (
    <div className={`drawer-scrim${closing ? " out" : ""}`} onMouseDown={close}>
      <aside
        className={`drawer${closing ? " out" : ""}`}
        role="dialog"
        aria-label={org.name}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="drawer-head">
          <div className="drawer-title">
            <span className="drawer-badge" data-track={org.track}>{t.label}</span>
            <h2>{flag(org.country)} {org.name}</h2>
            <p className="card-sub">
              {org.city ? `${org.city} · ` : ""}{COUNTRY_NAMES[org.country] || org.country}
            </p>
          </div>
          <button className="drawer-close" onClick={close} aria-label="Close"><Icon name="x" size={15} /></button>
        </header>

        <Chips inst={org} />

        <div className="drawer-actions">
          {org.url && (
            <a className="btn ghost sm" href={org.url} target="_blank" rel="noreferrer"><Icon name="external" size={14} /> Open site</a>
          )}
          {org.track !== "study" && onCompose && (
            <button className="btn ghost sm" onClick={() => onCompose(org)}><Icon name="mail" size={14} /> Compose</button>
          )}
          <CopyEmail org={org} />
          {writable && <button className="btn ghost sm" onClick={onReveal}>Reveal file</button>}
          {onDelete && (
            <button className="btn ghost sm danger-btn" onClick={() => onDelete(org)}>Delete</button>
          )}
        </div>

        <section className="drawer-section">
          <h3 className="drawer-h">{t.org} details</h3>
          <div className="d-grid">
            <Field label="Name"><InlineText value={org.name} onCommit={(v) => inst("name", v)} /></Field>
            <Field label="City"><InlineText value={org.city || ""} placeholder="—" onCommit={(v) => inst("city", v)} /></Field>
            <Field label="Website"><InlineText value={org.url || ""} placeholder="https://" onCommit={(v) => inst("url", v)} /></Field>
            <Field label={org.track === "study" ? "Priority" : "Priority tier"}>
              <InlineSelect value={String(org.tier)} onCommit={(v) => inst("tier", v)}
                options={[{ value: "1", label: "1 · high" }, { value: "2", label: "2 · medium" }, { value: "3", label: "3 · low" }]} />
            </Field>
            <Field label={org.track === "study" ? "Confidence" : "Fit"}>
              <InlineSelect value={String(org.fit || 3)} onCommit={(v) => inst("fit", v)}
                options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: "●".repeat(n) + "○".repeat(5 - n) }))} />
            </Field>
            {org.track === "study" ? (
              <Field label="Intent">
                <InlineSelect value={org.mode || "learn"} onCommit={(v) => inst("mode", v)}
                  options={[{ value: "learn", label: "learn it" }, { value: "teach", label: "teach it" }, { value: "both", label: "learn by teaching" }]} />
              </Field>
            ) : (
              <>
                <Field label="Contract">
                  <InlineSelect value={org.contract || "unknown"} onCommit={(v) => inst("contract", v)}
                    options={[{ value: "salary", label: "salary" }, { value: "stipend", label: "stipend" }, { value: "unknown", label: "unknown" }]} />
                </Field>
                <Field label="Counts for PR">
                  <InlineSelect value={String(org.counts_pr)} onCommit={(v) => inst("counts_pr", v)}
                    options={[{ value: "true", label: "yes" }, { value: "false", label: "no" }, { value: "unknown", label: "unknown" }]} />
                </Field>
              </>
            )}
          </div>
        </section>

        {(org.track === "phd" || org.programme) && (
          <section className="drawer-section">
            <h3 className="drawer-h">Programme</h3>
            <div className="d-grid">
              <Field label="Type">
                <InlineSelect value={org.programme?.type || "rolling"} onCommit={(v) => prog("type", v)}
                  options={[{ value: "rolling", label: "rolling" }, { value: "structured", label: "structured" }]} />
              </Field>
              <Field label="Deadline"><InlineDate value={toISO(org.programme?.deadline)} onCommit={(v) => prog("deadline", v)} /></Field>
              <Field label="Confirmed">
                <InlineSelect value={String(org.programme?.confirmed === true)} onCommit={(v) => prog("confirmed", v)}
                  options={[{ value: "true", label: "verified" }, { value: "false", label: "estimate" }]} />
              </Field>
              <Field label="Name"><InlineText value={org.programme?.name || ""} placeholder="e.g. HIPP" onCommit={(v) => prog("name", v)} /></Field>
            </div>
          </section>
        )}

        <section className="drawer-section">
          <div className="drawer-h-row">
            <h3 className="drawer-h">{t.poss} · {org.groups.length}</h3>
            <button className="btn ghost sm" onClick={addPosition}>+ Add {t.pos}</button>
          </div>
          {org.groups.length === 0 && (
            <p className="prose" style={{ fontSize: 13 }}>No {t.poss} yet. Add one to start tracking a contact.</p>
          )}
          {org.groups.map((g) => (
            <PositionCard key={g.id} g={{ ...g, institution: org }} track={org.track}
              onEdit={(k, v) => onEditGroup(org.iIndex, g.gIndex, k, v)}
              onLog={onLogEvent ? (kind) => onLogEvent(org.iIndex, g.gIndex, kind) : undefined}
              onDelete={onDeleteGroup ? () => onDeleteGroup({ ...g, institution: org }) : undefined}
              onContextMenu={onCtxGroup ? (e) => onCtxGroup(e, { ...g, institution: org }) : undefined} />
          ))}
        </section>
      </aside>
    </div>
  );
}

function PositionCard({ g, track, onEdit, onLog, onDelete, onContextMenu }) {
  const color = statusColor(g.status);
  const isJob = track === "job";
  const isStudy = track === "study";
  const posWord = isStudy ? "topic" : isJob ? "role" : "group";
  return (
    <div className="position" onContextMenu={onContextMenu}>
      <div className="position-head">
        <span className="status-pill" style={{ color }}>
          <i className="dot" style={{ background: "currentColor" }} />
          {STATUS_META[g.status].label}
        </span>
        <StageBar track={track} status={g.status} />
        {onDelete && (
          <button className="mini-btn danger" onClick={onDelete} title={`Delete this ${posWord}`}><Icon name="trash" size={13} /> Delete</button>
        )}
      </div>

      <div className="d-grid">
        {isStudy ? (
          <Field label="Topic"><InlineText value={g.topic || ""} placeholder="e.g. Dynamic programming" onCommit={(v) => onEdit("topic", v)} /></Field>
        ) : isJob ? (
          <Field label="Role title"><InlineText value={g.title || ""} placeholder="Bioinformatics Engineer" onCommit={(v) => onEdit("title", v)} /></Field>
        ) : (
          <Field label="Group leader"><InlineText value={g.pi || ""} placeholder="PI name" onCommit={(v) => onEdit("pi", v)} /></Field>
        )}
        <Field label={isStudy ? "Notes / focus" : isJob ? "Team / focus" : "Focus"}><InlineText value={g.focus || ""} placeholder={isStudy ? "What to cover" : "What they work on"} onCommit={(v) => onEdit("focus", v)} /></Field>
        <Field label={isStudy ? "Stage" : "Status"}>
          <InlineSelect value={g.status} style={{ color }} onCommit={(v) => onEdit("status", v)}
            options={statusesFor(track).map((s) => ({ value: s, label: STATUS_META[s].label }))} />
        </Field>
        <Field label={isStudy ? "Review by" : "Due"}><InlineDate value={toISO(g.due)} onCommit={(v) => onEdit("due", v)} /></Field>

        {isJob && (
          <>
            <Field label="Salary"><InlineText value={g.salary || ""} placeholder="90–110k" onCommit={(v) => onEdit("salary", v)} /></Field>
            <Field label="Work mode">
              <InlineSelect value={g.mode || ""} onCommit={(v) => onEdit("mode", v)}
                options={[{ value: "", label: "—" }, ...WORK_MODES.map((m) => ({ value: m, label: m }))]} />
            </Field>
            <Field label="Seniority">
              <InlineSelect value={g.seniority || ""} onCommit={(v) => onEdit("seniority", v)}
                options={[{ value: "", label: "—" }, ...SENIORITY.map((m) => ({ value: m, label: m }))]} />
            </Field>
            <Field label="Source link"><InlineText value={g.source || ""} placeholder="LinkedIn / board URL" onCommit={(v) => onEdit("source", v)} /></Field>
          </>
        )}

        {track === "phd" && (
          <Field label="Last contact"><InlineDate value={toISO(g.last_contact)} onCommit={(v) => onEdit("last_contact", v)} /></Field>
        )}
        {!isStudy && (
          <Field label="Contact email"><InlineText value={g.email || ""} placeholder="name@lab.edu" onCommit={(v) => onEdit("email", v)} /></Field>
        )}
      </div>

      <Field label="Next action"><InlineText value={g.next_action || ""} placeholder={isStudy ? "Next thing to do" : "What you owe them"} onCommit={(v) => onEdit("next_action", v)} /></Field>
      <Field label="Notes"><InlineArea value={g.notes || ""} placeholder="Anything worth remembering" onCommit={(v) => onEdit("notes", v)} /></Field>

      {onLog && <Timeline events={g.events} track={track} onLog={onLog} />}

      {!isStudy && (
        <div className="d-field">
          <div className="draft-head">
            <span className="d-field-k">Email draft</span>
            <button className="mini-btn" onClick={() => onEdit("draft", emailDraft({ ...g.institution, groups: [g] }))} title="Fill with a starter template you can edit">
              {g.draft ? "Reset to template" : "Insert template"}
            </button>
          </div>
          <InlineArea value={g.draft || ""} rows={8}
            placeholder="Write your outreach / application email here — it saves into your file"
            onCommit={(v) => onEdit("draft", v)} />
          {g.draft && (
            <button className="mini-btn" style={{ marginTop: 6, alignSelf: "flex-start" }}
              onClick={() => { try { navigator.clipboard.writeText(g.draft); } catch {} }}>Copy draft</button>
          )}
        </div>
      )}
    </div>
  );
}

/** The position's history — a reverse-chronological log of what happened, with
 *  one-tap buttons to record new events. This is what makes staleness and the
 *  weekly pulse truthful over time. */
function Timeline({ events = [], track, onLog }) {
  const kinds = track === "study" ? ["note"] : EVENT_KINDS;
  return (
    <div className="d-field timeline-field">
      <div className="draft-head">
        <span className="d-field-k">History</span>
        <div className="timeline-log">
          {kinds.map((k) => (
            <button key={k} className="tl-add" onClick={() => onLog(k)} title={`Log “${k}” today`}>+ {k}</button>
          ))}
        </div>
      </div>
      {events.length === 0 ? (
        <p className="timeline-empty">Nothing logged yet — record outreach and replies to build a real history.</p>
      ) : (
        <ul className="timeline">
          {[...events].reverse().map((e, i) => (
            <li key={i} className="tl-item">
              <span className={`tl-dot k-${e.kind}`} />
              <span className="tl-kind">{e.kind}</span>
              <span className="tl-date">{fmtShort(e.on)}</span>
              {e.note && <span className="tl-note">{e.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CopyEmail({ org }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(emailDraft(org));
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };
  return <button className="btn ghost sm" onClick={copy}>{done ? "Copied ✓" : "Copy email draft"}</button>;
}
