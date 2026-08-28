/**
 * Surgical, comment-preserving edits to the data file.
 *
 * The file is the single source of truth and carries a documented schema
 * header plus hand-tuned formatting. A full YAML re-serialize reflows ~350
 * lines (flow-list spacing, trailing-space trimming) and would make every
 * autosave a noisy git diff. So we never stringify the whole document.
 *
 * Instead we parse with `yaml` only to locate node *ranges* (byte offsets
 * into the source) and splice the original text. Every edit touches only
 * the lines it has to; everything else stays byte-for-byte identical.
 *
 * Positions under an organization live under `groups:` (PhD) or `roles:`
 * (jobs) — one storage shape, two names. Every helper resolves whichever
 * key the node actually uses, so the same engine drives both tracks.
 */
import { parseDocument } from "yaml";

/** Render a scalar value as a YAML token, quoting only when needed. */
export function tokenize(value) {
  const v = String(value ?? "").trim();
  if (v === "") return '""';
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v; // ISO date, leave bare
  if (v === "true" || v === "false") return v; // booleans bare
  const needsQuote =
    /[:#{}[\],&*?|<>=!%@`"']/.test(v) || /^[\s-]/.test(v) || /\s$/.test(v);
  return needsQuote ? JSON.stringify(v) : v;
}

/** Column (0-based) at which a node's line begins — i.e. its indentation. */
function indentOf(text, offset) {
  const lineStart = text.lastIndexOf("\n", offset - 1) + 1;
  return offset - lineStart;
}

/** [lineStart, lineEndIncludingNewline] for the line containing offset. */
function lineSpan(text, offset) {
  const start = text.lastIndexOf("\n", offset - 1) + 1;
  let end = text.indexOf("\n", offset);
  if (end === -1) end = text.length;
  else end += 1; // include the newline
  return [start, end];
}

/**
 * Back an offset over any trailing whitespace/newlines. A node's range often
 * includes the newline that ends its last line; splicing at that raw offset
 * would glue an inserted block onto the *next* line. Trimming to the last real
 * character keeps the following content's own newline intact.
 */
function contentEnd(text, off) {
  let i = off;
  while (i > 0 && /[\s]/.test(text[i - 1])) i--;
  return i;
}

/** Byte offset where `key`'s key-node starts within a map, or null. */
function keyStart(mapNode, key) {
  for (const pair of mapNode.items) {
    if (pair.key && String(pair.key.value) === key) return pair.key.range[0];
  }
  return null;
}

/** The offset just past a map's last child (value or key). */
function lastChildEnd(mapNode) {
  let end = mapNode.range[0];
  for (const pair of mapNode.items) {
    const v = pair.value;
    if (v && v.range) end = Math.max(end, v.range[1]);
    else if (pair.key && pair.key.range) end = Math.max(end, pair.key.range[1]);
  }
  return end;
}

/**
 * Set, add, or clear one scalar key on any map node.
 * value === "" | null | undefined removes the key line entirely.
 * `keyIndent` is used only when inserting a key the map doesn't have yet.
 */
function setMapField(text, mapNode, key, value, keyIndent) {
  const existing = mapNode.get(key, true);
  const clearing = value === "" || value === null || value === undefined;

  if (existing) {
    if (clearing) {
      const anchor = keyStart(mapNode, key) ?? existing.range[0];
      const [ls, le] = lineSpan(text, anchor);
      return text.slice(0, ls) + text.slice(le);
    }
    const [s, e] = existing.range;
    return text.slice(0, s) + tokenize(value) + text.slice(e);
  }

  if (clearing) return text; // nothing to add

  const firstKey = mapNode.items[0]?.key;
  const pad = " ".repeat(
    firstKey ? indentOf(text, firstKey.range[0]) : keyIndent ?? 6
  );
  const at = contentEnd(text, lastChildEnd(mapNode));
  return text.slice(0, at) + `\n${pad}${key}: ${tokenize(value)}` + text.slice(at);
}

/** The positions key an institution uses ("roles" | "groups") and its node. */
function positions(doc, iIndex) {
  const inst = doc.getIn(["institutions", iIndex], true);
  if (!inst || !inst.items) return { inst: null, key: "groups", node: null };
  const key = inst.get("topics", true) ? "topics" : inst.get("roles", true) ? "roles" : "groups";
  return { inst, key, node: inst.get(key, true) };
}

/**
 * Set, add, or clear one key on a position (group/role) map.
 * Returns the original text unchanged if the target cannot be found.
 */
export function setGroupField(text, iIndex, gIndex, key, value) {
  const doc = parseDocument(text);
  const { node } = positions(doc, iIndex);
  const group = node?.get ? node.getIn([gIndex], true) : null;
  if (!group || !group.items) return text;
  return setMapField(text, group, key, value, 8);
}

/** Render one event as an indented YAML sequence item. */
function eventLines(e, indent) {
  const pad = " ".repeat(indent);
  const sub = " ".repeat(indent + 2);
  let out = `${pad}- on: ${tokenize(e.on)}`;
  out += `\n${sub}kind: ${tokenize(e.kind)}`;
  if (e.note) out += `\n${sub}note: ${tokenize(e.note)}`;
  return out;
}

/**
 * Append a dated event to a position's `events:` log, creating the list if the
 * position doesn't have one yet. Indentation is read from the position's own
 * fields so it works whatever nesting the file uses.
 */
export function appendGroupEvent(text, iIndex, gIndex, event) {
  const doc = parseDocument(text);
  const { node } = positions(doc, iIndex);
  const group = node?.get ? node.getIn([gIndex], true) : null;
  if (!group || !group.items) return text;

  const firstKey = group.items[0]?.key;
  const keyIndent = firstKey ? indentOf(text, firstKey.range[0]) : 8;
  const line = eventLines(event, keyIndent + 2);

  const evNode = group.get("events", true);
  if (evNode && evNode.items && evNode.items.length) {
    const end = contentEnd(text, evNode.items[evNode.items.length - 1].range[1]);
    return text.slice(0, end) + "\n" + line + text.slice(end);
  }
  const at = contentEnd(text, lastChildEnd(group));
  return text.slice(0, at) + `\n${" ".repeat(keyIndent)}events:\n` + line + text.slice(at);
}

/** Set, add, or clear one top-level key on an institution map. */
export function setInstitutionField(text, iIndex, key, value) {
  const doc = parseDocument(text);
  const inst = doc.getIn(["institutions", iIndex], true);
  if (!inst || !inst.items) return text;
  return setMapField(text, inst, key, value, 4);
}

/**
 * Set a key inside an institution's `programme:` map, creating the map if it
 * doesn't exist yet. Used for editing the deadline / confirmed / type inline.
 */
export function setProgrammeField(text, iIndex, key, value) {
  const doc = parseDocument(text);
  const inst = doc.getIn(["institutions", iIndex], true);
  if (!inst || !inst.items) return text;
  const prog = inst.get("programme", true);
  if (prog && prog.items) return setMapField(text, prog, key, value, 6);
  if (value === "" || value == null) return text;
  const at = contentEnd(text, lastChildEnd(inst));
  const block = `\n    programme:\n      ${key}: ${tokenize(value)}`;
  return text.slice(0, at) + block + text.slice(at);
}

/**
 * Append a new position block under an institution, under whichever key it
 * already uses; if it has none yet, create `preferKey` (roles for jobs).
 */
export function insertGroup(text, iIndex, groupBlock, preferKey = "groups") {
  const doc = parseDocument(text);
  const { inst, key, node } = positions(doc, iIndex);
  if (!inst) return text;
  const block = groupBlock.replace(/\s+$/, "");

  if (node && node.items && node.items.length) {
    const end = contentEnd(text, node.items[node.items.length - 1].range[1]);
    return text.slice(0, end) + "\n" + block + text.slice(end);
  }
  const at = contentEnd(text, lastChildEnd(inst));
  const useKey = node ? key : preferKey;
  return text.slice(0, at) + `\n    ${useKey}:\n` + block + text.slice(at);
}

/** Whole-line span [start,end) covering the lines from `a` to `b` offsets.
 *  `b` is trimmed back off any trailing newline the node range swallowed, so
 *  we don't delete a line beyond the node (e.g. the next institution). */
function blockSpan(text, a, b) {
  const start = text.lastIndexOf("\n", a - 1) + 1;
  let end = text.indexOf("\n", contentEnd(text, b));
  end = end === -1 ? text.length : end + 1;
  return [start, end];
}

/** Remove one position (group/role); drops the whole key if it was the last. */
export function removeGroup(text, iIndex, gIndex) {
  const doc = parseDocument(text);
  const { inst, key, node } = positions(doc, iIndex);
  if (!inst || !node || !node.items || !node.items[gIndex]) return text;

  if (node.items.length === 1) {
    // Last one — remove the `groups:`/`roles:` key line and its single child.
    const keyOff = keyStart(inst, key) ?? node.items[0].range[0];
    const [s] = blockSpan(text, keyOff, keyOff);
    const [, e] = blockSpan(text, node.items[0].range[0], node.items[0].range[1]);
    return text.slice(0, s) + text.slice(e);
  }
  const item = node.items[gIndex];
  const [s, e] = blockSpan(text, item.range[0], item.range[1]);
  return text.slice(0, s) + text.slice(e);
}

/** Remove an entire institution block, plus one trailing blank line if present. */
export function removeInstitution(text, iIndex) {
  const doc = parseDocument(text);
  const seq = doc.get("institutions", true);
  const item = seq?.items?.[iIndex];
  if (!item) return text;
  let [s, e] = blockSpan(text, item.range[0], item.range[1]);
  if (text[e] === "\n") e += 1; // swallow the separating blank line
  return text.slice(0, s) + text.slice(e);
}

/** Append a new institution block at the end of the institutions list. */
export function insertInstitution(text, instBlock) {
  const doc = parseDocument(text);
  const seq = doc.get("institutions", true);
  const block = instBlock.replace(/\s+$/, "");

  // Fresh project: no `institutions:` key yet — create it, keeping any header.
  if (!doc.has("institutions")) {
    const base = text.replace(/\s*$/, "");
    const sep = base ? "\n\n" : "";
    return `${base}${sep}institutions:\n${block}\n`;
  }
  if (!seq || !seq.items || !seq.items.length) {
    // Key exists but empty.
    const key = doc.get("institutions", true);
    const at = key && key.range ? key.range[1] : text.length;
    return text.slice(0, at) + "\n" + block + text.slice(at);
  }
  const last = seq.items[seq.items.length - 1];
  const end = contentEnd(text, last.range[1]);
  return text.slice(0, end) + "\n\n" + block + text.slice(end);
}
