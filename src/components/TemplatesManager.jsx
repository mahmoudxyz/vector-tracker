import React, { useState } from "react";
import Modal from "./Modal.jsx";
import Icon from "./Icon.jsx";
import { loadUserTemplates, saveUserTemplates, TEMPLATE_TOKENS } from "../lib/templates.js";

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Manage your own email templates (localStorage). Changes save as you type. */
export default function TemplatesManager({ onClose }) {
  const [list, setList] = useState(() => loadUserTemplates());
  const commit = (next) => { setList(next); saveUserTemplates(next); };
  const add = () => commit([...list, { id: uid(), name: "New template", track: "any", subject: "", body: "" }]);
  const update = (id, patch) => commit(list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const remove = (id) => commit(list.filter((t) => t.id !== id));

  return (
    <Modal wide title="Email templates" onClose={onClose}>
      <div className="tm">
        <p className="tm-help">
          Your own templates, saved on this device (never written to your file). Use tokens that fill from the
          target when you compose: <code>{TEMPLATE_TOKENS.join("  ")}</code>.
        </p>
        {list.length === 0 && <p className="tm-empty">No custom templates yet — the built-in ones still work. Add one to tailor your outreach.</p>}
        {list.map((t) => (
          <div key={t.id} className="tm-item">
            <div className="tm-row">
              <input className="tm-name" value={t.name} onChange={(e) => update(t.id, { name: e.target.value })} placeholder="Template name" />
              <select className="tm-track" value={t.track || "any"} onChange={(e) => update(t.id, { track: e.target.value })}>
                <option value="any">All tracks</option>
                <option value="phd">PhD only</option>
                <option value="job">Jobs only</option>
              </select>
              <button className="mini-btn danger" onClick={() => remove(t.id)} title="Delete template"><Icon name="trash" size={13} /></button>
            </div>
            <input className="tm-subject" value={t.subject} onChange={(e) => update(t.id, { subject: e.target.value })} placeholder="Subject" />
            <textarea className="tm-body" rows={6} value={t.body} onChange={(e) => update(t.id, { body: e.target.value })} placeholder="Body — e.g. Dear {who}, I'm writing about {focus}…" />
          </div>
        ))}
        <button className="btn" onClick={add} style={{ alignSelf: "flex-start" }}><Icon name="plus" size={14} /> New template</button>
      </div>
    </Modal>
  );
}
