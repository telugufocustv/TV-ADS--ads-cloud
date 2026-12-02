import { useState } from "react";

export default function Schedules({ data, reload, api, Modal, Field }) {
  const schedules = data.schedules || [];
  const screens = data.screens || [];
  const playlists = data.playlists || [];

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const allDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const [form, setForm] = useState({
    name: "",
    screenId: "ALL",
    playlistId: "",
    start: "06:00",
    end: "23:00",
    days: allDays,
    priority: "normal",
    active: true
  });

  function formatMinutes(val) {
    if (typeof val === "string" && val.includes(":")) return val;
    const num = Number(val) || 0;
    const h = Math.floor(num / 60);
    const m = num % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function toMinutes(time) {
    if (typeof time === "number") return time;
    const [h, m] = String(time || "00:00").split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function getNowISTMinutes() {
    const ist = new Date(Date.now() + 330 * 60 * 1000);
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return {
      day: dayNames[ist.getUTCDay()],
      mins: ist.getUTCHours() * 60 + ist.getUTCMinutes(),
      label: `${String(ist.getUTCHours()).padStart(2, "0")}:${String(ist.getUTCMinutes()).padStart(2, "0")} IST`
    };
  }

  const nowInfo = getNowISTMinutes();

  function isScheduleRunningNow(sc) {
    if (sc.active === false) return false;
    const s = toMinutes(sc.start);
    const e = toMinutes(sc.end);
    const days = Array.isArray(sc.days) && sc.days.length ? sc.days : allDays;
    const dayOk = days.includes(nowInfo.day);
    const timeOk = s === e ? true : s < e ? (nowInfo.mins >= s && nowInfo.mins < e) : (nowInfo.mins >= s || nowInfo.mins < e);
    return dayOk && timeOk;
  }

  function hasTimeOverlap(targetSc) {
    if (targetSc.active === false) return false;
    const s1 = toMinutes(targetSc.start);
    const e1 = toMinutes(targetSc.end);
    const d1 = Array.isArray(targetSc.days) && targetSc.days.length ? targetSc.days : allDays;

    return schedules.some(other => {
      if (other.id === targetSc.id || other.active === false) return false;
      const sameTarget = other.screenId === "ALL" || targetSc.screenId === "ALL" || String(other.screenId) === String(targetSc.screenId);
      if (!sameTarget) return false;
      const d2 = Array.isArray(other.days) && other.days.length ? other.days : allDays;
      const shareDay = d1.some(d => d2.includes(d));
      if (!shareDay) return false;
      const s2 = toMinutes(other.start);
      const e2 = toMinutes(other.end);
      return Math.max(s1, s2) < Math.min(e1, e2);
    });
  }

  function openNew() {
    setEditId(null);
    setForm({
      name: "",
      screenId: screens[0]?.id || "ALL",
      playlistId: playlists[0]?.id || "",
      start: "06:00",
      end: "23:00",
      days: [...allDays],
      priority: "normal",
      active: true
    });
    setOpen(true);
  }

  function openEdit(sc) {
    setEditId(sc.id);
    setForm({
      name: sc.name,
      screenId: sc.screenId || "ALL",
      playlistId: sc.playlistId || "",
      start: formatMinutes(sc.start),
      end: formatMinutes(sc.end),
      days: Array.isArray(sc.days) && sc.days.length ? sc.days : [...allDays],
      priority: sc.priority || "normal",
      active: sc.active !== false
    });
    setOpen(true);
  }

  async function duplicateSchedule(sc) {
    const cloned = {
      ...sc,
      id: `sc_${Date.now()}`,
      name: `${sc.name} (Copy)`
    };
    await api("/schedules", { method: "PUT", body: JSON.stringify([...schedules, cloned]) });
    await reload();
  }

  async function quickSwitchSchedulePlaylist(scId, newPlaylistId) {
    if (!newPlaylistId) return;
    const next = schedules.map(sc => sc.id === scId ? { ...sc, playlistId: newPlaylistId } : sc);
    await api("/schedules", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function saveSchedule() {
    if (!form.name.trim() || !form.screenId || !form.playlistId) {
      return alert("దయచేసి Schedule Name, TV మరియు Playlist ఎంచుకోండి.");
    }
    const startMins = toMinutes(form.start);
    const endMins = toMinutes(form.end);

    const draftObj = {
      id: editId || `sc_${Date.now()}`,
      name: form.name.trim(),
      screenId: form.screenId,
      playlistId: form.playlistId,
      start: startMins,
      end: endMins,
      days: form.days,
      priority: form.priority || "normal",
      active: form.active
    };

    if (hasTimeOverlap(draftObj)) {
      const proceed = confirm("⚠️ గమనిక: ఇదే సమయంలో ఇదే TV కి మరో షెడ్యూల్ ఉంది (Time Overlap). High Priority ఉన్న షెడ్యూల్ ముందుగా ప్లే అవుతుంది. సేవ్ చేయాలా?");
      if (!proceed) return;
    }

    const next = editId
      ? schedules.map(sc => (sc.id === editId ? draftObj : sc))
      : [...schedules, draftObj];

    await api("/schedules", { method: "PUT", body: JSON.stringify(next) });
    setOpen(false);
    await reload();
    alert("✅ టైమ్ షెడ్యూల్ సేవ్ అయింది! Telugu Focus TV Ads ప్లేయర్‌లో వెంటనే అప్‌డేట్ అవుతుంది.");
  }

  async function toggleScheduleActive(sc) {
    const next = schedules.map(item => (item.id === sc.id ? { ...item, active: item.active === false ? true : false } : item));
    await api("/schedules", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function removeSchedule(id) {
    if (!confirm("ఈ Schedule ను తొలగించాలా?")) return;
    await api("/schedules", { method: "PUT", body: JSON.stringify(schedules.filter(s => s.id !== id)) });
    await reload();
  }

  const dayPresets = [
    { label: "🌅 Morning (06:00–11:00)", name: "Morning Slot", start: "06:00", end: "11:00" },
    { label: "☀️ Afternoon (11:00–16:00)", name: "Afternoon Slot", start: "11:00", end: "16:00" },
    { label: "🌆 Evening Prime (16:00–21:00)", name: "Evening Prime Slot", start: "16:00", end: "21:00" },
    { label: "🌙 Night (21:00–23:59)", name: "Night Slot", start: "21:00", end: "23:59" },
  ];

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h2 style={{ margin: 0 }}>🕒 Automated Time Schedules ({schedules.length})</h2>
          <small style={{ color: "#16a34a", fontWeight: "600" }}>
            Current Indian Standard Time: {nowInfo.day} • {nowInfo.label} (ఆటోమెటిక్‌గా Telugu Focus TV Ads లో రన్ అవుతుంది)
          </small>
        </div>
        <button onClick={openNew} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "600" }}>
          + Add Time Schedule
        </button>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
              <th style={{ padding: "10px" }}>Schedule Name & Priority</th>
              <th style={{ padding: "10px" }}>Target TV</th>
              <th style={{ padding: "10px" }}>Assigned Playlist (Quick Switch)</th>
              <th style={{ padding: "10px" }}>Active Hours (IST)</th>
              <th style={{ padding: "10px" }}>Live Status</th>
              <th style={{ padding: "10px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map(sc => {
              const running = isScheduleRunningNow(sc);
              const overlap = hasTimeOverlap(sc);
              const tvLabel =
                sc.screenId === "ALL"
                  ? "📡 All TVs"
                  : screens.find(s => String(s.id) === String(sc.screenId) || String(s.shortCode) === String(sc.screenId))?.name || "TV";

              return (
                <tr key={sc.id} style={{ borderBottom: "1px solid #f1f5f9", background: running ? "#f0fdf4" : "transparent" }}>
                  <td style={{ padding: "10px" }}>
                    <div style={{ fontWeight: "600", color: "#0f172a" }}>{sc.name}</div>
                    <div style={{ display: "flex", gap: "5px", marginTop: "3px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "10px", padding: "1px 6px", borderRadius: "6px", fontWeight: "bold", background: sc.priority === "high" ? "#fee2e2" : "#f1f5f9", color: sc.priority === "high" ? "#b91c1c" : "#475569" }}>
                        {sc.priority === "high" ? "🔥 High Priority" : "Normal Priority"}
                      </span>
                      {overlap && (
                        <span style={{ fontSize: "10px", padding: "1px 6px", borderRadius: "6px", fontWeight: "bold", background: "#fef3c7", color: "#92400e" }}>
                          ⚠️ Time Overlap
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: "10px" }}>{tvLabel}</td>
                  <td style={{ padding: "10px" }}>
                    <select
                      value={sc.playlistId || ""}
                      onChange={e => quickSwitchSchedulePlaylist(sc.id, e.target.value)}
                      style={{ padding: "5px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px", maxWidth: "185px" }}
                    >
                      {playlists.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </td>
                  <td style={{ padding: "10px", fontWeight: "600" }}>
                    {formatMinutes(sc.start)} — {formatMinutes(sc.end)}
                    <div style={{ fontSize: "11px", color: "#64748b", fontWeight: "normal" }}>
                      {(sc.days || allDays).length === 7 ? "Every Day" : (sc.days || []).join(", ")}
                    </div>
                  </td>
                  <td style={{ padding: "10px" }}>
                    <span style={{ padding: "3px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: "bold", background: running ? "#dcfce7" : sc.active === false ? "#fee2e2" : "#fef3c7", color: running ? "#15803d" : sc.active === false ? "#b91c1c" : "#b45309" }}>
                      {running ? "🟢 PLAYING NOW" : sc.active === false ? "⏸ PAUSED" : "⏳ WAITING TIME"}
                    </span>
                  </td>
                  <td style={{ padding: "10px", display: "flex", gap: "5px", flexWrap: "wrap" }}>
                    <button onClick={() => openEdit(sc)} style={{ padding: "4px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                      ✏️ Edit
                    </button>
                    <button onClick={() => duplicateSchedule(sc)} style={{ padding: "4px 8px", background: "#f1f5f9", color: "#334155", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                      📋 Copy
                    </button>
                    <button onClick={() => toggleScheduleActive(sc)} style={{ padding: "4px 8px", background: "#fef3c7", color: "#92400e", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                      {sc.active === false ? "▶ On" : "⏸ Off"}
                    </button>
                    <button onClick={() => removeSchedule(sc.id)} style={{ padding: "4px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                      🗑
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal title={editId ? "Edit Broadcast Schedule" : "Add Broadcast Schedule"} close={() => setOpen(false)}>
          {/* Quick Day-Part Slot Fillers */}
          <div style={{ marginBottom: "12px", background: "#f8fafc", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: "11px", fontWeight: "bold", color: "#475569", marginBottom: "6px" }}>⚡ Quick Day-Part Time Presets:</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
              {dayPresets.map(pr => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => setForm(curr => ({ ...curr, name: curr.name || pr.name, start: pr.start, end: pr.end }))}
                  style={{ padding: "5px 8px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: "5px", fontSize: "11px", cursor: "pointer", textAlign: "left", fontWeight: "600" }}
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          <Field label="Schedule Name" value={form.name} set={v => setForm({ ...form, name: v })} />

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Select TV / All TVs</label>
              <select value={form.screenId} onChange={e => setForm({ ...form, screenId: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                <option value="ALL">📡 All Connected TVs ({screens.length})</option>
                {screens.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Schedule Priority</label>
              <select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                <option value="normal">Normal Priority</option>
                <option value="high">🔥 High Priority (Overrides Overlap)</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: "12px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Select Playlist</label>
            <select value={form.playlistId} onChange={e => setForm({ ...form, playlistId: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="">Select Playlist</option>
              {playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          <div style={{ display: "flex", gap: "10px", marginBottom: "12px" }}>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: "12px", fontWeight: "600" }}>Start Time (IST)</label>
              <input type="time" value={form.start} onChange={e => setForm({ ...form, start: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ fontSize: "12px", fontWeight: "600" }}>End Time (IST)</label>
              <input type="time" value={form.end} onChange={e => setForm({ ...form, end: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
          </div>

          <div style={{ marginBottom: "15px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "6px" }}>Active Days:</label>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {allDays.map(d => {
                const checked = form.days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setForm(curr => ({ ...curr, days: checked ? curr.days.filter(x => x !== d) : [...curr.days, d] }))}
                    style={{ padding: "4px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", cursor: "pointer", fontSize: "12px", fontWeight: "bold", background: checked ? "#2563eb" : "#f1f5f9", color: checked ? "#fff" : "#334155" }}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          <button className="btn" onClick={saveSchedule} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            💾 Save Schedule
          </button>
        </Modal>
      )}
    </div>
  );
}
