import React, { useMemo, useState } from "react";
import {
  STATUSES,
  STATUS_META,
  COUNTRY_NAMES,
  TRACK_META,
  daysUntil,
  statusColor,
  statusesFor,
  positionName,
  fmt,
  flag,
  actionQueue,
  nextStatus,
  fitScore,
} from "../lib/data.js";
import { InlineText, InlineDate, InlineSelect, toISO } from "./Inline.jsx";
import Icon from "./Icon.jsx";
import StageBar from "./StageBar.jsx";

/** onClick for a card that opens the drawer, but not when an inner control
 *  (link, input, select, button) was the actual target. */
function openHandler(onOpen, org) {
  return (e) => {
    if (e.target.closest("a, input, select, textarea, button, .drag-handle")) return;
    onOpen?.(org);
  };
}

/* ── Next up — one prioritised "what to do next" queue ───────── */

export function NextUp({ institutions, track, onOpen, onCompose, onAdvance, onSnooze, onCtxOrg, onCtxGroup }) {
  const t = TRACK_META[track];
  const queue = actionQueue(institutions);

  // Priority bands, not time buckets: the queue is already ranked by a blend of
  // deadline urgency, follow-up staleness, pipeline heat and tier. We just cut
  // it into three honest tiers of "how much does this want you today".
  const bands = [
    { key: "now", title: "Do now", sub: "deadlines, replies you owe, and chases that have gone cold", items: queue.filter((i) => i.heat === "critical" || i.heat === "high") },
    { key: "soon", title: "Soon", sub: "keep these moving this week", items: queue.filter((i) => i.heat === "normal") },
    { key: "warm", title: "Keep warm", sub: "no pressure yet — just don’t let them slip", items: queue.filter((i) => i.heat === "low") },
  ].filter((b) => b.items.length);

  const rowProps = { track, onOpen, onCompose, onAdvance, onSnooze, onCtxOrg, onCtxGroup };

  if (queue.length === 0) {
    return (
      <div className="empty">
        <div className="ico"><Icon name="check" size={30} /></div>
        <p>Nothing needs you right now.</p>
        <span>Email a {t.pos}, set a next action, or add a deadline — it’ll surface here</span>
      </div>
    );
  }

  return (
    <>
      {bands.map((b) => (
        <section key={b.key}>
          <div className={`bucket-head band-${b.key}${b.key === "now" ? " urgent" : ""}`}>
            <h2>{b.title}</h2><span className="rule" /><span className="n">{b.items.length}</span>
          </div>
          <p className="bucket-sub">{b.sub}</p>
          {b.items.map((item) => <ActionRow key={item.id} item={item} {...rowProps} />)}
        </section>
      ))}
    </>
  );
}

function ActionRow({ item, track, onOpen, onCompose, onAdvance, onSnooze, onCtxOrg, onCtxGroup }) {
  const { institution, group, date, days, status, step, reason, heat } = item;
  const ns = group ? nextStatus(status, track) : null;
  const canMail = group && track !== "study";
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const openMore = (e) => { e.stopPropagation(); (group ? onCtxGroup : onCtxOrg)?.(e, group || institution); };

  return (
    <article className={`acard clickable heat-${heat}`} onClick={openHandler(onOpen, institution)} onContextMenu={openMore}>
      <div className="acard-head">
        <div className="acard-tags">
          {status ? <Status value={status} /> : <span className="acard-kind">deadline</span>}
        </div>
        <div className="acard-actions">
          {canMail && <button className="icon-btn" title="Compose email" onClick={stop(() => onCompose(institution))}><Icon name="mail" /></button>}
          {group && onSnooze && <button className="icon-btn" title="Snooze 1 week" onClick={stop(() => onSnooze(group, 7))}><Icon name="snooze" /></button>}
          {ns && <button className="icon-btn go" title={`Advance → ${STATUS_META[ns].label}`} onClick={stop(() => onAdvance(group))}><Icon name="arrowRight" /></button>}
          <button className="icon-btn" title="More actions" onClick={openMore}><Icon name="chevronDown" /></button>
        </div>
      </div>

      {reason && (
        <p className="acard-why">
          <span className="heat-dot" aria-hidden />
          {reason}
        </p>
      )}
      <p className="acard-step">{step}</p>

      <div className="acard-foot">
        <span className="acard-org">
          <span className="acard-flag">{flag(institution.country)}</span>
          <strong>{institution.name}</strong>
          {group ? <span className="acard-pos">{positionName(group, track)}</span> : null}
          {date && !group ? <span className="acard-pos">{fmt(date)}{item.confirmed === false ? " · unconfirmed" : ""}</span> : null}
        </span>
        {group && <StageBar track={track} status={status} />}
      </div>
    </article>
  );
}

/* ── Pipeline — a colour-coded kanban, drag to move, right-click for more ─── */

export function Pipeline({ institutions, track, onEdit, onOpen, onCtxGroup, onQuickAdd }) {
  const t = TRACK_META[track];
  const [drag, setDrag] = useState(null);       // { iIndex, gIndex, status }
  const [over, setOver] = useState(null);       // status column being hovered
  const groups = institutions.flatMap((inst) => inst.groups.map((g) => ({ ...g, institution: inst })));

  const drop = (status) => {
    if (drag && drag.status !== status) onEdit(drag.iIndex, drag.gIndex, "status", status);
    setDrag(null); setOver(null);
  };

  const stages = statusesFor(track);

  if (groups.length === 0) {
    return (
      <div className="empty">
        <div className="ico"><Icon name="inbox" size={30} /></div>
        <p>No {t.poss} tracked yet.</p>
        <span>Use “New {t.pos}” up top, or open a {t.org} and add one</span>
      </div>
    );
  }

  return (
    <div className="board">
      {stages.map((status) => {
        const inColumn = groups.filter((g) => g.status === status);
        const color = statusColor(status);
        const isOver = over === status && drag && drag.status !== status;
        return (
          <section
            className={`column${isOver ? " drag-over" : ""}`}
            key={status}
            onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(status); } }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver((s) => (s === status ? null : s)); }}
            onDrop={(e) => { e.preventDefault(); drop(status); }}
          >
            <h3 className="column-head" style={{ color }}>
              <span className="title"><span className="swatch" />
                <span style={{ color: "var(--ink-2)" }}>{STATUS_META[status].label}</span>
              </span>
              <span className="n">{inColumn.length}</span>
            </h3>
            {inColumn.length === 0 ? (
              <div className="column-empty">{isOver ? "drop here" : ""}</div>
            ) : (
              inColumn.map((g) => (
                <article
                  className={`kcard${drag && drag.iIndex === g.iIndex && drag.gIndex === g.gIndex ? " dragging" : ""}`}
                  key={g.id}
                  draggable
                  onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setDrag({ iIndex: g.iIndex, gIndex: g.gIndex, status }); }}
                  onDragEnd={() => { setDrag(null); setOver(null); }}
                  onContextMenu={onCtxGroup ? (e) => onCtxGroup(e, g) : undefined}
                >
                  <div className="kcard-top">
                    <button className="kcard-title" onClick={() => onOpen?.(g.institution)} title="Open details">
                      <span className="acard-flag">{flag(g.institution.country)}</span>{g.institution.name}
                    </button>
                    <span className="drag-handle" aria-hidden><Icon name="grip" size={15} /></span>
                  </div>
                  <p className="kcard-pos">{positionName(g, track)}</p>
                  <div className="edit-zone" onMouseDown={(e) => e.stopPropagation()} draggable={false} onDragStart={(e) => e.preventDefault()}>
                    <InlineText key={`${g.id}-na`} value={g.next_action || ""} placeholder="+ next action"
                      onCommit={(v) => onEdit(g.iIndex, g.gIndex, "next_action", v)} />
                    <div className="kcard-foot">
                      <InlineDate key={`${g.id}-due`} value={toISO(g.due)} onCommit={(v) => onEdit(g.iIndex, g.gIndex, "due", v)} />
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}

/* ── Browse — the workhorse: filter, sort, scan ─────────────── */

const SORTS = {
  score: { label: "Priority score", cmp: (a, b) => fitScore(b) - fitScore(a) || a.tier - b.tier },
  fit: { label: "Your fit rating", cmp: (a, b) => (b.fit || 0) - (a.fit || 0) || a.tier - b.tier },
  tier: { label: "Tier", cmp: (a, b) => a.tier - b.tier || (b.fit || 0) - (a.fit || 0) },
  name: { label: "Name", cmp: (a, b) => a.name.localeCompare(b.name) },
  country: { label: "Country", cmp: (a, b) => (a.country || "").localeCompare(b.country) },
};

export function Browse({ institutions, track, onOpen, onCtxOrg, onQuickAdd, onBulkTier, onBulkDelete }) {
  const t = TRACK_META[track];
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");
  const [field, setField] = useState("");
  const [salaryOnly, setSalaryOnly] = useState(false);
  const [sort, setSort] = useState("score");
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState(() => new Set());

  const toggleSel = (iIndex) => setSel((prev) => {
    const next = new Set(prev);
    next.has(iIndex) ? next.delete(iIndex) : next.add(iIndex);
    return next;
  });
  const clearSel = () => setSel(new Set());
  const exitSelect = () => { setSelecting(false); clearSel(); };
  const selectedOrgs = institutions.filter((i) => sel.has(i.iIndex));

  const countries = useMemo(
    () => [...new Set(institutions.map((i) => i.country))].filter(Boolean).sort(),
    [institutions]
  );
  const fields = useMemo(
    () => [...new Set(institutions.flatMap((i) => i.fields))].sort(),
    [institutions]
  );

  const shown = institutions.filter((i) => {
    if (country && i.country !== country) return false;
    if (field && !i.fields.includes(field)) return false;
    if (salaryOnly && i.contract !== "salary") return false;
    if (q) {
      const hay = [i.name, i.city, i.country, ...(i.fields || []),
        ...i.groups.map((g) => `${g.pi} ${g.title} ${g.focus} ${g.notes}`)].join(" ").toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const activeFilters = (country ? 1 : 0) + (field ? 1 : 0) + (salaryOnly ? 1 : 0) + (q ? 1 : 0);
  const clear = () => { setQ(""); setCountry(""); setField(""); setSalaryOnly(false); };
  const byTier = [1, 2, 3].map((tier) => ({ tier, items: shown.filter((i) => i.tier === tier).sort(SORTS[sort].cmp) }));

  if (institutions.length === 0) {
    return (
      <div className="empty">
        <div className="ico"><Icon name="inbox" size={30} /></div>
        <p>No {t.orgs} in the {t.label} track yet.</p>
        <button className="btn primary" style={{ marginTop: 12 }} onClick={() => onQuickAdd?.("institution")}>
          + Add your first {t.org}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="toolbar">
        <div className="search-wrap">
          <span className="mag" aria-hidden><Icon name="search" size={15} /></span>
          <input id="browse-search" className="field" placeholder="Search name, city, focus, notes…   ( / )"
            value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="field" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option>
          {countries.map((c) => <option key={c} value={c}>{flag(c)} {COUNTRY_NAMES[c] || c}</option>)}
        </select>
        <select className="field" value={field} onChange={(e) => setField(e.target.value)}>
          <option value="">All fields</option>
          {fields.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <select className="field" value={sort} onChange={(e) => setSort(e.target.value)} title="Sort within each tier">
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>Sort: {v.label}</option>)}
        </select>
        {track !== "study" && <button className="toggle" aria-pressed={salaryOnly} onClick={() => setSalaryOnly((v) => !v)}>Salaried</button>}
        {activeFilters > 0 && <button className="toggle" onClick={clear} title="Clear all filters">Clear</button>}
        {(onBulkTier || onBulkDelete) && (
          <button className="toggle" aria-pressed={selecting} onClick={() => (selecting ? exitSelect() : setSelecting(true))} title="Select multiple to retier or remove">
            {selecting ? "Done" : "Select"}
          </button>
        )}
        <span className="toolbar-count">{shown.length}<i>/{institutions.length}</i></span>
      </div>

      {selecting && (
        <div className="bulkbar">
          <span className="bulk-count">{sel.size} selected</span>
          <span className="bulk-sep" />
          <span className="bulk-label">Set tier</span>
          {[1, 2, 3].map((tr) => (
            <button key={tr} className="bulk-btn" disabled={!sel.size} onClick={() => { onBulkTier?.(selectedOrgs, tr); clearSel(); }}>{tr}</button>
          ))}
          {onBulkDelete && (
            <button className="bulk-btn danger" disabled={!sel.size} onClick={() => { onBulkDelete(selectedOrgs); clearSel(); }}>Delete</button>
          )}
          <span className="bulk-spacer" />
          <button className="bulk-btn ghost" disabled={!sel.size} onClick={clearSel}>Clear</button>
        </div>
      )}

      {shown.length === 0 && (
        <div className="empty">
          <div className="ico"><Icon name="search" size={30} /></div>
          <p>Nothing matches those filters.</p>
          <span>Clear the search or pick a different country</span>
        </div>
      )}

      <div className="ledger">
        {byTier.map(({ tier, items }) =>
          items.length === 0 ? null : (
            <section className="ledger-section" key={tier}>
              <div className="ledger-head">
                <span className={`tier-badge t${tier}`}>Tier {tier}</span>
                <span className="ledger-head-label">{tier === 1 ? "apply seriously" : tier === 2 ? "parallel" : "opportunistic"}</span>
                <span className="ledger-rule" />
                <span className="ledger-count">{items.length}</span>
              </div>
              {items.map((i) => (
                <div className={`lrow${selecting ? " selecting" : ""}${sel.has(i.iIndex) ? " selected" : ""}`} key={i.id}
                  onClick={selecting ? () => toggleSel(i.iIndex) : openHandler(onOpen, i)}
                  onContextMenu={onCtxOrg ? (e) => onCtxOrg(e, i) : undefined}>
                  {selecting && (
                    <span className="lrow-check" aria-hidden>
                      <input type="checkbox" checked={sel.has(i.iIndex)} readOnly tabIndex={-1} />
                    </span>
                  )}
                  <div className="lrow-body">
                    <div className="lrow-title">
                      <span className="lrow-flag">{flag(i.country)}</span>
                      {i.url ? <a href={i.url} target="_blank" rel="noreferrer">{i.name}</a> : <span>{i.name}</span>}
                    </div>
                    <div className="lrow-sub">
                      <span>{i.city ? `${i.city}, ` : ""}{COUNTRY_NAMES[i.country] || i.country}</span>
                      {i.programme?.type === "rolling" && <span className="lrow-tag-min">rolling</span>}
                      {i.programme?.deadline && <span className="lrow-tag-min">{fmt(i.programme.deadline)}</span>}
                      {i.groups.map((g) => (
                        <span className="lrow-grp" key={g.id}>
                          <i className="gdot" style={{ background: statusColor(g.status) }} />
                          {positionName(g, track)}
                          {track === "job" && g.salary ? ` · ${g.salary}` : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="lrow-tags">
                    {i.contract === "salary" && <span className="tag">salaried</span>}
                    {i.counts_pr === true && <span className="tag pr">PR</span>}
                    {(i.fields || []).slice(0, 2).map((f) => <span className="tag" key={f}>{f}</span>)}
                  </div>
                  <div className="lrow-fit"><Fit n={i.fit || 0} /></div>
                  <Icon name="chevronRight" size={16} className="lrow-go" />
                </div>
              ))}
            </section>
          )
        )}
      </div>
    </>
  );
}

/* ── Small pieces ────────────────────────────────────────── */

function Fit({ n }) {
  return (
    <div style={{ textAlign: "right" }}>
      <div className="fit" title={`Fit ${n}/5`}>{"●".repeat(n)}<span className="off">{"○".repeat(Math.max(0, 5 - n))}</span></div>
      <div className="card-sub" style={{ marginTop: 4 }}>fit</div>
    </div>
  );
}

export function Chips({ inst }) {
  return (
    <div className="chips">
      {inst.track === "job" && <span className="chip job">Job</span>}
      {inst.track === "study" && <span className="chip salaried">{inst.mode === "teach" ? "Teaching" : inst.mode === "both" ? "Learn by teaching" : "Learning"}</span>}
      {inst.tier === 1 && inst.track !== "study" && <span className="chip tier1">Tier 1</span>}
      {inst.contract === "salary" && <span className="chip salaried">Salaried</span>}
      {inst.contract === "stipend" && <span className="chip">Stipend</span>}
      {inst.counts_pr === true && <span className="chip pr">Counts for PR</span>}
      {(inst.fields || []).map((f) => <span className="chip" key={f}>{f}</span>)}
    </div>
  );
}

export function Status({ value }) {
  const meta = STATUS_META[value] || STATUS_META["not-contacted"];
  return (
    <span className="status-pill" style={{ color: meta.color }}>
      <i className="dot" style={{ background: "currentColor" }} />{meta.label}
    </span>
  );
}
