import { useEffect, useState } from "react";

export default function Dashboard({ counts, data, setPage, reload, api, getServerOrigin }) {
  const bs = data.brandSettings || {};
  const screens = data.screens || [];
  const playback = data.playback || [];
  const billings = data.billings || [];
  const alerts = data.alerts || [];

  const [masterVol, setMasterVol] = useState(bs.masterVolume !== undefined ? Number(bs.masterVolume) : 5);
  const [volSavedMsg, setVolSavedMsg] = useState("");
  const [editingScreen, setEditingScreen] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", areaId: "", groupTag: "", volume: 5 });

  useEffect(() => {
    if (bs.masterVolume !== undefined) {
      setMasterVol(Number(bs.masterVolume));
    }
  }, [bs.masterVolume]);

  const todayStr = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
  const todayPlays = playback.filter(p => String(p.createdAt || "").startsWith(todayStr));

  const adPlayCounts = {};
  todayPlays.forEach(p => {
    const key = p.adName || "Unknown Ad";
    adPlayCounts[key] = (adPlayCounts[key] || 0) + 1;
  });
  const topAdsToday = Object.entries(adPlayCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const paidRevenue = billings.filter(b => b.status === "Paid").reduce((s, b) => s + (Number(b.amount) || 0), 0);
  const pendingRevenue = billings.filter(b => b.status !== "Paid").reduce((s, b) => s + (Number(b.amount) || 0), 0);
  const offlineScreens = screens.filter(s => s.status !== "online");

  async function applyAndSaveMasterVolume(vol) {
    const cleanVol = Math.max(0, Math.min(100, Number(vol)));
    setMasterVol(cleanVol);
    await api("/set-volume", { method: "POST", body: JSON.stringify({ target: "ALL", volume: cleanVol }) });
    setVolSavedMsg(`✅ Master Volume ${cleanVol}% సేవ్ అయింది! 5 సెకండ్లలోపు అన్ని టీవీలలో అప్‌డేట్ అవుతుంది.`);
    setTimeout(() => setVolSavedMsg(""), 4000);
    await reload();
  }

  async function toggleQuickEmergency() {
    const nextState = !bs.emergencyActive;
    let title = bs.emergencyTitle || "BREAKING ALERT";
    if (nextState) {
      const input = prompt("అన్ని టీవీలలో కనిపించాల్సిన ఎమర్జెన్సీ అలర్ట్ టెక్స్ట్ ఇవ్వండి:", title);
      if (input === null) return;
      title = input.trim() || "BREAKING ALERT";
    }
    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify({ emergencyActive: nextState, emergencyTitle: title, emergencyText: title })
    });
    await reload();
  }

  async function forceSyncAllTVs() {
    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify({ reloadToken: Date.now(), forceSyncAt: new Date().toISOString() })
    });
    for (const sc of screens) {
      await api(`/screens/${sc.id}/command`, { method: "POST", body: JSON.stringify({ command: "SYNC_NOW" }) });
    }
    alert(`🔄 మొత్తం ${screens.length} Telugu Focus TV Ads ప్లేయర్లకు తక్షణ సింక్ (< 5s) పంపబడింది!`);
    await reload();
  }

  async function changeScreenPlaylist(screenId, playlistId) {
    const next = screens.map(s => String(s.id) === String(screenId) ? { ...s, playlistId: playlistId || null } : s);
    await api("/screens", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function rebootSingleScreen(sc) {
    await api(`/screens/${sc.id}/command`, { method: "POST", body: JSON.stringify({ command: "RESTART" }) });
    alert(`🔄 "${sc.name}" టీవీ ప్లేయర్ రీబూట్/రీలోడ్ ఆదేశం పంపబడింది.`);
    await reload();
  }

  async function deleteScreen(sc) {
    if (!confirm(`"${sc.name}" టీవీని తొలగించాలా?`)) return;
    await api("/screens", { method: "PUT", body: JSON.stringify(screens.filter(s => s.id !== sc.id)) });
    await reload();
  }

  function openQuickEdit(sc) {
    setEditingScreen(sc);
    setEditForm({
      name: sc.name || "",
      areaId: sc.areaId || "",
      groupTag: sc.groupTag || "",
      volume: sc.volume ?? masterVol ?? 5
    });
  }

  async function saveQuickEdit() {
    if (!editForm.name.trim()) return alert("TV Name ఇవ్వండి.");
    const next = screens.map(s =>
      s.id === editingScreen.id
        ? { ...s, name: editForm.name.trim(), areaId: editForm.areaId, groupTag: editForm.groupTag.trim(), volume: Number(editForm.volume) }
        : s
    );
    await api("/screens", { method: "PUT", body: JSON.stringify(next) });
    setEditingScreen(null);
    await reload();
  }

  async function resolveAlert(id = null) {
    await api("/alerts/clear", { method: "POST", body: JSON.stringify({ id }) });
    await reload();
  }

  return (
    <div>
      {offlineScreens.length > 0 && (
        <div style={{ background: "#fef2f2", border: "2px solid #ef4444", padding: "14px 18px", borderRadius: "10px", marginBottom: "18px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <div style={{ fontWeight: "bold", color: "#b91c1c", fontSize: "15px" }}>
              ⚠️ Offline TV Alert: {offlineScreens.length} టీవీ స్క్రీన్(లు) ప్రస్తుతం ఆఫ్‌లైన్‌లో ఉన్నాయి!
            </div>
            <div style={{ fontSize: "12px", color: "#7f1d1d", marginTop: "4px" }}>
              {offlineScreens.map(s => `${s.name} (Last seen: ${s.lastSeen ? new Date(s.lastSeen).toLocaleTimeString() : "Never"})`).join(" • ")}
            </div>
          </div>
          <button onClick={() => setPage("screens")} style={{ padding: "7px 14px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
            Check TVs →
          </button>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))", gap: "14px", marginBottom: "20px" }}>
        <KpiCard icon="📺" title="Total TV Screens" value={counts.screens} sub={`${counts.online} Online • ${offlineScreens.length} Offline`} color="#2563eb" />
        <KpiCard icon="▶" title="Today's Ad Plays" value={todayPlays.length} sub={`Total All-Time: ${counts.plays.toLocaleString()}`} color="#16a34a" />
        <KpiCard icon="💰" title="Paid Ad Revenue" value={`₹${paidRevenue.toLocaleString()}`} sub={`Pending Due: ₹${pendingRevenue.toLocaleString()}`} color="#0d9488" />
        <KpiCard icon="📍" title="Active Areas" value={counts.areas} sub={`${counts.franchises} Franchises • ${counts.clients} Clients`} color="#7c3aed" />
        <KpiCard icon="🎞" title="Ads & Playlists" value={`${counts.ads} / ${counts.playlists}`} sub={bs.instantLiveActive ? "🔴 INSTANT LIVE ON" : "🟢 Normal Loop"} color="#ea580c" />
      </div>

      {/* Master Player Quick Controls (Default 5% + Save Option) */}
      <div style={{ background: "#fff", padding: "18px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.06)", marginBottom: "20px", border: "1px solid #e2e8f0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
          <h2 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>🎛️ Master Player Quick Controls (Telugu Focus TV Ads)</h2>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button onClick={toggleQuickEmergency} style={{ padding: "8px 14px", background: bs.emergencyActive ? "#16a34a" : "#dc2626", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
              {bs.emergencyActive ? "✅ Stop Emergency Alert" : "🚨 Quick Emergency Alert"}
            </button>
            <button onClick={forceSyncAllTVs} style={{ padding: "8px 14px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
              🔄 Force Sync All TVs (&lt; 5s)
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "15px", alignItems: "center", background: "#f8fafc", padding: "12px", borderRadius: "8px" }}>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: "bold", marginBottom: "6px" }}>
              <span>🔊 All TVs Master Audio Volume (Default 5%):</span>
              <span style={{ color: "#2563eb" }}>{masterVol}%</span>
            </div>
            <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
              <input
                type="range"
                min="0"
                max="100"
                value={masterVol}
                onChange={e => setMasterVol(Number(e.target.value))}
                style={{ flex: 1, minWidth: "120px", cursor: "pointer" }}
              />
              <button onClick={() => applyAndSaveMasterVolume(masterVol)} style={{ padding: "5px 10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "4px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>💾 Save {masterVol}%</button>
              <button onClick={() => applyAndSaveMasterVolume(0)} style={{ padding: "5px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>Mute</button>
              <button onClick={() => applyAndSaveMasterVolume(5)} style={{ padding: "5px 8px", background: "#dcfce7", color: "#15803d", border: "none", borderRadius: "4px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>5% Default</button>
            </div>
            {volSavedMsg && <div style={{ fontSize: "11px", color: "#15803d", fontWeight: "bold", marginTop: "5px" }}>{volSavedMsg}</div>}
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
            <button onClick={() => setPage("ads")} style={{ padding: "8px 12px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}>+ Upload Ad</button>
            <button onClick={() => setPage("playlists")} style={{ padding: "8px 12px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}>▶ Playlists</button>
            <button onClick={() => setPage("live")} style={{ padding: "8px 12px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}>🔴 Live Center</button>
            <button onClick={() => setPage("reports")} style={{ padding: "8px 12px", background: "#10b981", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}>📊 Reports</button>
          </div>
        </div>
      </div>

      {/* Today's Top Played Ads & System Alerts */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "18px", marginBottom: "20px" }}>
        <div style={{ background: "#fff", padding: "18px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: "16px", color: "#0f172a" }}>🏆 Today's Top Played Ads ({todayStr})</h3>
          {topAdsToday.length === 0 ? (
            <div style={{ fontSize: "13px", color: "#94a3b8" }}>ఈ రోజు ఇంకా ప్లేబ్యాక్ లాగ్స్ నమోదు కాలేదు.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {topAdsToday.map(([adName, count], idx) => (
                <div key={adName} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 10px", background: "#f8fafc", borderRadius: "6px", border: "1px solid #e2e8f0", fontSize: "13px" }}>
                  <span><b>#{idx + 1}</b> {adName}</span>
                  <span style={{ background: "#dbeafe", color: "#1d4ed8", padding: "2px 10px", borderRadius: "12px", fontWeight: "bold", fontSize: "12px" }}>{count} plays</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ background: "#fff", padding: "18px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "16px", color: "#0f172a" }}>🔔 System & Player Alerts ({alerts.length})</h3>
            {alerts.length > 0 && (
              <button onClick={() => resolveAlert(null)} style={{ padding: "4px 10px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "6px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>
                Clear All
              </button>
            )}
          </div>
          {alerts.length === 0 ? (
            <div style={{ fontSize: "13px", color: "#16a34a", background: "#f0fdf4", padding: "12px", borderRadius: "8px" }}>
              ✅ అన్ని TV ప్లేయర్లు మరియు స్ట్రీమ్స్ సక్రమంగా పనిచేస్తున్నాయి!
            </div>
          ) : (
            <div style={{ maxHeight: "190px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px" }}>
              {alerts.slice(0, 10).map(al => (
                <div key={al.id} style={{ padding: "10px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "8px", fontSize: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", color: "#991b1b" }}>
                    <span>{al.screenName}: {al.subject}</span>
                    <button onClick={() => resolveAlert(al.id)} style={{ background: "transparent", border: "none", color: "#b91c1c", cursor: "pointer", fontWeight: "bold" }}>✕</button>
                  </div>
                  <div style={{ color: "#7f1d1d", marginTop: "3px" }}>{al.problem}</div>
                  <div style={{ color: "#64748b", fontSize: "11px", marginTop: "3px" }}>{al.time}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live TV Screens Table */}
      <div style={{ background: "#fff", padding: "20px", borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
          <h2 style={{ margin: 0, fontSize: "18px" }}>📺 Live TV Screen Status & Direct Actions</h2>
          <button onClick={() => setPage("screens")} style={{ padding: "7px 14px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "bold" }}>
            + Add / Pair New TV
          </button>
        </div>

        {screens.length === 0 ? (
          <div style={{ color: "#94a3b8" }}>No TV screens connected yet. Go to 'TV Screens' tab to pair a new screen.</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
                  <th style={{ padding: "10px" }}>TV Name & Area</th>
                  <th style={{ padding: "10px" }}>Player Link</th>
                  <th style={{ padding: "10px" }}>Change Playlist (Direct)</th>
                  <th style={{ padding: "10px" }}>Status</th>
                  <th style={{ padding: "10px" }}>Actions (Monitor / Edit / Reboot / Delete)</th>
                </tr>
              </thead>
              <tbody>
                {screens.map((screen, idx) => {
                  const shortUrl = `${getServerOrigin()}/tv/${screen.shortCode || idx + 1}`;
                  const areaName = (data.areas || []).find(a => String(a.id) === String(screen.areaId))?.name || "Unassigned Area";
                  return (
                    <tr key={screen.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ padding: "10px" }}>
                        <div style={{ fontWeight: "bold", color: "#0f172a" }}>{screen.name}</div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>📍 {areaName} • Vol: {screen.volume ?? 5}%</div>
                      </td>
                      <td style={{ padding: "10px", fontSize: "12px", color: "#2563eb" }}>{shortUrl}</td>
                      <td style={{ padding: "10px" }}>
                        <select
                          value={screen.playlistId || ""}
                          onChange={e => changeScreenPlaylist(screen.id, e.target.value)}
                          style={{ padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px", maxWidth: "180px" }}
                        >
                          <option value="">-- No Playlist --</option>
                          {(data.playlists || []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: "10px" }}>
                        <span style={{ padding: "4px 8px", borderRadius: "12px", fontSize: "11px", fontWeight: "bold", background: screen.status === "online" ? "#dcfce7" : "#fee2e2", color: screen.status === "online" ? "#15803d" : "#b91c1c" }}>
                          {screen.status === "online" ? "🟢 online" : "🔴 offline"}
                        </span>
                      </td>
                      <td style={{ padding: "10px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button onClick={() => window.open(shortUrl, "_blank", "noopener,noreferrer")} style={{ padding: "5px 9px", background: "#10b981", color: "#fff", border: "none", borderRadius: "5px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>▶ Watch</button>
                        <button onClick={() => openQuickEdit(screen)} style={{ padding: "5px 9px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "5px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>✏️ Edit</button>
                        <button onClick={() => rebootSingleScreen(screen)} style={{ padding: "5px 9px", background: "#fef3c7", color: "#92400e", border: "none", borderRadius: "5px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>🔄 Reboot</button>
                        <button onClick={() => deleteScreen(screen)} style={{ padding: "5px 9px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "5px", cursor: "pointer", fontSize: "11px" }}>🗑</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingScreen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: "16px" }}>
          <div style={{ background: "#fff", padding: "22px", borderRadius: "12px", width: "100%", maxWidth: "430px" }}>
            <h3 style={{ margin: "0 0 14px" }}>✏️ Edit TV Screen: {editingScreen.name}</h3>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>TV Screen Name</label>
              <input type="text" value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Assigned Area / Location</label>
              <select value={editForm.areaId} onChange={e => setEditForm({ ...editForm, areaId: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                <option value="">-- Select Area --</option>
                {(data.areas || []).map(a => <option key={a.id} value={a.id}>{a.name} ({a.city})</option>)}
              </select>
            </div>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Group Tag</label>
              <input type="text" value={editForm.groupTag} onChange={e => setEditForm({ ...editForm, groupTag: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div style={{ marginBottom: "15px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Audio Volume ({editForm.volume}%)</label>
              <input type="range" min="0" max="100" value={editForm.volume} onChange={e => setEditForm({ ...editForm, volume: Number(e.target.value) })} style={{ width: "100%" }} />
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={saveQuickEdit} style={{ flex: 1, padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>💾 Save Changes</button>
              <button onClick={() => setEditingScreen(null)} style={{ padding: "10px 16px", background: "#e2e8f0", border: "none", borderRadius: "6px", cursor: "pointer" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ icon, title, value, sub, color }) {
  return (
    <div style={{ background: "#fff", padding: "16px", borderRadius: "10px", boxShadow: "0 1px 3px rgba(0,0,0,0.06)", borderLeft: `4px solid ${color}` }}>
      <div style={{ fontSize: "12px", color: "#64748b", fontWeight: "600" }}>{icon} {title}</div>
      <div style={{ fontSize: "24px", fontWeight: "bold", color: "#0f172a", margin: "4px 0" }}>{value}</div>
      <div style={{ fontSize: "11px", color: "#64748b" }}>{sub}</div>
    </div>
  );
}
