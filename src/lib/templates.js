/**
 * User-editable email templates, stored per-viewer in localStorage (not in the
 * tracked YAML, so they never leak into git or a shared file). Templates may use
 * {tokens} that fill from the org at compose time — this is what lets a
 * classmate use Vector without editing the source's hardcoded defaults.
 */
const KEY = "vector.templates.v1";
export const TEMPLATE_TOKENS = ["{name}", "{who}", "{focus}", "{role}", "{topic}", "{city}", "{country}"];

export function loadUserTemplates() {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : null;
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveUserTemplates(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
}

export function fillTemplate(str, org) {
  const g = (org.groups && org.groups[0]) || {};
  const who = g.pi
    ? `Professor ${g.pi.split(" ").slice(-1)[0]}`
    : org.track === "job" ? "Hiring team" : "Professor";
  const map = {
    name: org.name || "",
    org: org.name || "",
    who,
    focus: g.focus || "your work",
    role: g.title || "the role",
    topic: g.topic || "the topic",
    city: org.city || "",
    country: org.country || "",
  };
  return String(str).replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
}

/** Built-in defaults first, then the viewer's own templates (filled). */
export function mergedTemplates(org, defaults) {
  const user = loadUserTemplates()
    .filter((t) => !t.track || t.track === "any" || t.track === org.track)
    .map((t) => ({
      id: "u-" + t.id,
      name: t.name || "Custom",
      subject: fillTemplate(t.subject || "", org),
      body: fillTemplate(t.body || "", org),
      user: true,
    }));
  return [...defaults, ...user];
}
