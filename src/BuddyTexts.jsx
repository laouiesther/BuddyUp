import { useState } from "react";

export default function BuddyTexts({ volunteers, pairings, children }) {
  const [template, setTemplate] = useState(
    "Hi {volunteer}! This Sunday you're paired with {buddies}. Please arrive by 9:45AM at the MB JCC. Questions? Call Kathy at (786) 683-0987. Thank you!!"
  );
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  const first = (n) => (n || "").trim().split(/\s+/)[0];
  const font = { fontFamily: "'Nunito',sans-serif" };

  const rows = volunteers
    .map((v) => {
      const kids = pairings
        .filter((p) => p.volunteerId === v.id)
        .map((p) => children.find((c) => c.id === p.childId))
        .filter(Boolean)
        .map((c) => first(c.name));
      return { v: v, kids: kids };
    })
    .filter((r) => r.kids.length > 0);

  const ready = rows.filter((r) => r.v.phone && (r.v.active || !r.v.importedFromVL));
  const missing = rows.filter((r) => !r.v.phone);

  const build = (r) =>
    template.replace("{volunteer}", first(r.v.name)).replace("{buddies}", r.kids.join(", "));

  const send = async () => {
    if (ready.length === 0) return;
    if (!window.confirm("Send " + ready.length + " texts now?")) return;
    const token = window.prompt("Enter the staff text code:");
    if (!token) return;
    setSending(true);
    setStatus("Sending...");
    try {
      const res = await fetch("/.netlify/functions/send-buddy-texts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token,
          messages: ready.map((r) => ({ name: r.v.name, phone: r.v.phone, body: build(r) })),
        }),
      });
      const data = await res.json();
      if (data.error) {
        setStatus("Not sent: " + data.error);
      } else {
        const okCount = data.results.filter((x) => x.ok).length;
        const failed = data.results.filter((x) => !x.ok).map((x) => x.name + " (" + x.error + ")");
        setStatus("Sent " + okCount + " of " + data.results.length + "." + (failed.length ? " Failed: " + failed.join(", ") : ""));
      }
    } catch (e) {
      setStatus("Something went wrong: " + e.message);
    }
    setSending(false);
  };

  return (
    <div>
      <div style={{ fontFamily: "'Fredoka One',cursive", fontSize: 16, color: "#1e3a8a", marginBottom: 3 }}>💬 Text Volunteers Their Buddies</div>
      <div style={{ ...font, fontSize: 11, color: "#6b7280", marginBottom: 10 }}>
        Uses first names only. Never put medical or behavior details in a text.
      </div>

      <div style={{ ...font, fontWeight: 800, fontSize: 11, color: "#1d4ed8", marginBottom: 4 }}>MESSAGE (keep {"{volunteer}"} and {"{buddies}"})</div>
      <textarea value={template} onChange={(e) => setTemplate(e.target.value)} rows={4}
        style={{ ...font, width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 9, border: "2px solid #e5e7eb", fontSize: 13, marginBottom: 12 }} />

      <div style={{ ...font, fontWeight: 800, fontSize: 12, color: "#065f46", marginBottom: 6 }}>READY TO TEXT ({ready.length})</div>
      {ready.length === 0 && <div style={{ ...font, fontSize: 12, color: "#6b7280", marginBottom: 8 }}>No paired volunteers have phone numbers yet.</div>}
      {ready.slice(0, 5).map((r) => (
        <div key={r.v.id} style={{ ...font, fontSize: 12, background: "#f0fdf4", borderRadius: 8, padding: "6px 10px", marginBottom: 4 }}>
          <strong>{r.v.name}</strong>: {build(r)}
        </div>
      ))}
      {ready.length > 5 && <div style={{ ...font, fontSize: 11, color: "#6b7280", marginBottom: 8 }}>...and {ready.length - 5} more</div>}

      {missing.length > 0 && (
        <div style={{ ...font, fontSize: 12, background: "#fffbeb", border: "2px solid #fcd34d", borderRadius: 9, padding: 10, margin: "10px 0", color: "#92400e" }}>
          No phone number on file for: {missing.map((r) => r.v.name).join(", ")}
        </div>
      )}

      <button onClick={send} disabled={sending || ready.length === 0}
        style={{ ...font, width: "100%", marginTop: 8, background: ready.length ? "linear-gradient(135deg,#2563eb,#60a5fa)" : "#e5e7eb", color: ready.length ? "white" : "#9ca3af", border: "none", borderRadius: 9, padding: "11px 0", fontWeight: 800, cursor: ready.length ? "pointer" : "not-allowed" }}>
        {sending ? "Sending..." : "Send " + ready.length + " buddy texts"}
      </button>
      {status && <div style={{ ...font, fontSize: 12, marginTop: 10, color: "#1e3a8a" }}>{status}</div>}
    </div>
  );
}
