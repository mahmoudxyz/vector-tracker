import React, { useEffect, useState } from "react";
import { statusesFor, STATUS_META, COUNTRY_NAMES, TRACK_META, WORK_MODES, SENIORITY, STUDY_MODES } from "../lib/data.js";

const BLANK = {
  name: "", country: "NL", city: "", url: "",
  tier: "2", fit: "3", contract: "salary", fields: "", studyMode: "learn",
  progName: "", progType: "rolling", deadline: "", progUrl: "",
  pi: "", title: "", topic: "", focus: "", groupUrl: "", status: "",
  salary: "", mode: "", seniority: "", source: "",
  next_action: "", due: "", notes: "",
};

export default function AddForm({
  institutions = [], track = "phd", writable = false, onAdd,
  initialMode = "institution", initialTarget, compact = false, onDone,
}) {
  const t = TRACK_META[track];
  const isJob = track === "job";
  const isStudy = track === "study";
  const stages = statusesFor(track);
  const [f, setF] = useState(BLANK);
  const [mode, setMode] = useState(initialMode);
  const [copied, setCopied] = useState(false);
  const [added, setAdded] = useState(false);
  const [target, setTarget] = useState(initialTarget ?? institutions[0]?.iIndex ?? 0);

  useEffect(() => { setTarget(institutions[0]?.iIndex ?? 0); }, [track]); // eslint-disable-line
  const status = stages.includes(f.status) ? f.status : stages[0];

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setCopied(false); setAdded(false); };
  const ff = { ...f, status };
  const yamlOut = mode === "institution" ? institutionYaml(ff, track) : groupYaml(ff, track);
  const preferKey = t.key;

  const canAdd = mode === "institution"
    ? f.name.trim() !== ""
    : institutions.length > 0 && ((isStudy ? f.topic.trim() : isJob ? f.title.trim() : f.pi.trim()) || f.focus.trim());

  const copy = async () => { try { await navigator.clipboard.writeText(yamlOut); setCopied(true); } catch { setCopied(false); } };

  const add = () => {
    if (!canAdd || !onAdd) return;
    if (mode === "institution") onAdd({ type: "institution", block: institutionYaml(ff, track) });
    else onAdd({ type: "group", iIndex: Number(target), preferKey, block: groupLines(ff, 6, track).join("\n") });
    setF(BLANK); setAdded(true);
    if (onDone) setTimeout(onDone, 350);
  };

  return (
    <div className="form-page">
      <div className="seg-toggle">
        <button className="seg" aria-pressed={mode === "institution"} onClick={() => setMode("institution")}>New {t.org}</button>
        <button className="seg" aria-pressed={mode === "group"} onClick={() => setMode("group")}>New {t.pos}</button>
      </div>

      {mode === "group" && (
        <label className="field-label" style={{ display: "block" }}>
          Add this {t.pos} to
          <select className="field" style={{ marginTop: 6, width: "100%" }} value={target}
            onChange={(e) => { setTarget(e.target.value); setAdded(false); }}>
            {institutions.length === 0 && <option>No {t.orgs} yet</option>}
            {institutions.map((i) => <option key={i.id} value={i.iIndex}>{i.name}{i.city ? ` — ${i.city}` : ""}</option>)}
          </select>
        </label>
      )}

      <div className="form-grid">
        {mode === "institution" && (
          <>
            <label>{isStudy ? "Subject" : isJob ? "Company" : "Institution"}
              <input className="field" value={f.name} onChange={set("name")} placeholder={isStudy ? "Algorithms" : isJob ? "Roche" : "Wellcome Sanger Institute"} />
            </label>

            {isStudy ? (
              <label>Intent
                <select className="field" value={f.studyMode} onChange={set("studyMode")}>
                  <option value="learn">Learn it</option>
                  <option value="teach">Teach it</option>
                  <option value="both">Learn by teaching</option>
                </select>
              </label>
            ) : (
              <>
                <label>Country
                  <select className="field" value={f.country} onChange={set("country")}>
                    {Object.entries(COUNTRY_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label>City
                  <input className="field" value={f.city} onChange={set("city")} placeholder={isJob ? "Basel" : "Hinxton"} />
                </label>
                <label>Website
                  <input className="field" value={f.url} onChange={set("url")} placeholder="https://" />
                </label>
              </>
            )}

            <label>{isStudy ? "Priority" : "Priority tier"}
              <select className="field" value={f.tier} onChange={set("tier")}>
                <option value="1">1 — {isStudy ? "high" : "apply seriously"}</option>
                <option value="2">2 — {isStudy ? "medium" : "parallel"}</option>
                <option value="3">3 — {isStudy ? "low" : "opportunistic"}</option>
              </select>
            </label>
            <label>{isStudy ? "Confidence 1–5" : "Fit 1–5"}
              <input className="field" type="number" min="1" max="5" value={f.fit} onChange={set("fit")} />
            </label>

            {!isStudy && (
              <label>Contract
                <select className="field" value={f.contract} onChange={set("contract")}>
                  <option value="salary">Salary — counts for PR</option>
                  <option value="stipend">Stipend</option>
                  <option value="unknown">Unknown</option>
                </select>
              </label>
            )}
            <label>{isStudy ? "Tags, comma separated" : "Fields, comma separated"}
              <input className="field" value={f.fields} onChange={set("fields")} placeholder={isStudy ? "data-structures, dp" : "cancer-genomics, workflows"} />
            </label>

            {track === "phd" && (
              <>
                <label>Programme name<input className="field" value={f.progName} onChange={set("progName")} placeholder="Leave blank if rolling" /></label>
                <label>Application type
                  <select className="field" value={f.progType} onChange={set("progType")}>
                    <option value="rolling">Rolling</option><option value="structured">Structured, fixed deadline</option>
                  </select>
                </label>
                <label>Deadline<input className="field" type="date" value={f.deadline} onChange={set("deadline")} /></label>
                <label>Application page<input className="field" value={f.progUrl} onChange={set("progUrl")} placeholder="https://" /></label>
              </>
            )}
          </>
        )}

        {isStudy ? (
          <>
            <label>Topic<input className="field" value={f.topic} onChange={set("topic")} placeholder="Dynamic programming" /></label>
            <label>Notes / focus<input className="field" value={f.focus} onChange={set("focus")} placeholder="What to cover" /></label>
          </>
        ) : isJob ? (
          <>
            <label>Role title<input className="field" value={f.title} onChange={set("title")} placeholder="Bioinformatics Engineer" /></label>
            <label>Team / focus<input className="field" value={f.focus} onChange={set("focus")} placeholder="Clinical genomics platform" /></label>
            <label>Salary range<input className="field" value={f.salary} onChange={set("salary")} placeholder="90–110k" /></label>
            <label>Work mode
              <select className="field" value={f.mode} onChange={set("mode")}><option value="">—</option>{WORK_MODES.map((m) => <option key={m} value={m}>{m}</option>)}</select>
            </label>
            <label>Seniority
              <select className="field" value={f.seniority} onChange={set("seniority")}><option value="">—</option>{SENIORITY.map((m) => <option key={m} value={m}>{m}</option>)}</select>
            </label>
            <label>Source link<input className="field" value={f.source} onChange={set("source")} placeholder="LinkedIn / job board URL" /></label>
          </>
        ) : (
          <>
            <label>Group leader<input className="field" value={f.pi} onChange={set("pi")} placeholder="Name, or leave blank" /></label>
            <label>Focus<input className="field" value={f.focus} onChange={set("focus")} placeholder="Somatic variant calling" /></label>
            <label>Group page<input className="field" value={f.groupUrl} onChange={set("groupUrl")} placeholder="https://" /></label>
          </>
        )}

        <label>{isStudy ? "Stage" : "Status"}
          <select className="field" value={status} onChange={set("status")}>
            {stages.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </select>
        </label>
        <label>Next action<input className="field" value={f.next_action} onChange={set("next_action")} placeholder={isStudy ? "Read chapter 3" : isJob ? "Submit application" : "Email about Feb openings"} /></label>
        <label>{isStudy ? "Review by" : "Action due"}<input className="field" type="date" value={f.due} onChange={set("due")} /></label>
        <label style={{ gridColumn: "1 / -1" }}>Notes<input className="field" value={f.notes} onChange={set("notes")} /></label>
      </div>

      <div className="form-actions">
        <button className="btn primary" onClick={add} disabled={!canAdd}>{added ? "Added ✓" : writable ? "Add to file" : "Add"}</button>
        {!compact && <button className="btn ghost" onClick={copy}>{copied ? "Copied" : "Copy YAML"}</button>}
        <button className="btn ghost" onClick={() => { setF(BLANK); setCopied(false); setAdded(false); }}>Clear</button>
      </div>

      {!compact && (
        <details className="yaml-details">
          <summary>Preview the YAML this writes</summary>
          <textarea className="output" readOnly value={yamlOut} spellCheck={false} />
        </details>
      )}
    </div>
  );
}

/* ── YAML emitters ───────────────────────────────────────── */

const q = (s) => {
  const v = String(s ?? "").trim();
  if (!v) return '""';
  return /[:#\-{}[\],&*?|>'"%@`]/.test(v) ? JSON.stringify(v) : v;
};

function groupLines(f, indent, track) {
  const p = " ".repeat(indent);
  const add = (lines, k, v) => { if (String(v || "").trim()) lines.push(`${p}  ${k}: ${q(v)}`); };
  const lines = [];
  if (track === "study") {
    lines.push(`${p}- topic: ${q(f.topic)}`);
    add(lines, "focus", f.focus);
  } else if (track === "job") {
    lines.push(`${p}- title: ${q(f.title)}`);
    add(lines, "focus", f.focus);
    add(lines, "salary", f.salary);
    add(lines, "mode", f.mode);
    add(lines, "seniority", f.seniority);
    add(lines, "source", f.source);
  } else {
    lines.push(`${p}- pi: ${q(f.pi)}`);
    add(lines, "focus", f.focus);
    add(lines, "url", f.groupUrl);
  }
  lines.push(`${p}  status: ${f.status}`);
  add(lines, "next_action", f.next_action);
  if (f.due) lines.push(`${p}  due: ${f.due}`);
  add(lines, "notes", f.notes);
  return lines;
}

function groupYaml(f, track) {
  const key = TRACK_META[track].key;
  return [`# paste under the ${key}: key of the right ${TRACK_META[track].org}`, ...groupLines(f, 4, track)].join("\n");
}

function institutionYaml(f, track) {
  const isJob = track === "job";
  const isStudy = track === "study";
  const L = [];
  L.push(`  - name: ${q(f.name || "Untitled")}`);
  if (isJob) L.push(`    track: job`);
  if (isStudy) { L.push(`    track: study`); L.push(`    mode: ${f.studyMode}`); }
  if (!isStudy) {
    L.push(`    country: ${f.country}`);
    if (f.city) L.push(`    city: ${q(f.city)}`);
    if (f.url) L.push(`    url: ${f.url}`);
  }
  L.push(`    tier: ${f.tier}`);
  L.push(`    fit: ${f.fit}`);
  if (!isStudy) {
    L.push(`    contract: ${f.contract}`);
    L.push(`    counts_pr: ${f.contract === "salary" ? "true" : "unknown"}`);
  }

  const fields = f.fields.split(",").map((s) => s.trim()).filter(Boolean);
  if (fields.length) L.push(`    fields: [${fields.join(", ")}]`);

  if (track === "phd") {
    L.push("    programme:");
    if (f.progName || f.deadline || f.progType === "structured") {
      if (f.progName) L.push(`      name: ${q(f.progName)}`);
      L.push(`      type: ${f.progType}`);
      if (f.deadline) { L.push(`      deadline: ${f.deadline}`); L.push("      confirmed: false"); }
      if (f.progUrl) L.push(`      url: ${f.progUrl}`);
    } else {
      L.push("      type: rolling");
    }
  }

  const hasPos = isStudy ? (f.topic || f.focus) : isJob ? (f.title || f.focus) : (f.pi || f.focus || f.next_action || f.notes);
  if (hasPos) {
    L.push(`    ${TRACK_META[track].key}:`);
    L.push(...groupLines(f, 6, track));
  }
  return L.join("\n");
}
