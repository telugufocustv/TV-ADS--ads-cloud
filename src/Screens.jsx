import { useEffect, useState } from "react";

export default function Screens({ data, reload, api, getServerOrigin, Modal, Field }) {
  const screens = data.screens || [];
  const areas = data.areas || [];
  const playlists = data.playlists || [];

  const [pending, setPending] = useState([]);
  const [filterMode, setFilterMode] = useState("ALL");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({
    name: "",
    areaId: "",
    shortCode: "",
    orientation: "landscape",
    fitMode: "contain",
    groupTag: "",
    screenType: "Smart TV / Fire TV",
    volume: 85
  });

  async function loadPending() {
    try {
      setPending(await api("/pair/pending"));
    } catch {
      setPending([]);
    }
  }

  useEffect(() => {
    loadPending();
  }, []);

  async function pairDevice(device) {
    const name = prompt("TV Screen Name", device.deviceName || "TV Screen");
    if (!name) return;
    const areaId = areas[0]?.id || "";
    await api("/pair/approve", {
      method: "POST",
      body: JSON.stringify({ pairCode: device.pairCode, name, areaId }),
    });
    await loadPending();
    await reload();
  }

  function openNew() {
    setEditId(null);
    setForm({
      name: "",
      areaId: "",
      shortCode: String(screens.length + 1),
      orientation: "landscape",
      fitMode: "contain",
      groupTag: "",
      screenType: "Smart TV / Fire TV",
      volume: 85
    });
    setOpen(true);
  }

  function openEdit(sc) {
    setEditId(sc.id);
    setForm({
      name: sc.name,
      areaId: sc.areaId || "",
      shortCode: sc.shortCode || "",
      orientation: sc.orientation || "landscape",
      fitMode: sc.fitMode || "contain",
      groupTag: sc.groupTag || "",
      screenType: sc.screenType || "Smart TV / Fire TV",
      volume: sc.volume !== undefined ? Number(sc.volume) : 85
    });
    setOpen(true);
  }

  async function saveScreen() {
    if (!form.name.trim()) return alert("TV Name ఇవ్వండి.");
    const next = editId
      ? screens.map(s =>
          s.id === editId
            ? { ...s, ...form, name: form.name.trim(), shortCode: form.shortCode.trim() || s.shortCode }
            : s
        )
      : [
          ...screens,
          {
            id: `tv_${Date.now()}`,
            shortCode: form.shortCode.trim() || String(screens.length + 1),
            name: form.name.trim(),
            areaId: form.areaId,
            orientation: form.orientation,
            fitMode: form.fitMode,
            groupTag: form.groupTag.trim(),
            screenType: form.screenType || "Smart TV / Fire TV",
            volume: Number(form.volume ?? 85),
            status: "offline",
            lastSeen: null,
            playlistId: null,
            createdAt: new Date().toISOString(),
          },
        ];
    await api("/screens", { method: "PUT", body: JSON.stringify(next) });
    setOpen(false);
    await reload();
  }

  async function assignPlaylist(screenId, playlistId) {
    const next = screens.map(s => (s.id === screenId ? { ...s, playlistId: playlistId || null } : s));
    await api("/screens", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function changeOrientationQuick(screenId, orientation) {
    const next = screens.map(s => (s.id === screenId ? { ...s, orientation } : s));
    await api("/screens", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function sendScreenCmd(sc, command) {
    await api(`/screens/${sc.id}/command`, { method: "POST", body: JSON.stringify({ command }) });
    alert(`✅ "${sc.name}" Telugu Focus TV Ads ప్లేయర్‌కు ${command} కమాండ్ పంపబడింది!`);
    await reload();
  }

  async function removeScreen(id) {
    if (!confirm("ఈ TV Screen ను తీసివేయాలా?")) return;
    await api("/screens", { method: "PUT", body: JSON.stringify(screens.filter(s => s.id !== id)) });
    await reload();
  }

  const filteredScreens = screens.filter(sc => {
    if (filterMode === "ONLINE" && sc.status !== "online") return false;
    if (filterMode === "OFFLINE" && sc.status === "online") return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        String(sc.name || "").toLowerCase().includes(q) ||
        String(sc.shortCode || "").toLowerCase().includes(q) ||
        String(sc.groupTag || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      {/* Pairing Box */}
      <div style={{ marginBottom: "20px", padding: "15px", background: "#f8fafc", borderRadius: "8px", border: "1px dashed #cbd5e1" }}>
        <h3 style={{ margin: "0 0 8px" }}>🔗 Remote Android TV / Telugu Focus TV Ads Pairing</h3>
        <p style={{ margin: "0 0 10px", fontSize: "13px", color: "#64748b" }}>
          టీవీ బ్రౌజర్‌లో <b>{getServerOrigin()}/player</b> ఓపెన్ చేస్తే వచ్చే 6-digit Code ను ఇక్కడ చూడవచ్చు, లేదా క్రింద ఉన్న <b>Short Player Link</b> ను నేరుగా టీవీలో ఓపెన్ చేయవచ్చు.
        </p>
        {pending.length === 0 ? (
          <div style={{ fontSize: "13px", color: "#94a3b8" }}>No pending TV devices waiting to pair right now.</div>
        ) : (
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            {pending.map(dev => (
              <div key={dev.id} style={{ background: "#fff", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", display: "flex", alignItems: "center", gap: "10px" }}>
                <span>{dev.deviceName}</span>
                <b style={{ color: "#2563eb", fontSize: "16px" }}>{dev.pairCode}</b>
                <button onClick={() => pairDevice(dev)} style={{ padding: "4px 10px", background: "#10b981", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}>Pair TV</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Header & Filter Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px", flexWrap: "wrap", gap: "10px" }}>
        <h2 style={{ margin: 0 }}>📺 Connected TV Screens ({filteredScreens.length} / {screens.length})</h2>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="Search TV / Code / Group..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
          />
          <select value={filterMode} onChange={e => setFilterMode(e.target.value)} style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <option value="ALL">All Screens ({screens.length})</option>
            <option value="ONLINE">🟢 Online Only</option>
            <option value="OFFLINE">🔴 Offline Only</option>
          </select>
          <button onClick={openNew} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>
            + Add TV Screen
          </button>
        </div>
      </div>

      {/* Screen Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "15px" }}>
        {filteredScreens.map((screen, idx) => {
          const shortUrl = `${getServerOrigin()}/tv/${screen.shortCode || idx + 1}`;
          const areaLabel = areas.find(a => a.id === screen.areaId)?.name || "Remote";
          return (
            <div key={screen.id} style={{ border: "1px solid #e2e8f0", padding: "15px", borderRadius: "10px", background: screen.status === "online" ? "#f0fdf4" : "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: "16px" }}>{screen.name}</h3>
                <span style={{ padding: "3px 8px", borderRadius: "10px", fontSize: "11px", fontWeight: "bold", background: screen.status === "online" ? "#dcfce7" : "#fee2e2", color: screen.status === "online" ? "#15803d" : "#b91c1c" }}>
                  {screen.status === "online" ? "🟢 online" : "🔴 offline"}
                </span>
              </div>
              <p style={{ margin: "5px 0", color: "#64748b", fontSize: "12px" }}>
                📍 {areaLabel} • Code: <b>{screen.shortCode || idx + 1}</b> • Fit: <b>{screen.fitMode || "contain"}</b>
                {screen.groupTag && ` • Group: ${screen.groupTag}`}
              </p>
              {screen.lastSeen && (
                <div style={{ fontSize: "11px", color: "#94a3b8", marginBottom: "8px" }}>
                  Last Seen: {new Date(screen.lastSeen).toLocaleString()}
                </div>
              )}

              {/* Short URL Copy */}
              <div style={{ background: "#f1f5f9", padding: "6px 8px", borderRadius: "6px", marginBottom: "10px", fontSize: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#1d4ed8", fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis" }}>{shortUrl}</span>
                <button
                  onClick={() => { navigator.clipboard.writeText(shortUrl); alert("Short Player URL Copied!"); }}
                  style={{ padding: "2px 6px", background: "#fff", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}
                >
                  Copy
                </button>
              </div>

              {/* Change Playlist + Orientation */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
                <div>
                  <label style={{ fontSize: "11px", color: "#475569", display: "block", marginBottom: "3px", fontWeight: "bold" }}>Playlist:</label>
                  <select
                    value={screen.playlistId || ""}
                    onChange={e => assignPlaylist(screen.id, e.target.value)}
                    style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
                  >
                    <option value="">No Playlist</option>
                    {playlists.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: "11px", color: "#475569", display: "block", marginBottom: "3px", fontWeight: "bold" }}>Orientation:</label>
                  <select
                    value={screen.orientation || "landscape"}
                    onChange={e => changeOrientationQuick(screen.id, e.target.value)}
                    style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
                  >
                    <option value="landscape">Landscape</option>
                    <option value="portrait">Portrait 90°</option>
                    <option value="portrait-270">Portrait 270°</option>
                  </select>
                </div>
              </div>

              {/* Volume Slider */}
              <div style={{ marginBottom: "10px", background: "#f8fafc", padding: "6px 8px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "bold", color: "#334155", marginBottom: "3px" }}>
                  <span>🔊 Audio Volume:</span>
                  <span style={{ color: "#2563eb" }}>{screen.volume !== undefined ? screen.volume : 85}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={screen.volume !== undefined ? screen.volume : 85}
                  onChange={async (e) => {
                    const v = Number(e.target.value);
                    await api("/set-volume", { method: "POST", body: JSON.stringify({ target: "SCREEN", screenId: screen.id, volume: v }) });
                    await reload();
                  }}
                  style={{ width: "100%", cursor: "pointer" }}
                />
              </div>

              {/* Remote Player Commands & CRUD Actions */}
              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                <button onClick={() => window.open(shortUrl, "_blank", "noopener,noreferrer")} style={{ padding: "6px 9px", background: "#10b981", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                  ▶ Play
                </button>
                <button onClick={() => sendScreenCmd(screen, "RESTART")} style={{ padding: "6px 9px", background: "#f59e0b", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                  🔄 Reboot
                </button>
                <button onClick={() => sendScreenCmd(screen, "CLEAR_CACHE")} style={{ padding: "6px 9px", background: "#475569", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                  🧹 Cache
                </button>
                <button onClick={() => openEdit(screen)} style={{ padding: "6px 9px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                  ✏️ Edit
                </button>
                <button onClick={() => removeScreen(screen.id)} style={{ padding: "6px 9px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                  🗑
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {open && (
        <Modal title={editId ? "Edit TV Screen & Orientation" : "Add TV Screen"} close={() => setOpen(false)}>
          <Field label="Screen / LED Wall Name (e.g. Tirupati Airport Road LED, Petrol Bunk #1)" value={form.name} set={v => setForm({ ...form, name: v })} />
          <div style={{ marginBottom: "15px" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px" }}>Screen Hardware Type</label>
            <select value={form.screenType || "Smart TV / Fire TV"} onChange={e => setForm({ ...form, screenType: e.target.value })} style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="Smart TV / Fire TV">📺 Smart TV / Amazon Fire TV Stick</option>
              <option value="Airport Road Outdoor LED Wall">🏟 Airport Road / Highway Giant Outdoor LED Wall</option>
              <option value="Petrol Bunk LED Canopy Screen">⛽ Petrol Bunk LED Screen / Canopy Display</option>
              <option value="DTH / Set-Top Box TV (Tata Play / Sun Direct / JioTV)">📡 DTH / Set-Top Box / JioTV Channel Overlay</option>
            </select>
          </div>
          <Field label="Short Player Code (e.g. 1, 2, airport1, petrol1)" value={form.shortCode} set={v => setForm({ ...form, shortCode: v })} />
          <Field label="City / Area Group Tag (e.g. Tirupati, Hyderabad, AirportRoad, PetrolBunks)" value={form.groupTag} set={v => setForm({ ...form, groupTag: v })} />
          <div style={{ marginBottom: "15px" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px" }}>Screen Orientation (PosterBooking Mode)</label>
            <select value={form.orientation} onChange={e => setForm({ ...form, orientation: e.target.value })} style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="landscape">Landscape (Normal Horizontal TV)</option>
              <option value="portrait">Portrait 90° (Vertical Standee Display)</option>
              <option value="portrait-270">Portrait 270° (Vertical Rotated)</option>
            </select>
          </div>
          <div style={{ marginBottom: "15px" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px" }}>Media Fit Mode</label>
            <select value={form.fitMode} onChange={e => setForm({ ...form, fitMode: e.target.value })} style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="contain">Fit Screen (No Cropping)</option>
              <option value="cover">Fill Full Screen (Stretch / Zoom)</option>
            </select>
          </div>
          <div style={{ marginBottom: "15px" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px" }}>City / Area</label>
            <select value={form.areaId} onChange={e => setForm({ ...form, areaId: e.target.value })} style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="">Select Area</option>
              {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div style={{ marginBottom: "15px", background: "#f8fafc", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "bold", marginBottom: "6px" }}>
              🔊 TV / LED Screen Audio Volume: <span style={{ color: "#2563eb" }}>{form.volume}%</span>
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={form.volume}
              onChange={e => setForm({ ...form, volume: Number(e.target.value) })}
              style={{ width: "100%" }}
            />
          </div>
          <button className="btn" onClick={saveScreen} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}>Save TV</button>
        </Modal>
      )}
    </div>
  );
}
