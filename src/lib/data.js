import { parse } from "yaml";

// Application pipeline (PhD + jobs) and the study/teaching pipeline are two
// stage sets over one engine. Adding a track = adding a set here.
export const STATUSES = [
  "not-contacted",
  "emailed",
  "replied",
  "applied",
  "interview",
  "offer",
  "rejected",
];

const STUDY_STATUSES = ["backlog", "learning", "practicing", "confident", "teaching"];

/** The ordered stages for a track. */
export function statusesFor(track) {
  return track === "study" ? STUDY_STATUSES : STATUSES;
}
/** Terminal stages that don't advance / aren't "active". */
export const TERMINAL = new Set(["rejected", "archived"]);

export const COUNTRY_NAMES = {
  NL: "Netherlands", DE: "Germany", DK: "Denmark", SE: "Sweden",
  NO: "Norway", FI: "Finland", BE: "Belgium", ES: "Spain",
  CH: "Switzerland", UK: "United Kingdom", AT: "Austria", FR: "France",
  IT: "Italy", IE: "Ireland", CZ: "Czechia", PT: "Portugal", PL: "Poland",
  US: "United States", CA: "Canada", SG: "Singapore", AU: "Australia",
};

/**
 * Parse YAML text into normalised institutions. Returns { institutions, error }.
 * Ids are deterministic (derived from list position) so they stay stable across
 * re-parses — React keys don't churn, and every group carries its source
 * position (iIndex/gIndex) so in-app edits can be written back to the right
 * node in the file.
 */
export function parseInstitutions(text) {
  try {
    const parsed = parse(text);
    const list = parsed?.institutions;
    // An empty file, or one without an `institutions:` key, is a valid *new*
    // project — you can start adding to it. Only real syntax errors are errors.
    if (list == null) return { institutions: [], error: null };
    if (!Array.isArray(list)) {
      return { institutions: [], error: "The `institutions:` key must be a list." };
    }
    return { institutions: list.map(normalise), error: null };
  } catch (e) {
    return { institutions: [], error: `This file could not be parsed as YAML — ${e.message}` };
  }
}

/** Event kinds that count as "you touched this" for staleness / pulse. */
export const EVENT_KINDS = ["emailed", "replied", "called", "met", "applied", "interview", "note"];
const CONTACT_EVENTS = new Set(["emailed", "called", "met", "applied", "followed-up", "interview"]);

function normaliseEvents(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((e) => ({
      on: toDate(e?.on || e?.date),
      kind: e?.kind || e?.type || "note",
      note: e?.note || e?.text || "",
    }))
    .filter((e) => e.on)
    .sort((a, b) => a.on - b.on);
}

function normalise(inst, iIndex) {
  const id = `${slug(inst.name)}-${iIndex}`;
  const track = ["job", "study"].includes(inst.track) ? inst.track : "phd";
  const set = statusesFor(track);
  const fallback = track === "study" ? "backlog" : "not-contacted";
  // Positions live under `groups:` (PhD), `roles:` (jobs), or `topics:` (study).
  const positionsKey = inst.topics ? "topics" : inst.roles ? "roles" : "groups";
  const raw = inst.topics || inst.roles || inst.groups || [];
  const groups = raw.map((g, i) => ({
    ...g,
    id: `${id}-g${i}`,
    iIndex,
    gIndex: i,
    status: set.includes(g.status) ? g.status : fallback,
    due: toDate(g.due),
    email: g.email || null,
    contact: g.contact || null,
    events: normaliseEvents(g.events),
  }));
  const programme = inst.programme
    ? { ...inst.programme, deadline: toDate(inst.programme.deadline) }
    : null;
  return {
    ...inst,
    id,
    iIndex,
    track,
    positionsKey,
    groups,
    programme,
    fields: inst.fields || [],
    tier: inst.tier ?? 3,
  };
}

/** Tracks share one model; each carries its own vocabulary. Extend freely. */
export const TRACKS = ["phd", "job", "study"];
export const TRACK_META = {
  phd: { label: "PhD", org: "institution", orgs: "institutions", pos: "group", poss: "groups", who: "Group leader", key: "groups" },
  job: { label: "Jobs", org: "company", orgs: "companies", pos: "role", poss: "roles", who: "Hiring team", key: "roles" },
  study: { label: "Study", org: "subject", orgs: "subjects", pos: "topic", poss: "topics", who: "Source", key: "topics" },
};

/** Job-role vocabulary — rendered as chips, only when filled. */
export const WORK_MODES = ["remote", "hybrid", "onsite"];
export const SENIORITY = ["intern", "junior", "mid", "senior", "lead", "principal"];
/** Study intent — learn it, teach it, or learn-by-teaching. */
export const STUDY_MODES = ["learn", "teach", "both"];

/** How a position identifies itself across tracks. */
export function positionName(g, track) {
  if (track === "job") return g.title || g.focus || "role";
  if (track === "study") return g.topic || g.title || g.focus || "topic";
  return g.pi || g.focus || "group";
}

/** The next stage in a track's pipeline (terminal stages don't advance). */
export function nextStatus(s, track = "phd") {
  const set = statusesFor(track).filter((x) => !TERMINAL.has(x));
  const i = set.indexOf(s);
  return i >= 0 && i < set.length - 1 ? set[i + 1] : null;
}

/** The most recent time you actually reached out — the latest of `last_contact`
 *  and any contact-type event in the log. */
function lastTouch(g) {
  let latest = toDate(g.last_contact);
  if (Array.isArray(g.events)) {
    for (const e of g.events) {
      const on = e.on instanceof Date ? e.on : toDate(e.on);
      if (on && CONTACT_EVENTS.has(e.kind) && (!latest || on > latest)) latest = on;
    }
  }
  return latest;
}

/** Days since a group was last contacted, or null if never recorded. */
function contactAge(g, from) {
  const d = lastTouch(g);
  return d ? Math.round((from - d) / 86400000) : null;
}

/** Plain-language "what to do next" for a position — explicit action wins,
 *  otherwise a sensible default derived from where it sits in the pipeline. */
function stepFor(g, track, from) {
  if (g.next_action) return g.next_action;
  const age = contactAge(g, from);
  if (track === "study") {
    const name = g.topic || g.title || g.focus || "this topic";
    switch (g.status) {
      case "backlog": return `Start learning ${name}`;
      case "learning": return "Keep going · work an example";
      case "practicing": return "Practice — build or solve something";
      case "confident": return "Teach it back to lock it in";
      case "teaching": return "Maintain · teach or refresh";
      default: return "Review";
    }
  }
  switch (g.status) {
    case "not-contacted": return track === "job" ? "Apply / reach out about the role" : "Reach out about a PhD position";
    case "emailed": return age != null ? `Follow up — ${age}d since you emailed` : "Follow up on your email";
    case "replied": return "Reply and propose a call";
    case "applied": return "Await a decision · keep materials ready";
    case "interview": return "Prepare for the interview";
    case "offer": return "Decide on the offer";
    default: return "Review";
  }
}

const STAGE_RANK = {
  replied: 0, interview: 1, offer: 2, applied: 4, emailed: 6, "not-contacted": 9,
  practicing: 1, learning: 2, confident: 3, teaching: 6, backlog: 9,
};
const ACTIONABLE = new Set(["emailed", "replied", "applied", "interview", "offer", "learning", "practicing", "confident", "teaching"]);

/** Human-priority weight of a pipeline stage — a state where someone is
 *  waiting on YOU (replied, offer) outranks one where you're waiting on them. */
const STAGE_HEAT = {
  offer: 130, replied: 120, interview: 105, applied: 40,
  confident: 72, practicing: 46, learning: 26, teaching: 12, backlog: 8,
  emailed: 0, "not-contacted": 0,
};
const STAGE_REASON = {
  offer: "Offer on the table — decide",
  replied: "They replied — your move",
  interview: "Interview ahead — prepare",
  applied: "Applied — keep materials ready",
  confident: "Ready to teach it back",
  practicing: "Practising — push to confident",
  learning: "Learning — keep momentum",
  teaching: "Maintain — refresh it",
  backlog: "Not started — pick it up",
};
const TIER_BOOST = { 1: 16, 2: 8, 3: 0 };

/** The core of the prioritised queue: fold deadline urgency, follow-up
 *  staleness, pipeline heat and tier into one score, and surface the single
 *  dominant driver as a plain-language "why now". Higher = more urgent. */
function priorityOf(item, inst, g, from) {
  const tier = inst.tier || 3;
  let p = 0,
    reason = null,
    heat = "normal";

  // 1) Dated urgency (deadline or a group's own due date).
  if (item.date) {
    const d = item.days;
    if (d < 0) { p = 200 + Math.min(60, -d); reason = `Overdue ${-d}d`; heat = "critical"; }
    else if (d === 0) { p = 190; reason = "Due today"; heat = "critical"; }
    else if (d <= 7) { p = 150 + (7 - d); reason = `Due in ${d}d`; heat = "high"; }
    else if (d <= 30) { p = 88 + Math.round((30 - d) / 3); reason = `Due in ${d}d`; heat = "normal"; }
    else if (d <= 90) { p = 48; reason = `Due in ${d}d`; heat = "normal"; }
    else { p = 20; reason = `${d}d out`; heat = "low"; }
  }

  // 2) Pipeline heat — a hot stage can outrank a distant date.
  const status = g?.status;
  const stageP = STAGE_HEAT[status] ?? 0;
  if (stageP > p) {
    p = stageP;
    reason = STAGE_REASON[status] || reason;
    heat = status === "offer" || status === "replied" ? "critical"
      : status === "interview" || status === "confident" ? "high" : heat;
  }

  // 3) Staleness — an unanswered email ages into a chase.
  if (status === "emailed") {
    const age = contactAge(g, from);
    if (age === null && p < 62) { p = 62; reason = "Emailed — follow up"; heat = "high"; }
    else if (age >= 21 && p < 96) { p = 96; reason = `Emailed ${age}d ago — chase it`; heat = "high"; }
    else if (age >= 14 && p < 70) { p = 70; reason = `Emailed ${age}d ago — follow up soon`; }
    else if (age >= 7 && p < 44) { p = 44; reason = `Emailed ${age}d ago`; }
    else if (age != null && !reason) { reason = `Emailed ${age}d ago`; }
  }

  // 4) An explicit next_action is its own reason when nothing louder applies.
  if (g?.next_action && (!reason || p < 30)) reason = g.next_action;

  p += TIER_BOOST[tier] ?? 0;
  if (tier === 1 && reason) reason = `T1 · ${reason}`;

  return { priority: Math.round(p), reason: reason || item.step, heat };
}

/**
 * One prioritised list of what to do next: dated deadlines and per-group
 * actions, each with a plain-language step, a "why now" reason, a heat band,
 * and a numeric priority (higher = do sooner). Terminal and idle items are left
 * out so the list stays about decisions you actually owe.
 */
export function actionQueue(institutions, from = startOfToday()) {
  const items = [];
  const push = (raw, inst, g) => {
    const { priority, reason, heat } = priorityOf(raw, inst, g, from);
    items.push({ ...raw, priority, reason, heat });
  };
  for (const inst of institutions) {
    if (inst.programme?.deadline) {
      const days = daysUntil(inst.programme.deadline, from);
      push({
        id: `${inst.id}-prog`, institution: inst, group: null, kind: "deadline",
        date: inst.programme.deadline, days, status: null,
        step: inst.programme.name ? `Apply — ${inst.programme.name}` : "Application deadline",
        confirmed: inst.programme.confirmed === true, url: inst.programme.url || inst.url,
      }, inst, null);
    }
    for (const g of inst.groups) {
      const gg = { ...g, institution: inst };
      const actionable = ACTIONABLE.has(g.status) || !!g.next_action;
      const step = stepFor(gg, inst.track, from);
      if (g.due) {
        const days = daysUntil(g.due, from);
        push({ id: g.id, institution: inst, group: gg, kind: "action", date: g.due, days, status: g.status, step, url: g.url || inst.url }, inst, gg);
      } else if (actionable) {
        push({ id: g.id, institution: inst, group: gg, kind: "action", date: null, days: null, status: g.status, step, url: g.url || inst.url }, inst, gg);
      }
    }
  }
  return items.sort((a, b) => b.priority - a.priority || (a.days ?? 1e9) - (b.days ?? 1e9));
}

/**
 * A rough "how well does this target serve the goal" score (0–100). Tier is the
 * biggest lever; PR-counting and salaried posts matter for a permanent move; a
 * concrete focus and multiple open positions raise it. Deliberately transparent
 * and tweakable — it's a nudge for "who to reach out to next", not a verdict.
 */
export function fitScore(org) {
  const tier = org.tier || 3;
  let s = tier === 1 ? 45 : tier === 2 ? 28 : 12;
  if (org.counts_pr === true) s += 22;
  if (org.contract === "salary") s += 14;
  const g0 = (org.groups && org.groups[0]) || {};
  if (g0.focus || g0.topic) s += 10;
  if ((org.groups?.length || 0) > 1) s += 6;
  if (org.url) s += 3;
  return Math.min(100, s);
}
export function fitLabel(score) {
  return score >= 68 ? "strong" : score >= 44 ? "good" : "weak";
}

/** A cold-email / application draft for an org, keyed to the track. */
export function emailDraft(org) {
  const g = (org.groups && org.groups[0]) || {};
  if (org.track === "job") {
    const role = g.title || "the open position";
    return `Subject: Application — ${role}

Hello,

I'd like to apply for ${role} at ${org.name}. I'm a bioinformatics MSc student
with a prior career as a JVM backend engineer (Java, Spring, PostgreSQL, Docker,
AWS), now working on reproducible genomics infrastructure — Nextflow pipelines,
containerised workflows, and clinical/omics data engineering.

I bring production software engineering discipline to scientific tooling, which
is a rare and useful combination on bioinformatics teams. My CV is attached.

Best regards,
Mahmoud`;
  }
  const who = g.pi ? `Professor ${g.pi.split(" ").slice(-1)[0]}` : "Professor";
  const focus = g.focus || "your group's research";
  return `Subject: PhD enquiry — reproducible genomics & workflow engineering

Dear ${who},

I'm a bioinformatics MSc student at the University of Bologna (graduating 2027),
with a prior career as a JVM backend engineer (Java, Spring, microservices).
I'm writing about PhD openings in your group on ${focus}.

My angle is deliberately unusual: rather than applying as a biologist, I build
the reproducible infrastructure that genomics groups depend on — Nextflow
(which runs on the JVM, a rare overlap with my background), containerised
pipelines, and clinical/omics data engineering. I'm currently on an Erasmus
research placement at CEITEC before returning to Bologna to write my thesis.

Would you have time for a short call about whether this fits your group?

Best regards,
Mahmoud`;
}

/**
 * A small library of ready-to-send templates for an org, with variables already
 * filled from its first position. Each is {id, name, subject, body}. Study has
 * no outbound email, so it returns none. The composer renders these.
 */
export function emailTemplates(org) {
  const g = (org.groups && org.groups[0]) || {};
  const name = org.name || "your team";
  if (org.track === "study") return [];

  if (org.track === "job") {
    const role = g.title || "the open position";
    return [
      {
        id: "apply", name: "Application", subject: `Application — ${role}`,
        body: `Hello,

I'd like to apply for ${role} at ${name}. I'm a bioinformatics MSc student with a
prior career as a JVM backend engineer (Java, Spring, PostgreSQL, Docker, AWS),
now working on reproducible genomics infrastructure — Nextflow pipelines,
containerised workflows, and clinical/omics data engineering.

I bring production software-engineering discipline to scientific tooling, a rare
and useful combination on bioinformatics teams. My CV is attached.

Best regards,
Mahmoud`,
      },
      {
        id: "followup", name: "Follow-up", subject: `Re: ${role}`,
        body: `Hello,

I wanted to gently follow up on my application for ${role} at ${name}. I remain
very interested and would be glad to share more about my background or take a
short call at your convenience.

Best regards,
Mahmoud`,
      },
    ];
  }

  const who = g.pi ? `Professor ${g.pi.split(" ").slice(-1)[0]}` : "Professor";
  const focus = g.focus || "your group's research";
  return [
    {
      id: "enquiry", name: "Cold enquiry",
      subject: "PhD enquiry — reproducible genomics & workflow engineering",
      body: `Dear ${who},

I'm a bioinformatics MSc student at the University of Bologna (graduating 2027),
with a prior career as a JVM backend engineer (Java, Spring, microservices).
I'm writing about PhD openings in your group on ${focus}.

My angle is deliberately unusual: rather than applying as a biologist, I build
the reproducible infrastructure that genomics groups depend on — Nextflow (which
runs on the JVM, a rare overlap with my background), containerised pipelines, and
clinical/omics data engineering. I'm currently on an Erasmus research placement
at CEITEC before returning to Bologna to write my thesis.

Would you have time for a short call about whether this fits your group?

Best regards,
Mahmoud`,
    },
    {
      id: "followup", name: "Follow-up",
      subject: "Re: PhD enquiry — reproducible genomics",
      body: `Dear ${who},

I wrote to you recently about PhD openings in your group on ${focus} and wanted
to follow up briefly in case my message was buried. I'd be glad to send my CV or
a short research statement, or to talk whenever suits you.

Best regards,
Mahmoud`,
    },
    {
      id: "thanks", name: "After a reply",
      subject: "Re: PhD enquiry — reproducible genomics",
      body: `Dear ${who},

Thank you for getting back to me — I really appreciate it. ${focus ? "I'd love to go a level deeper on " + focus + " and how my infrastructure background could fit." : ""}

Would a short call in the next couple of weeks work? I'm flexible and happy to
fit your schedule.

Best regards,
Mahmoud`,
    },
  ];
}

/** Groups in `emailed` with no reply, past a threshold — the "chase me" list. */
export function staleFollowUps(institutions, days = 21, from = startOfToday()) {
  return allGroups(institutions)
    .filter((g) => g.status === "emailed")
    .map((g) => {
      const since = toDate(g.last_contact);
      const age = since ? Math.round((from - since) / 86400000) : null;
      return { ...g, age };
    })
    .filter((g) => g.age === null || g.age >= days)
    .sort((a, b) => (b.age ?? 9999) - (a.age ?? 9999));
}

function slug(s = "") {
  return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
}

/** YAML dates arrive as Date objects; strings are also accepted. */
function toDate(v) {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

export function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function daysUntil(date, from = startOfToday()) {
  if (!date) return null;
  return Math.round((date.getTime() - from.getTime()) / 86400000);
}

/** Urgency bands drive colour everywhere: <=30d, <=90d, beyond, past. */
export function urgency(days) {
  if (days === null) return "none";
  if (days < 0) return "past";
  if (days <= 30) return "now";
  if (days <= 90) return "soon";
  return "later";
}

export const URGENCY_COLOR = {
  now: "var(--t)",
  soon: "var(--g)",
  later: "var(--c)",
  past: "var(--ink-3)",
  none: "var(--ink-3)",
};

/**
 * Flatten every dated thing into one list: programme deadlines and
 * per-group action dates. This is what the track and Next up render.
 */
export function collectDeadlines(institutions) {
  const out = [];
  for (const inst of institutions) {
    if (inst.programme?.deadline) {
      out.push({
        key: `${inst.id}-prog`,
        institution: inst,
        date: inst.programme.deadline,
        label: inst.programme.name || "Application deadline",
        kind: "programme",
        confirmed: inst.programme.confirmed === true,
        url: inst.programme.url || inst.url,
      });
    }
    for (const g of inst.groups) {
      if (g.due) {
        out.push({
          key: g.id,
          institution: inst,
          date: g.due,
          label: g.next_action || g.pi || "Follow up",
          kind: "action",
          confirmed: true,
          url: g.url || inst.url,
        });
      }
    }
  }
  return out.sort((a, b) => a.date - b.date);
}

/** Institutions with no fixed date — shown separately, never lost. */
export function rollingCount(institutions) {
  return institutions.filter(
    (i) => !i.programme?.deadline && i.programme?.type !== "structured"
  ).length;
}

export function allGroups(institutions) {
  return institutions.flatMap((inst) =>
    inst.groups.map((g) => ({ ...g, institution: inst }))
  );
}

export function openActions(institutions) {
  return allGroups(institutions)
    .filter((g) => g.next_action)
    .sort((a, b) => {
      if (a.due && b.due) return a.due - b.due;
      if (a.due) return -1;
      if (b.due) return 1;
      return 0;
    });
}

export function fmt(date) {
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function fmtShort(date) {
  if (!date) return "—";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Two-letter country code → flag emoji (regional-indicator pair). */
export function flag(code) {
  if (!code || code.length !== 2) return "";
  const cc = code.toUpperCase();
  return String.fromCodePoint(
    0x1f1e6 + cc.charCodeAt(0) - 65,
    0x1f1e6 + cc.charCodeAt(1) - 65
  );
}

/** Per-status colour token + friendly label, so status reads the same everywhere. */
export const STATUS_META = {
  "not-contacted": { color: "var(--ink-4)", label: "not contacted" },
  emailed: { color: "var(--g)", label: "emailed" },
  replied: { color: "var(--g)", label: "replied" },
  applied: { color: "var(--c)", label: "applied" },
  interview: { color: "var(--c)", label: "interview" },
  offer: { color: "var(--a)", label: "offer" },
  rejected: { color: "var(--ink-4)", label: "rejected" },
  archived: { color: "var(--ink-4)", label: "archived" },
  // study pipeline
  backlog: { color: "var(--ink-4)", label: "backlog" },
  learning: { color: "var(--c)", label: "learning" },
  practicing: { color: "var(--g)", label: "practicing" },
  confident: { color: "var(--a)", label: "confident" },
  teaching: { color: "var(--accent)", label: "teaching" },
};

export function statusColor(s) {
  return (STATUS_META[s] || STATUS_META["not-contacted"]).color;
}

/**
 * Roll the whole dataset into the handful of numbers worth seeing at a glance:
 * the tier split, the contact funnel, and the PR-counting share. This is what
 * the insight bar renders — the 155→15 funnel made legible.
 */
export function insight(institutions, track = "phd") {
  const groups = allGroups(institutions);
  const tiers = { 1: 0, 2: 0, 3: 0 };
  let salaried = 0,
    pr = 0;
  for (const i of institutions) {
    tiers[i.tier] = (tiers[i.tier] || 0) + 1;
    if (i.contract === "salary") salaried++;
    if (i.counts_pr === true) pr++;
  }
  const statuses = statusesFor(track);
  const live = statuses.filter((s) => !TERMINAL.has(s));
  const first = live[0];
  const funnel = statuses.map((s) => ({
    status: s,
    n: groups.filter((g) => g.status === s).length,
  }));
  const active = groups.filter(
    (g) => g.status !== first && !TERMINAL.has(g.status)
  ).length;
  // The top two live stages = "advanced" (interview/offer, or confident/teaching).
  const topTwo = new Set(live.slice(-2));
  const advanced = groups.filter((g) => topTwo.has(g.status)).length;
  const teaching = groups.filter((g) => g.status === "teaching").length;
  const rejected = groups.filter((g) => TERMINAL.has(g.status)).length;
  return {
    institutions: institutions.length,
    countries: new Set(institutions.map((i) => i.country)).size,
    groups: groups.length,
    tiers,
    salaried,
    pr,
    funnel,
    active,
    advanced,
    teaching,
    rejected,
  };
}

/**
 * A one-line "rhythm" read for the top of the board: how much wants you right
 * now, what you actually moved in the last week, and what's dated inside seven
 * days. Gives the app a heartbeat without needing a change-history log.
 */
export function weeklyPulse(institutions, from = startOfToday()) {
  const groups = allGroups(institutions);
  let contacted7 = 0;
  for (const g of groups) {
    const a = contactAge(g, from);
    if (a != null && a >= 0 && a <= 7) contacted7++;
  }
  const q = actionQueue(institutions, from);
  const doNow = q.filter((i) => i.heat === "critical" || i.heat === "high").length;
  const deadlines7 = collectDeadlines(institutions).filter((d) => {
    const dd = daysUntil(d.date, from);
    return dd != null && dd >= 0 && dd <= 7;
  }).length;
  return { doNow, contacted7, deadlines7 };
}

/**
 * Split dated deadlines into human time buckets for "Next up". Overdue items
 * (up to 30 days past) surface first so nothing quietly slips away.
 */
export function bucketDeadlines(deadlines, from = startOfToday()) {
  const buckets = {
    overdue: { key: "overdue", title: "Overdue", urgent: true, items: [] },
    week: { key: "week", title: "This week", urgent: true, items: [] },
    month: { key: "month", title: "This month", items: [] },
    quarter: { key: "quarter", title: "Next 90 days", items: [] },
    later: { key: "later", title: "Later", items: [] },
  };
  for (const d of deadlines) {
    const days = daysUntil(d.date, from);
    if (days < 0) {
      if (days >= -30) buckets.overdue.items.push(d);
    } else if (days <= 7) buckets.week.items.push(d);
    else if (days <= 30) buckets.month.items.push(d);
    else if (days <= 90) buckets.quarter.items.push(d);
    else buckets.later.items.push(d);
  }
  return Object.values(buckets).filter((b) => b.items.length);
}
