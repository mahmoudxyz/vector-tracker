import React, { useCallback, useEffect, useMemo, useState } from "react";
import DeadlineTrack from "./components/DeadlineTrack.jsx";
import Overview from "./components/Overview.jsx";
import Sidebar from "./components/Sidebar.jsx";
import Detail from "./components/Detail.jsx";
import Logo from "./components/Logo.jsx";
import Icon from "./components/Icon.jsx";
import Modal from "./components/Modal.jsx";
import ContextMenu from "./components/ContextMenu.jsx";
import CommandPalette from "./components/CommandPalette.jsx";
import EmailComposer from "./components/EmailComposer.jsx";
import Pulse from "./components/Pulse.jsx";
import { NextUp, Pipeline, Browse } from "./components/Views.jsx";
import AddForm from "./components/AddForm.jsx";
import {
  parseInstitutions, collectDeadlines, rollingCount, daysUntil, allGroups,
  TRACK_META, statusesFor, STATUS_META, emailDraft, nextStatus, staleFollowUps, flag,
} from "./lib/data.js";
import {
  setGroupField, setInstitutionField, setProgrammeField,
  insertGroup, insertInstitution, removeInstitution, removeGroup, appendGroupEvent,
} from "./lib/yamlEdit.js";
import { downloadICS } from "./lib/ics.js";
import * as source from "./lib/dataSource.js";

const TABS = ["next", "pipeline", "browse", "add"];

export default function App() {
  const [tab, setTab] = useState("next");
  const [track, setTrack] = useState("phd");
  const [text, setText] = useState(null);
  const [path, setPath] = useState(null);
  const [writable, setWritable] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [save, setSave] = useState({ state: "idle", at: null });
  const [selected, setSelected] = useState(null);
  const [addModal, setAddModal] = useState(null);
  const [ctx, setCtx] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [cmdk, setCmdk] = useState(false);
  const [compose, setCompose] = useState(null);    // org being emailed, or null
  const [panel, setPanel] = useState(null);        // "stale" | "about" | null
  const [theme, setTheme] = useState(
    () => (typeof document !== "undefined" && document.documentElement.getAttribute("data-theme")) || "light"
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#15120b" : "#f3efe6");
    try { localStorage.setItem("phd-track.theme", theme); } catch {}
  }, [theme]);
  const toggleTheme = () => setTheme((v) => (v === "dark" ? "light" : "dark"));

  useEffect(() => {
    let alive = true;
    source.load().then((r) => { if (!alive) return; setText(r.text); setPath(r.path); setWritable(r.writable); setLoaded(true); });
    const offReload = source.onMenu("reload", async () => { const r = await source.load(); setText(r.text); setPath(r.path); });
    const offChoose = source.onMenu("choose", () => pickFile());
    return () => { alive = false; offReload(); offChoose(); };
  }, []);

  const { institutions, error } = useMemo(
    () => (text == null ? { institutions: [], error: null } : parseInstitutions(text)),
    [text]
  );

  const persist = useCallback(async (nextText) => {
    setText(nextText); setSave({ state: "saving", at: null });
    try { await source.save(nextText); setSave({ state: "saved", at: Date.now() }); }
    catch (e) { setSave({ state: "error", at: null, msg: e.message }); }
  }, []);

  const editGroup = useCallback((i, g, k, v) => persist(setGroupField(text, i, g, k, v)), [text, persist]);
  const editInst = useCallback((i, k, v) => persist(setInstitutionField(text, i, k, v)), [text, persist]);
  const editProg = useCallback((i, k, v) => persist(setProgrammeField(text, i, k, v)), [text, persist]);
  const addPosition = useCallback((i, block, prefer) => persist(insertGroup(text, i, block, prefer)), [text, persist]);
  const deleteInst = useCallback((i) => { setSelected(null); persist(removeInstitution(text, i)); }, [text, persist]);
  const bulkTier = useCallback((orgs, tier) => {
    if (!text || !orgs.length) return;
    let next = text;
    for (const o of orgs) next = setInstitutionField(next, o.iIndex, "tier", String(tier));
    persist(next);
  }, [text, persist]);
  const bulkDelete = useCallback((orgs) => {
    if (!text || !orgs.length) return;
    // Delete high index first so earlier removals don't shift later positions.
    const idxs = [...new Set(orgs.map((o) => o.iIndex))].sort((a, b) => b - a);
    let next = text;
    for (const i of idxs) next = removeInstitution(next, i);
    persist(next);
  }, [text, persist]);
  const deleteGroup = useCallback((i, g) => persist(removeGroup(text, i, g)), [text, persist]);
  const addEntry = useCallback((p) => {
    if (p.type === "institution") return persist(insertInstitution(text, p.block));
    return persist(insertGroup(text, p.iIndex, p.block, p.preferKey));
  }, [text, persist]);

  const pickFile = useCallback(async () => {
    const r = await source.chooseFile();
    if (r) { setText(r.text); setPath(r.path); setWritable(r.writable); setSave({ state: "idle", at: null }); }
  }, []);
  const reloadFile = useCallback(async () => { const r = await source.load(); setText(r.text); setPath(r.path); }, []);
  const newProjectFile = useCallback(async () => {
    const r = await source.newProject();
    if (r) { setText(r.text); setPath(r.path); setWritable(r.writable); setSave({ state: "idle", at: null }); setSelected(null); setTab("add"); }
  }, []);

  const openOrg = (org) => { setTrack(org.track); setSelected(org.iIndex); };
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const logEvent = (g, kind, note = "") => {
    if (!text) return;
    persist(appendGroupEvent(text, g.iIndex, g.gIndex, { on: todayISO(), kind, note }));
  };
  const advance = (g) => {
    const ns = nextStatus(g.status, g.institution?.track || track);
    if (!ns || !text) return;
    let next = setGroupField(text, g.iIndex, g.gIndex, "status", ns);
    // Advancing into a milestone stage records it in the log automatically.
    if (["replied", "interview", "offer", "applied"].includes(ns))
      next = appendGroupEvent(next, g.iIndex, g.gIndex, { on: todayISO(), kind: ns, note: "" });
    persist(next);
  };
  const logContact = (g) => {
    let next = setGroupField(text, g.iIndex, g.gIndex, "last_contact", todayISO());
    if (g.status === "not-contacted") next = setGroupField(next, g.iIndex, g.gIndex, "status", "emailed");
    next = appendGroupEvent(next, g.iIndex, g.gIndex, { on: todayISO(), kind: "emailed", note: "" });
    persist(next);
  };
  const snooze = (g, days) => {
    const base = g.due instanceof Date ? new Date(g.due) : new Date();
    base.setDate(base.getDate() + days);
    editGroup(g.iIndex, g.gIndex, "due", base.toISOString().slice(0, 10));
  };
  const openQuickAdd = useCallback((mode, target) => setAddModal({ mode, target: target ?? null }), []);
  const askConfirm = useCallback((message, onConfirm) => setConfirm({ message, onConfirm }), []);
  const copyEmail = (org) => { try { navigator.clipboard.writeText(emailDraft(org)); } catch {} };
  const FOLLOWUP_DAYS = 14;
  const logSent = (org) => {
    const g0 = org.groups?.[0];
    if (!g0 || !text) return;
    let next = setGroupField(text, org.iIndex, 0, "last_contact", todayISO());
    if (g0.status === "not-contacted") next = setGroupField(next, org.iIndex, 0, "status", "emailed");
    const due = new Date(); due.setDate(due.getDate() + FOLLOWUP_DAYS);
    next = setGroupField(next, org.iIndex, 0, "due", due.toISOString().slice(0, 10));
    next = appendGroupEvent(next, org.iIndex, 0, { on: todayISO(), kind: "emailed", note: "" });
    persist(next);
  };
  const openUrl = (url) => { if (url) window.open(url, "_blank", "noopener"); };

  const orgMenu = useCallback((e, org) => {
    e.preventDefault(); e.stopPropagation();
    const tm = TRACK_META[org.track];
    setCtx({ x: e.clientX, y: e.clientY, items: [
      { label: "Open details", onClick: () => openOrg(org) },
      org.url && { label: "Open website", onClick: () => openUrl(org.url) },
      { label: `Add ${tm.pos}`, onClick: () => openQuickAdd("group", org.iIndex) },
      org.track !== "study" && { label: "Compose email…", onClick: () => setCompose(org) },
      org.track !== "study" && { label: "Copy email draft", onClick: () => copyEmail(org) },
      { sep: true },
      { label: `Delete ${org.name}`, danger: true, onClick: () => askConfirm(`Delete “${org.name}” and its ${tm.poss}? This rewrites that block in your file.`, () => deleteInst(org.iIndex)) },
    ].filter(Boolean) });
  }, [openQuickAdd, askConfirm, deleteInst]);

  const groupMenu = useCallback((e, g) => {
    e.preventDefault(); e.stopPropagation();
    const tm = TRACK_META[g.institution.track];
    const isStudy = g.institution.track === "study";
    const ns = nextStatus(g.status, g.institution.track);
    setCtx({ x: e.clientX, y: e.clientY, items: [
      { label: "Open details", onClick: () => openOrg(g.institution) },
      ns && { label: `Advance to ${STATUS_META[ns].label}`, onClick: () => editGroup(g.iIndex, g.gIndex, "status", ns) },
      !isStudy && { label: "Compose email…", onClick: () => setCompose(g.institution) },
      !isStudy && { label: "Copy email draft", onClick: () => copyEmail(g.institution) },
      !isStudy && { label: "Mark contacted today", onClick: () => logContact(g) },
      { label: "Snooze 1 week", onClick: () => snooze(g, 7) },
      { header: "Move to" },
      ...statusesFor(g.institution.track).map((s) => ({ label: STATUS_META[s].label, checked: g.status === s, onClick: () => editGroup(g.iIndex, g.gIndex, "status", s) })),
      { sep: true },
      { label: `Delete this ${tm.pos}`, danger: true, onClick: () => askConfirm(`Delete this ${tm.pos}?`, () => deleteGroup(g.iIndex, g.gIndex)) },
    ].filter(Boolean) });
  }, [editGroup, askConfirm, deleteGroup, text]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "k") { e.preventDefault(); setCmdk((v) => !v); return; }
        if (k === "n") { e.preventDefault(); openQuickAdd("institution"); return; }
        if (k === "o") { e.preventDefault(); pickFile(); return; }
        return;
      }
      const el = e.target;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");
      if (typing) { if (e.key === "Escape") el.blur(); return; }
      const idx = ["1", "2", "3", "4"].indexOf(e.key);
      if (idx >= 0) { setTab(TABS[idx]); e.preventDefault(); }
      else if (e.key === "/") { setTab("browse"); e.preventDefault(); requestAnimationFrame(() => document.getElementById("browse-search")?.focus()); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openQuickAdd, pickFile]);

  const active = useMemo(() => institutions.filter((i) => i.track === track), [institutions, track]);
  const counts = useMemo(() => {
    const c = { phd: 0, job: 0 };
    for (const i of institutions) c[i.track] = (c[i.track] || 0) + 1;
    return c;
  }, [institutions]);
  const deadlines = useMemo(() => collectDeadlines(active), [active]);
  const upcoming = deadlines.filter((d) => daysUntil(d.date) >= 0);
  const soonest = upcoming[0] ? daysUntil(upcoming[0].date) : null;
  const groupCount = allGroups(active).length;
  const selectedOrg = selected == null ? null : institutions.find((i) => i.iIndex === selected) || null;
  const t = TRACK_META[track];

  const commands = useMemo(() => {
    const list = [
      { label: "Go to Next up", icon: "clock", run: () => setTab("next") },
      { label: "Go to Pipeline", icon: "columns", run: () => setTab("pipeline") },
      { label: "Go to Browse", icon: "list", run: () => setTab("browse") },
      { label: `New ${t.org}`, icon: "plus", hint: "⌘N", run: () => openQuickAdd("institution") },
      { label: `New ${t.pos}`, icon: "plus", run: () => openQuickAdd("group") },
      { label: track === "phd" ? "Switch to Jobs track" : "Switch to PhD track", icon: "arrowRight", run: () => setTrack(track === "phd" ? "job" : "phd") },
      { label: theme === "dark" ? "Switch to light theme" : "Switch to dark theme", icon: theme === "dark" ? "sun" : "moon", run: toggleTheme },
      { label: "Export deadlines (.ics)", icon: "calendar", run: () => downloadICS(active) },
      { label: "Copy all as YAML", icon: "file", run: () => { try { navigator.clipboard.writeText(text || ""); } catch {} } },
      { label: "Stale follow-ups", icon: "mail", run: () => setPanel("stale") },
      { label: "About Vector", icon: "compass", run: () => setPanel("about") },
    ];
    if (source.isDesktop) {
      list.push({ label: "Open project…", icon: "file", hint: "⌘O", run: pickFile });
      list.push({ label: "New project…", icon: "file", run: newProjectFile });
    }
    return list;
  }, [t, track, theme, active, text, openQuickAdd, pickFile, newProjectFile]);

  if (!loaded) {
    return <div className="boot"><Logo size={40} /><p>Loading your data…</p></div>;
  }
  if (error) {
    return (
      <div className="boot error">
        <Icon name="alert" size={34} />
        <p>{error}</p>
        <span>Fix the file and use ⌘R to reload, or open another project.</span>
        {source.isDesktop && <button className="btn ghost" onClick={pickFile}>Open a project…</button>}
      </div>
    );
  }

  const TITLES = {
    next: ["Next up", "What needs you, in priority order"],
    pipeline: ["Pipeline", "Drag a card between stages · right-click for more"],
    browse: ["Browse", `${active.length} ${t.orgs} · ${counts[track]} tracked`],
    add: ["Add", `A new ${t.org} or ${t.pos}`],
  };
  const [title, subtitle] = TITLES[tab];

  return (
    <div className="app">
      <Sidebar
        track={track} setTrack={setTrack} counts={counts}
        tab={tab} setTab={setTab}
        navCounts={{ next: upcoming.length, pipeline: groupCount, browse: active.length }}
        onOpenCmdk={() => setCmdk(true)}
        theme={theme} onToggleTheme={toggleTheme}
        path={path} writable={writable} save={save} onReveal={source.reveal} onChoose={pickFile}
      />

      <main className="main">
        <div className="viewbar">
          <div className="viewbar-inner">
            <div className="viewbar-heading">
              <h1 className="viewbar-title">{title}</h1>
              <p className="viewbar-sub">{subtitle}</p>
            </div>
            <div className="viewbar-actions">
              {tab !== "add" && (
                <button className="btn primary sm" onClick={() => openQuickAdd(tab === "pipeline" ? "group" : "institution")} title="New (⌘N)">
                  <Icon name="plus" size={14} /> New {tab === "pipeline" ? t.pos : t.org}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="content view" key={tab + track}>
          {tab === "next" && (
            <>
              <Pulse institutions={active} track={track} />
              {track !== "study" && (
                <DeadlineTrack deadlines={deadlines} rolling={rollingCount(active)} onPick={(d) => (d?.institution ? openOrg(d.institution) : null)} />
              )}
              <Overview institutions={active} track={track} deadlines={deadlines} onExplore={() => setTab("browse")} />
              <NextUp institutions={active} track={track} onOpen={openOrg} onCompose={setCompose} onAdvance={advance} onSnooze={snooze} onCtxOrg={orgMenu} onCtxGroup={groupMenu} />
            </>
          )}
          {tab === "pipeline" && <Pipeline institutions={active} track={track} onEdit={editGroup} onOpen={openOrg} onCtxGroup={groupMenu} onQuickAdd={openQuickAdd} />}
          {tab === "browse" && <Browse institutions={active} track={track} onOpen={openOrg} onCtxOrg={orgMenu} onQuickAdd={openQuickAdd}
            onBulkTier={writable ? bulkTier : undefined}
            onBulkDelete={writable ? ((orgs) => askConfirm(`Delete ${orgs.length} ${orgs.length === 1 ? t.org : t.orgs} and all their ${t.poss}? This rewrites those blocks in your file.`, () => bulkDelete(orgs))) : undefined} />}
          {tab === "add" && <AddForm institutions={active} track={track} writable={writable} onAdd={addEntry} />}
        </div>
      </main>

      <Detail
        org={selectedOrg} writable={writable}
        onClose={() => setSelected(null)}
        onEditInst={editInst} onEditProg={editProg} onEditGroup={editGroup}
        onAddPosition={addPosition} onReveal={source.reveal}
        onCtxGroup={groupMenu} onCompose={setCompose}
        onLogEvent={(i, gi, kind) => logEvent({ iIndex: i, gIndex: gi }, kind)}
        onDelete={(org) => askConfirm(`Delete “${org.name}” and its ${TRACK_META[org.track].poss}?`, () => deleteInst(org.iIndex))}
        onDeleteGroup={(g) => askConfirm(`Delete this ${TRACK_META[g.institution.track].pos} at ${g.institution.name}?`, () => deleteGroup(g.iIndex, g.gIndex))}
      />

      {addModal && (
        <Modal wide title={`New ${addModal.mode === "institution" ? t.org : t.pos}`} onClose={() => setAddModal(null)}>
          <AddForm institutions={active} track={track} writable={writable} onAdd={addEntry}
            initialMode={addModal.mode} initialTarget={addModal.target ?? undefined} compact onDone={() => setAddModal(null)} />
        </Modal>
      )}

      {compose && (
        <EmailComposer org={compose} writable={writable} onClose={() => setCompose(null)} onLogSent={logSent} />
      )}

      {panel === "stale" && (
        <Modal title="Stale follow-ups" onClose={() => setPanel(null)}>
          <StaleList institutions={active} onOpenOrg={(o) => { setPanel(null); openOrg(o); }} />
        </Modal>
      )}
      {panel === "about" && (
        <Modal title="About Vector" onClose={() => setPanel(null)}>
          <p className="prose" style={{ marginTop: 0 }}>
            <strong>Vector</strong> tracks PhD and industry applications on the way to a permanent move —
            one YAML file you own and git-sync, no backend, no accounts. Press <code>⌘K</code> for anything,
            <code>1–4</code> to switch views, <code>/</code> to search, drag cards between Pipeline stages,
            and right-click any row for actions.
          </p>
        </Modal>
      )}

      {confirm && (
        <Modal title="Please confirm" onClose={() => setConfirm(null)}>
          <p className="prose" style={{ marginTop: 0 }}>{confirm.message}</p>
          <div className="filters" style={{ marginTop: 18, justifyContent: "flex-end" }}>
            <button className="btn ghost" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="btn danger-btn" onClick={() => { confirm.onConfirm(); setConfirm(null); }}>Delete</button>
          </div>
        </Modal>
      )}

      {cmdk && <CommandPalette commands={commands} institutions={institutions} onOpenOrg={openOrg} onClose={() => setCmdk(false)} />}
      {ctx && <ContextMenu menu={ctx} onClose={() => setCtx(null)} />}
    </div>
  );
}

function StaleList({ institutions, onOpenOrg }) {
  const stale = staleFollowUps(institutions);
  if (stale.length === 0) {
    return <p className="prose" style={{ marginTop: 0 }}>Nothing waiting. No group has been in <em>emailed</em> long enough to chase — set <code>last_contact</code> when you email so this can track the wait.</p>;
  }
  return (
    <div>
      <p className="prose" style={{ marginTop: 0 }}>Emailed with no reply, oldest first. Time to nudge.</p>
      {stale.map((g) => (
        <button key={g.id} className="stale-row" onClick={() => onOpenOrg(g.institution)}>
          <span>{flag(g.institution.country)} <strong>{g.institution.name}</strong> · {g.pi || g.focus || "group"}</span>
          <span className="stale-age">{g.age === null ? "no date set" : `${g.age}d waiting`}</span>
        </button>
      ))}
    </div>
  );
}
