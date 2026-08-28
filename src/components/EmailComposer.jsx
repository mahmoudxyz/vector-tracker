import React, { useMemo, useState } from "react";
import Modal from "./Modal.jsx";
import Icon from "./Icon.jsx";
import TemplatesManager from "./TemplatesManager.jsx";
import { emailTemplates, TRACK_META, flag } from "../lib/data.js";
import { mergedTemplates } from "../lib/templates.js";

/**
 * Compose an outreach email from a template, edit it in place, then act on it:
 * copy to the clipboard, open it in your mail client, or log it as sent — which
 * stamps last-contact, advances the stage, and sets a follow-up date so the
 * priority queue picks the thread back up on its own.
 */
export default function EmailComposer({ org, onClose, onLogSent, writable }) {
  const [rev, setRev] = useState(0);
  const [managing, setManaging] = useState(false);
  const templates = useMemo(() => mergedTemplates(org, emailTemplates(org)), [org, rev]);
  const [ti, setTi] = useState(0);
  const tpl = templates[Math.min(ti, templates.length - 1)] || { subject: "", body: "" };

  const [subject, setSubject] = useState(tpl.subject);
  const [body, setBody] = useState(tpl.body);
  const [copied, setCopied] = useState(false);

  const t = TRACK_META[org.track];
  const lead = org.groups?.[0];
  const to = lead?.pi ? lead.pi : org.name;

  const pickTemplate = (i) => {
    setTi(i);
    setSubject(templates[i].subject);
    setBody(templates[i].body);
    setCopied(false);
  };

  const fullText = `Subject: ${subject}\n\n${body}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };
  const recipient = lead?.email || "";
  const openMail = () => {
    const href = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(href, "_blank");
  };
  const logSent = () => { onLogSent?.(org); onClose(); };

  return (
    <Modal wide title="Compose" onClose={onClose}>
      <div className="compose">
        <div className="compose-to">
          <span className="compose-flag">{flag(org.country)}</span>
          <div>
            <p className="compose-to-name">{to}</p>
            <p className="compose-to-sub">{org.name}{lead?.email ? ` · ${lead.email}` : lead?.focus ? ` · ${lead.focus}` : ""}</p>
          </div>
          <span className="compose-track">{t.label}</span>
        </div>

        <div className="compose-tabrow">
          {templates.length > 1 && (
            <div className="compose-tabs">
              {templates.map((x, i) => (
                <button key={x.id} className={`compose-tab${i === ti ? " on" : ""}`} onClick={() => pickTemplate(i)}>
                  {x.name}
                </button>
              ))}
            </div>
          )}
          <button className="compose-manage" onClick={() => setManaging(true)} title="Create and edit your own templates">
            <Icon name="sparkle" size={13} /> Manage templates
          </button>
        </div>

        {managing && <TemplatesManager onClose={() => { setManaging(false); setRev((r) => r + 1); }} />}

        <label className="compose-field">
          <span className="compose-k">Subject</span>
          <input className="compose-subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>

        <label className="compose-field">
          <span className="compose-k">Message</span>
          <textarea className="compose-body" value={body} onChange={(e) => setBody(e.target.value)} rows={14} spellCheck />
        </label>

        <div className="compose-actions">
          <button className="btn" onClick={copy}>
            <Icon name={copied ? "check" : "copy"} size={14} /> {copied ? "Copied" : "Copy"}
          </button>
          <button className="btn" onClick={openMail}>
            <Icon name="mail" size={14} /> Open in mail
          </button>
          <span className="compose-spacer" />
          <button className="btn primary" onClick={logSent} disabled={!writable} title={writable ? "Stamp today, advance the stage, set a follow-up" : "Open a writable file to log"}>
            <Icon name="check" size={14} /> Mark as sent
          </button>
        </div>
        {!writable && <p className="compose-note">This file is read-only — “Mark as sent” is disabled.</p>}
      </div>
    </Modal>
  );
}
