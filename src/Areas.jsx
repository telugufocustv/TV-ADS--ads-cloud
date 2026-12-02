import { useState } from "react";

export default function Areas({ data, reload, api }) {
  const areas = data.areas || [];
  const screens = data.screens || [];
  const playlists = data.playlists || [];

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useState("");
  const [broadcastArea, setBroadcastArea] = useState(null);
  const [areaPlaylistId, setAreaPlaylistId] = useState("");
  const [areaTickerText, setAreaTickerText] = useState("");

  const [form, setForm] = useState({
    name: "",
    city: "",
    state: "Telangana",
    pincode: "",
    landmark: "",
    mapsUrl: "",
    venueCategory: "Commercial Hub / Main Road",
    dailyFootfall: "5000",
    monthlyAdRate: "3000",
    active: true
  });

  function openNew() {
    setEditId(null);
    setForm({
      name: "",
      city: "",
      state: "Telangana",
      pincode: "",
      landmark: "",
      mapsUrl: "",
      venueCategory: "Commercial Hub / Main Road",
      dailyFootfall: "5000",
      monthlyAdRate: "3000",
      active: true
    });
    setOpen(true);
  }

  function openEdit(area) {
    setEditId(area.id);
    setForm({
      name: area.name || "",
      city: area.city || "",
      state: area.state || "Telangana",
      pincode: area.pincode || "",
      landmark: area.landmark || "",
      mapsUrl: area.mapsUrl || "",
      venueCategory: area.venueCategory || "Commercial Hub / Main Road",
      dailyFootfall: area.dailyFootfall || "5000",
      monthlyAdRate: area.monthlyAdRate || "3000",
      active: area.active !== false
    });
    setOpen(true);
  }

  async function saveArea() {
    if (!form.name.trim()) return alert("Area / Venue Name ఇవ్వండి.");
    const payload = {
      name: form.name.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      landmark: form.landmark.trim(),
      mapsUrl: form.mapsUrl.trim(),
      venueCategory: form.venueCategory,
      dailyFootfall: form.dailyFootfall,
      monthlyAdRate: form.monthlyAdRate,
      active: form.active
    };

    const next = editId
      ? areas.map(a => (a.id === editId ? { ...a, ...payload } : a))
      : [...areas, { id: `area_${Date.now()}`, ...payload, createdAt: new Date().toISOString() }];

    await api("/areas", { method: "PUT", body: JSON.stringify(next) });
    setOpen(false);
    await reload();
  }

  async function toggleAreaStatus(area) {
    const next = areas.map(a =>
      a.id === area.id ? { ...a, active: a.active === false ? true : false } : a
    );
    await api("/areas", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function removeArea(id) {
    if (!confirm("ఈ Area / Location ను తొలగించాలా?")) return;
    await api("/areas", { method: "PUT", body: JSON.stringify(areas.filter(a => a.id !== id)) });
    await reload();
  }

  async function sendAreaBroadcast() {
    if (!broadcastArea) return;
    if (!areaPlaylistId && !areaTickerText.trim()) {
      return alert("ఒక Playlist ఎంచుకోండి లేదా Local Scroll Ticker టెక్స్ట్ ఇవ్వండి.");
    }
    const res = await api(`/areas/${broadcastArea.id}/broadcast`, {
      method: "POST",
      body: JSON.stringify({ playlistId: areaPlaylistId, tickerText: areaTickerText })
    });
    alert(`📡 "${broadcastArea.name}" ఏరియాలోని ${res.count} టీవీలకు అప్‌డేట్ పంపబడింది!`);
    setBroadcastArea(null);
    setAreaPlaylistId("");
    setAreaTickerText("");
    await reload();
  }

  const filteredAreas = areas.filter(a =>
    !search.trim() ||
    String(a.name || "").toLowerCase().includes(search.toLowerCase()) ||
    String(a.city || "").toLowerCase().includes(search.toLowerCase()) ||
    String(a.pincode || "").includes(search)
  );

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "18px" }}>
        <div>
          <h2 style={{ margin: 0 }}>📍 Commercial Areas, Venues & Rate Cards ({areas.length})</h2>
          <small style={{ color: "#64748b" }}>GPS Location, Daily Footfall, Monthly Ad Pricing & Area-Wise TV Broadcast</small>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="Search area / city / pincode..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
          />
          <button onClick={openNew} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>
            + Add New Area / Venue
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: "16px" }}>
        {filteredAreas.map(area => {
          const areaScreens = screens.filter(s => String(s.areaId) === String(area.id));
          const onlineCount = areaScreens.filter(s => s.status === "online").length;

          return (
            <div key={area.id} style={{ border: "1px solid #e2e8f0", padding: "16px", borderRadius: "10px", background: area.active === false ? "#f8fafc" : "#fff", boxShadow: "0 1px 2px rgba(0,0,0,0.04)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: "8px" }}>
                <div>
                  <h3 style={{ margin: "0 0 4px", fontSize: "16px", color: "#0f172a" }}>{area.name}</h3>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>
                    🏙️ {area.city}{area.state ? `, ${area.state}` : ""} {area.pincode ? `- ${area.pincode}` : ""}
                  </div>
                </div>
                <button
                  onClick={() => toggleAreaStatus(area)}
                  title="Click to Change Status"
                  style={{ padding: "3px 9px", borderRadius: "12px", border: "none", cursor: "pointer", fontSize: "11px", fontWeight: "bold", background: area.active === false ? "#fee2e2" : "#dcfce7", color: area.active === false ? "#b91c1c" : "#15803d" }}
                >
                  {area.active === false ? "⏸ Inactive" : "🟢 Active"}
                </button>
              </div>

              {area.landmark && (
                <div style={{ fontSize: "12px", color: "#475569", marginTop: "6px" }}>
                  🚩 Landmark: <b>{area.landmark}</b>
                </div>
              )}

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "10px" }}>
                <span style={{ fontSize: "11px", background: "#eff6ff", color: "#1d4ed8", padding: "3px 8px", borderRadius: "5px", fontWeight: "600" }}>
                  🏢 {area.venueCategory || "Commercial"}
                </span>
                <span style={{ fontSize: "11px", background: "#fefce8", color: "#a16207", padding: "3px 8px", borderRadius: "5px", fontWeight: "600" }}>
                  👥 {Number(area.dailyFootfall || 0).toLocaleString()}+ / day
                </span>
                <span style={{ fontSize: "11px", background: "#f0fdf4", color: "#15803d", padding: "3px 8px", borderRadius: "5px", fontWeight: "bold" }}>
                  💰 ₹{Number(area.monthlyAdRate || 0).toLocaleString()}/mo
                </span>
              </div>

              {/* Screen Count & Live Status in this Area */}
              <div style={{ marginTop: "10px", padding: "8px 10px", background: "#f8fafc", borderRadius: "6px", border: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px" }}>
                <span>📺 Connected TVs: <b>{areaScreens.length}</b> ({onlineCount} Online)</span>
                {area.mapsUrl && (
                  <a href={area.mapsUrl} target="_blank" rel="noreferrer" style={{ color: "#2563eb", fontWeight: "bold", textDecoration: "none" }}>
                    🗺️ Google Map ↗
                  </a>
                )}
              </div>

              {/* Action Buttons: Broadcast, Edit, Delete */}
              <div style={{ display: "flex", gap: "6px", marginTop: "12px", flexWrap: "wrap" }}>
                <button
                  onClick={() => { setBroadcastArea(area); setAreaPlaylistId(""); setAreaTickerText(""); }}
                  style={{ flex: 1, padding: "6px 10px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "5px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}
                >
                  📡 Area Broadcast
                </button>
                <button
                  onClick={() => openEdit(area)}
                  style={{ padding: "6px 10px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "5px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}
                >
                  ✏️ Edit
                </button>
                <button
                  onClick={() => removeArea(area.id)}
                  style={{ padding: "6px 10px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "5px", cursor: "pointer", fontSize: "12px" }}
                >
                  🗑
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Area Modal */}
      {open && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: "16px" }}>
          <div style={{ background: "#fff", padding: "22px", borderRadius: "12px", width: "100%", maxWidth: "480px", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", borderBottom: "1px solid #e2e8f0", paddingBottom: "8px" }}>
              <h3 style={{ margin: 0 }}>{editId ? "✏️ Edit Area / Commercial Venue" : "+ Add New Area / Commercial Venue"}</h3>
              <button onClick={() => setOpen(false)} style={{ background: "transparent", border: "none", fontSize: "18px", cursor: "pointer" }}>✕</button>
            </div>

            <InputField label="Area / Venue Name (ఉదా: Tirupati Airport Road)" value={form.name} onChange={v => setForm({ ...form, name: v })} />
            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}><InputField label="City / Town" value={form.city} onChange={v => setForm({ ...form, city: v })} /></div>
              <div style={{ flex: 1 }}><InputField label="Pincode" value={form.pincode} onChange={v => setForm({ ...form, pincode: v })} /></div>
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}><InputField label="State" value={form.state} onChange={v => setForm({ ...form, state: v })} /></div>
              <div style={{ flex: 1 }}><InputField label="Nearby Landmark" value={form.landmark} onChange={v => setForm({ ...form, landmark: v })} /></div>
            </div>

            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Venue Category</label>
              <select value={form.venueCategory} onChange={e => setForm({ ...form, venueCategory: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                <option value="Airport Road / Highway LED">🏟 Airport Road / Highway Outdoor LED</option>
                <option value="Petrol Bunk Canopy">⛽ Petrol Bunk Canopy Screen</option>
                <option value="Shopping Mall / Retail">🛍 Shopping Mall / Retail Showroom</option>
                <option value="Hospital / Clinic">🏥 Hospital / Diagnostic Center</option>
                <option value="Restaurant / Food Court">🍽 Restaurant / Hotel / Food Court</option>
                <option value="Bus Stand / Railway Junction">🚉 Bus Stand / Railway Station Area</option>
                <option value="Commercial Hub / Main Road">🏢 Commercial Hub / Main Road</option>
              </select>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}><InputField label="Est. Daily Viewers (Footfall)" type="number" value={form.dailyFootfall} onChange={v => setForm({ ...form, dailyFootfall: v })} /></div>
              <div style={{ flex: 1 }}><InputField label="Monthly Ad Rate (₹)" type="number" value={form.monthlyAdRate} onChange={v => setForm({ ...form, monthlyAdRate: v })} /></div>
            </div>

            <InputField label="Google Maps GPS Link (Optional)" value={form.mapsUrl} onChange={v => setForm({ ...form, mapsUrl: v })} placeholder="https://maps.google.com/..." />

            <button onClick={saveArea} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", marginTop: "6px" }}>
              💾 Save Area Details
            </button>
          </div>
        </div>
      )}

      {/* Area-Wise Broadcast Modal */}
      {broadcastArea && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: "16px" }}>
          <div style={{ background: "#fff", padding: "22px", borderRadius: "12px", width: "100%", maxWidth: "440px" }}>
            <h3 style={{ margin: "0 0 10px" }}>📡 Area Broadcast: {broadcastArea.name}</h3>
            <p style={{ fontSize: "12px", color: "#64748b", margin: "0 0 12px" }}>
              ఈ ఏరియాలో ఉన్న అన్ని టీవీలకు ఒకేసారి ప్లేలిస్ట్ లేదా లోకల్ స్క్రోల్ టిక్కర్ పంపండి.
            </p>
            <div style={{ marginBottom: "12px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Assign Playlist to All TVs in {broadcastArea.name}:</label>
              <select value={areaPlaylistId} onChange={e => setAreaPlaylistId(e.target.value)} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                <option value="">-- Keep Existing Playlist --</option>
                {playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <InputField label="Add Area Scroll Ticker (Optional)" value={areaTickerText} onChange={setAreaTickerText} placeholder="ఉదా: ఈ ఏరియా స్పెషల్ ఆఫర్..." />
            <div style={{ display: "flex", gap: "10px", marginTop: "12px" }}>
              <button onClick={sendAreaBroadcast} style={{ flex: 1, padding: "10px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>🚀 Push to Area TVs</button>
              <button onClick={() => setBroadcastArea(null)} style={{ padding: "10px 14px", background: "#e2e8f0", border: "none", borderRadius: "6px", cursor: "pointer" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InputField({ label, value, onChange, type = "text", placeholder = "" }) {
  return (
    <div style={{ marginBottom: "10px" }}>
      <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px", color: "#334155" }}>{label}</label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
      />
    </div>
  );
}
