import { collectDeadlines } from "./data.js";

function icsDate(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

/** Build an .ics of every dated deadline and hand it to the browser to save. */
export function downloadICS(institutions) {
  const dated = collectDeadlines(institutions).filter((d) => d.date);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Vector//Application Tracker//EN", "CALSCALE:GREGORIAN"];
  for (const d of dated) {
    const start = new Date(d.date);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${d.key}@vector`,
      `DTSTAMP:${icsDate(new Date())}T000000Z`,
      `DTSTART;VALUE=DATE:${icsDate(start)}`,
      `DTEND;VALUE=DATE:${icsDate(end)}`,
      `SUMMARY:${d.institution.name} — ${d.label}${d.confirmed ? "" : " (unconfirmed)"}`,
      d.url ? `URL:${d.url}` : "",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.filter(Boolean).join("\r\n")], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "vector-deadlines.ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
