import React, { useMemo, useState } from "react";

const DEFAULT_API = "/api";

function getApiBase() {
  const saved = localStorage.getItem("tam_server_url");
  if (!saved) return DEFAULT_API;
  const raw = String(saved).trim().replace(/\/+$/, "");
  return /\/api$/i.test(raw) ? raw : `${raw}/api`;
}

async function callApi(path, options = {}) {
  const token = localStorage.getItem("tam_token");
  const res = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      errMsg = j.error || errMsg;
    } catch {}
    throw new Error(errMsg);
  }
  return res.json();
}

function fmtDuration(sec) {
  const s = Math.max(0, Number(sec || 0));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const r = String(Math.floor(s % 60)).padStart(2, "0");
  return `${h}:${m}:${r}`;
}

export default function TftAdsManagerModule({ data, onReload, onNavigatePage }) {
  const ads = data?.ads || [];
  const screens = data?.screens || [];
  const areas = data?.areas || [];
  const playlists = data?.playlists || [];
  const brand = data?.brandSettings || {};

  const areaMap = useMemo(() => {
    const m = new Map();
    areas.forEach((a) => m.set(String(a.id), a.name));
    return m;
  }, [areas]);

  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [areaFilter, setAreaFilter] = useState("ALL");
  const [activeSubTab, setActiveSubTab] = useState("TABLE");

  const [editingItem, setEditingItem] = useState(null);
  const [formState, setFormState] = useState({
    name: "",
    clientName: "",
    areaName: "",
    duration: 15,
    volume: brand.masterVolume ?? 4,
    fileUrl: "",
    is_enabled: true,
  });
  const [saving, setSaving] = useState(false);

  const [advSettings, setAdvSettings] = useState({
    masterVolume: brand.masterVolume ?? 4,
    showClock: brand.showClock !== false,
    showWatermark: brand.showWatermark !== false,
    emergencyActive: Boolean(brand.emergencyActive),
    emergencyTitle: brand.emergencyTitle || "",
  });

  const filteredAds = useMemo(() => {
    return ads.filter((ad) => {
      const title = String(ad.name || ad.ad_title || "").toLowerCase();
      const client = String(ad.clientName || ad.client_name || ad.client || "").toLowerCase();
      const area = String(ad.area_name || areaMap.get(String(ad.areaId)) || "");
      const isEnabled = ad.is_enabled !== false && !ad.is_expired;

      if (statusFilter === "ACTIVE" && !isEnabled) return false;
      if (statusFilter === "INACTIVE" && isEnabled) return false;
      if (areaFilter !== "ALL" && area !== areaFilter) return false;

      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        if (!title.includes(q) && !client.includes(q) && !area.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [ads, statusFilter, areaFilter, searchText, areaMap]);

  const kpis = useMemo(() => {
    const onlineScreens = screens.filter((s) => s.status === "online").length;
    const activeAdsCount = ads.filter((a) => a.is_enabled !== false && !a.is_expired).length;
    return {
      totalScreens: screens.length,
      onlineScreens,
      totalAds: ads.length,
      activeAdsCount,
      playlistsCount: playlists.length,
      areasCount: areas.length,
    };
  }, [screens, ads, playlists, areas]);

  function startCreateNew() {
    setEditingItem(null);
    setFormState({
      name: "",
      clientName: "",
      areaName: "",
      duration: 15,
      volume: brand.masterVolume ?? 4,
      fileUrl: "",
      is_enabled: true,
    });
    setActiveSubTab("FORM");
  }

  function startEditAd(ad) {
    setEditingItem(ad);
    setFormState({
      name: ad.name || ad.ad_title || "",
      clientName: ad.clientName || ad.client_name || ad.client || "",
      areaName: ad.area_name || areaMap.get(String(ad.areaId)) || "",
      duration: Number(ad.duration || ad.duration_seconds || 15),
      volume: ad.audio_volume !== undefined ? Number(ad.audio_volume) : 4,
      fileUrl: ad.fileUrl || "",
      is_enabled: ad.is_enabled !== false,
    });
    setActiveSubTab("FORM");
  }

  async function handleSaveAd(e) {
    e.preventDefault();
    if (!formState.name.trim()) return alert("Ad Title / Name ఇవ్వండి.");
    setSaving(true);
    try {
      let nextAds;
      if (editingItem) {
        nextAds = ads.map((a) =>
          String(a.id) === String(editingItem.id)
            ? {
                ...a,
                name: formState.name.trim(),
                ad_title: formState.name.trim(),
                clientName: formState.clientName.trim(),
                client_name: formState.clientName.trim(),
                area_name: formState.areaName.trim(),
                duration: Math.max(1, Number(formState.duration || 15)),
                duration_seconds: Math.max(1, Number(formState.duration || 15)),
                audio_volume: Math.max(0, Math.min(100, Number(formState.volume ?? 4))),
                fileUrl: formState.fileUrl.trim() || a.fileUrl || "",
                is_enabled: Boolean(formState.is_enabled),
                updatedAt: new Date().toISOString(),
              }
            : a
        );
      } else {
        const created = {
          id: `ad_${Date.now()}`,
          name: formState.name.trim(),
          ad_title: formState.name.trim(),
          clientName: formState.clientName.trim(),
          client_name: formState.clientName.trim(),
          area_name: formState.areaName.trim(),
          duration: Math.max(1, Number(formState.duration || 15)),
          duration_seconds: Math.max(1, Number(formState.duration || 15)),
          audio_volume: Math.max(0, Math.min(100, Number(formState.volume ?? 4))),
          fileUrl: formState.fileUrl.trim(),
          fileType: "video/mp4",
          is_enabled: Boolean(formState.is_enabled),
          createdAt: new Date().toISOString(),
        };
        nextAds = [created, ...ads];
      }

      await callApi("/ads", {
        method: "PUT",
        body: JSON.stringify(nextAds),
      });
      setEditingItem(null);
      setActiveSubTab("TABLE");
      if (onReload) await onReload();
      alert("✅ TFT ADS MANAGER డేటా సేవ్ & సింక్ అయింది!");
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAd(adId) {
    if (!window.confirm("ఈ Ad రికార్డును తొలగించాలా?")) return;
    try {
      const nextAds = ads.filter((a) => String(a.id) !== String(adId));
      await callApi("/ads", {
        method: "PUT",
        body: JSON.stringify(nextAds),
      });
      if (onReload) await onReload();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleQuickVolume4() {
    try {
      await callApi("/set-volume", {
        method: "POST",
        body: JSON.stringify({ target: "ALL", volume: 4 }),
      });
      if (onReload) await onReload();
      alert("🔊 అన్ని స్క్రీన్‌లకు Default Volume 4% అప్లై అయింది!");
    } catch (err) {
      alert(err.message);
    }
  }

  async function handlePublishSync() {
    try {
      await callApi("/sync/publish", {
        method: "POST",
        body: JSON.stringify({ category: "tft_ads_manager", scope: "ALL" }),
      });
      if (onReload) await onReload();
      alert("⚡ Live Sync Publish పూర్తయింది!");
    } catch (err) {
      if (onReload) await onReload();
    }
  }

  async function handleSaveAdvanced(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await callApi("/system-settings", {
        method: "PUT",
        body: JSON.stringify({
          masterVolume: Math.max(0, Math.min(100, Number(advSettings.masterVolume ?? 4))),
          showClock: Boolean(advSettings.showClock),
          showWatermark: Boolean(advSettings.showWatermark),
          emergencyActive: Boolean(advSettings.emergencyActive),
          emergencyTitle: advSettings.emergencyTitle,
        }),
      });
      if (onReload) await onReload();
      alert("✅ Advanced Settings సేవ్ అయ్యాయి!");
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  const areaOptions = useMemo(() => {
    const set = new Set(
      ads.map((a) => a.area_name || areaMap.get(String(a.areaId))).filter(Boolean)
    );
    return Array.from(set);
  }, [ads, areaMap]);

  return (
    <div style={mStyles.wrap}>
      {/* MODULE HEADER & STATUS INDICATORS */}
      <div style={mStyles.topCard}>
        <div>
          <div style={mStyles.modBadge}>TFT ADS MANAGER</div>
          <h2 style={mStyles.modTitle}>TFT ADS MANAGER — Operations & Live Sync Console</h2>
          <div style={mStyles.modSub}>
            Enterprise Broadcast Control • Data Table • Add/Edit Panel • Quick Actions • Reports & Monitoring
          </div>
        </div>

        <div style={mStyles.statusStrip}>
          <span style={mStyles.pillGreen}>● System Online</span>
          <span style={mStyles.pillBlue}>
            {data?.dbPersistent ? "● Cloud DB Synced" : "● Local + Cloud Ready"}
          </span>
          <span style={mStyles.pillAmber}>🔊 Default Vol: {brand.masterVolume ?? 4}%</span>
        </div>
      </div>

      {/* 4 COLORFUL KPI SUMMARY CARDS */}
      <div style={mStyles.kpiGrid}>
        <div style={{ ...mStyles.kpiCard, background: "linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)" }}>
          <div style={mStyles.kpiIcon}>📺</div>
          <div>
            <div style={mStyles.kpiLbl}>TV Screens</div>
            <div style={mStyles.kpiNum}>{kpis.totalScreens}</div>
            <div style={mStyles.kpiHint}>Online: {kpis.onlineScreens}</div>
          </div>
        </div>

        <div style={{ ...mStyles.kpiCard, background: "linear-gradient(135deg, #059669 0%, #10b981 100%)" }}>
          <div style={mStyles.kpiIcon}>🎬</div>
          <div>
            <div style={mStyles.kpiLbl}>Total Ads</div>
            <div style={mStyles.kpiNum}>{kpis.totalAds}</div>
            <div style={mStyles.kpiHint}>Active: {kpis.activeAdsCount}</div>
          </div>
        </div>

        <div style={{ ...mStyles.kpiCard, background: "linear-gradient(135deg, #d97706 0%, #f59e0b 100%)" }}>
          <div style={mStyles.kpiIcon}>☰</div>
          <div>
            <div style={mStyles.kpiLbl}>Playlists</div>
            <div style={mStyles.kpiNum}>{kpis.playlistsCount}</div>
            <div style={mStyles.kpiHint}>Active Loops</div>
          </div>
        </div>

        <div style={{ ...mStyles.kpiCard, background: "linear-gradient(135deg, #7c3aed 0%, #8b5cf6 100%)" }}>
          <div style={mStyles.kpiIcon}>📍</div>
          <div>
            <div style={mStyles.kpiLbl}>Areas & Zones</div>
            <div style={mStyles.kpiNum}>{kpis.areasCount}</div>
            <div style={mStyles.kpiHint}>19 Categories Ready</div>
          </div>
        </div>
      </div>

      {/* QUICK ACTIONS & SUB-VIEW SWITCHER */}
      <div style={mStyles.actionBar}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <strong style={{ fontSize: 13, color: "#1e3a8a" }}>⚡ Quick Actions:</strong>
          <button type="button" onClick={startCreateNew} style={mStyles.btnGreen}>
            + Add New Ad
          </button>
          <button type="button" onClick={handlePublishSync} style={mStyles.btnBlue}>
            ⚡ Live Sync All
          </button>
          <button type="button" onClick={handleQuickVolume4} style={mStyles.btnAmber}>
            🔊 Set Vol 4%
          </button>
          <button type="button" onClick={() => onNavigatePage && onNavigatePage("areaclient")} style={mStyles.btnSlate}>
            👥 Area & Client
          </button>
          <button type="button" onClick={() => onNavigatePage && onNavigatePage("screens")} style={mStyles.btnSlate}>
            📺 TV Screens
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setActiveSubTab("TABLE")}
            style={{ ...mStyles.tabBtn, ...(activeSubTab === "TABLE" ? mStyles.tabBtnActive : {}) }}
          >
            📋 Data Table
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("FORM")}
            style={{ ...mStyles.tabBtn, ...(activeSubTab === "FORM" ? mStyles.tabBtnActive : {}) }}
          >
            ✏️ Add / Edit Panel
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("SETTINGS")}
            style={{ ...mStyles.tabBtn, ...(activeSubTab === "SETTINGS" ? mStyles.tabBtnActive : {}) }}
          >
            ⚙️ Advanced Settings
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab("REPORTS")}
            style={{ ...mStyles.tabBtn, ...(activeSubTab === "REPORTS" ? mStyles.tabBtnActive : {}) }}
          >
            📊 Reports & Monitoring
          </button>
        </div>
      </div>

      {/* SEARCH & FILTER BAR */}
      <div style={mStyles.filterBar}>
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="🔍 Search Ad Title, Client, Area..."
          style={mStyles.searchInput}
        />

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={mStyles.selectInput}>
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>

        <select value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} style={mStyles.selectInput}>
          <option value="ALL">All Areas</option>
          {areaOptions.map((ar) => (
            <option key={ar} value={ar}>
              {ar}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            setSearchText("");
            setStatusFilter("ALL");
            setAreaFilter("ALL");
          }}
          style={mStyles.btnLight}
        >
          ↺ Reset Filters
        </button>
      </div>

      {/* 1. MAIN DATA TABLE */}
      {activeSubTab === "TABLE" && (
        <div style={mStyles.card}>
          <div style={mStyles.cardHeader}>
            <span style={mStyles.cardTitle}>📋 TFT ADS MANAGER — Ads & Broadcast Records ({filteredAds.length})</span>
            <button type="button" onClick={startCreateNew} style={mStyles.btnGreen}>
              + Add Record
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={mStyles.table}>
              <thead>
                <tr style={mStyles.trHead}>
                  <th style={mStyles.th}>#</th>
                  <th style={mStyles.th}>Ad Title</th>
                  <th style={mStyles.th}>Client</th>
                  <th style={mStyles.th}>Area</th>
                  <th style={mStyles.th}>Duration</th>
                  <th style={mStyles.th}>Volume</th>
                  <th style={mStyles.th}>Status</th>
                  <th style={mStyles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAds.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 20, textAlign: "center", color: "#64748b" }}>
                      ఫిల్టర్‌కు సరిపోయే రికార్డులు లేవు.
                    </td>
                  </tr>
                ) : (
                  filteredAds.map((ad, idx) => {
                    const enabled = ad.is_enabled !== false && !ad.is_expired;
                    return (
                      <tr key={ad.id || idx} style={mStyles.trBody}>
                        <td style={mStyles.td}>{idx + 1}</td>
                        <td style={{ ...mStyles.td, fontWeight: 800, color: "#0f172a" }}>
                          {ad.name || ad.ad_title || "Untitled Ad"}
                        </td>
                        <td style={mStyles.td}>{ad.clientName || ad.client_name || ad.client || "-"}</td>
                        <td style={mStyles.td}>{ad.area_name || areaMap.get(String(ad.areaId)) || "-"}</td>
                        <td style={{ ...mStyles.td, fontFamily: "monospace", fontWeight: 700 }}>
                          {fmtDuration(ad.duration || ad.duration_seconds || 15)}
                        </td>
                        <td style={mStyles.td}>🔊 {ad.audio_volume ?? 4}%</td>
                        <td style={mStyles.td}>
                          <span
                            style={{
                              ...mStyles.badge,
                              background: enabled ? "#dcfce7" : "#fee2e2",
                              color: enabled ? "#15803d" : "#b91c1c",
                            }}
                          >
                            {enabled ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td style={mStyles.td}>
                          <div style={{ display: "flex", gap: 5 }}>
                            <button type="button" onClick={() => startEditAd(ad)} style={mStyles.btnBlueSm}>
                              ✏️ Edit
                            </button>
                            <button type="button" onClick={() => handleDeleteAd(ad.id)} style={mStyles.btnRedSm}>
                              🗑️ Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. ADD / EDIT MANAGEMENT PANEL */}
      {activeSubTab === "FORM" && (
        <form onSubmit={handleSaveAd} style={mStyles.card}>
          <div style={mStyles.cardHeader}>
            <span style={mStyles.cardTitle}>
              {editingItem ? `✏️ Edit Advertisement (${formState.name})` : "➕ Add New Advertisement"}
            </span>
            <button type="button" onClick={() => setActiveSubTab("TABLE")} style={mStyles.btnLight}>
              ← Back to Table
            </button>
          </div>

          <div style={mStyles.formGrid}>
            <div>
              <label style={mStyles.lbl}>Ad Title *</label>
              <input
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="Enter Ad Title"
                style={mStyles.input}
                required
              />
            </div>

            <div>
              <label style={mStyles.lbl}>Client / Advertiser Name</label>
              <input
                value={formState.clientName}
                onChange={(e) => setFormState({ ...formState, clientName: e.target.value })}
                placeholder="Enter Client Name"
                style={mStyles.input}
              />
            </div>

            <div>
              <label style={mStyles.lbl}>Area / Zone Name</label>
              <input
                value={formState.areaName}
                onChange={(e) => setFormState({ ...formState, areaName: e.target.value })}
                placeholder="Enter Area Name"
                style={mStyles.input}
              />
            </div>

            <div>
              <label style={mStyles.lbl}>Duration (Seconds)</label>
              <input
                type="number"
                min="1"
                value={formState.duration}
                onChange={(e) => setFormState({ ...formState, duration: e.target.value })}
                style={mStyles.input}
              />
            </div>

            <div>
              <label style={mStyles.lbl}>Audio Volume (0–100%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={formState.volume}
                onChange={(e) => setFormState({ ...formState, volume: e.target.value })}
                style={mStyles.input}
              />
            </div>

            <div>
              <label style={mStyles.lbl}>Media / Stream URL</label>
              <input
                value={formState.fileUrl}
                onChange={(e) => setFormState({ ...formState, fileUrl: e.target.value })}
                placeholder="/uploads/... or https://..."
                style={mStyles.input}
              />
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={formState.is_enabled}
                onChange={(e) => setFormState({ ...formState, is_enabled: e.target.checked })}
              />
              Active & Enabled for Player Sync
            </label>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button type="submit" disabled={saving} style={mStyles.btnGreen}>
              {saving ? "Saving..." : "💾 Save & Sync"}
            </button>
            <button type="button" onClick={() => setActiveSubTab("TABLE")} style={mStyles.btnLight}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* 3. ADVANCED SETTINGS */}
      {activeSubTab === "SETTINGS" && (
        <form onSubmit={handleSaveAdvanced} style={mStyles.card}>
          <div style={mStyles.cardHeader}>
            <span style={mStyles.cardTitle}>⚙️ TFT ADS MANAGER — Advanced Player & Alert Settings</span>
          </div>

          <div style={mStyles.formGrid}>
            <div>
              <label style={mStyles.lbl}>Master Default Volume (0–100%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={advSettings.masterVolume}
                onChange={(e) => setAdvSettings({ ...advSettings, masterVolume: e.target.value })}
                style={mStyles.input}
              />
            </div>

            <div>
              <label style={mStyles.lbl}>Emergency Broadcast Banner Text</label>
              <input
                value={advSettings.emergencyTitle}
                onChange={(e) => setAdvSettings({ ...advSettings, emergencyTitle: e.target.value })}
                placeholder="Optional alert headline"
                style={mStyles.input}
              />
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 18, marginTop: 14, fontSize: 12.5, fontWeight: 700 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={advSettings.showClock}
                onChange={(e) => setAdvSettings({ ...advSettings, showClock: e.target.checked })}
              />
              Show Live Clock on Player
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={advSettings.showWatermark}
                onChange={(e) => setAdvSettings({ ...advSettings, showWatermark: e.target.checked })}
              />
              Show Logo Watermark
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={advSettings.emergencyActive}
                onChange={(e) => setAdvSettings({ ...advSettings, emergencyActive: e.target.checked })}
              />
              Emergency Override Active
            </label>
          </div>

          <div style={{ marginTop: 16 }}>
            <button type="submit" disabled={saving} style={mStyles.btnBlue}>
              {saving ? "Saving..." : "💾 Save Advanced Settings"}
            </button>
          </div>
        </form>
      )}

      {/* 4. REPORTS & MONITORING */}
      {activeSubTab === "REPORTS" && (
        <div style={mStyles.card}>
          <div style={mStyles.cardHeader}>
            <span style={mStyles.cardTitle}>📊 TFT ADS MANAGER — Reports & Live Monitoring</span>
            <button type="button" onClick={() => window.print()} style={mStyles.btnBlue}>
              🖨 Print / Save PDF
            </button>
          </div>

          <div style={mStyles.monitorGrid}>
            <div style={mStyles.monitorBox}>
              <div style={mStyles.monLabel}>Playback Logs Recorded</div>
              <div style={mStyles.monVal}>{(data?.playback || []).length}</div>
            </div>
            <div style={mStyles.monitorBox}>
              <div style={mStyles.monLabel}>Connected Screens</div>
              <div style={mStyles.monVal}>{kpis.onlineScreens} / {kpis.totalScreens}</div>
            </div>
            <div style={mStyles.monitorBox}>
              <div style={mStyles.monLabel}>Cloud Persistence</div>
              <div style={mStyles.monVal}>{data?.dbPersistent ? "Active" : "Standard"}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const mStyles = {
  wrap: { display: "flex", flexDirection: "column", gap: 14 },
  topCard: {
    background: "#ffffff",
    borderRadius: 14,
    padding: "14px 18px",
    border: "1px solid #dbeafe",
    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.05)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  modBadge: {
    display: "inline-block",
    background: "#1e3a8a",
    color: "#fde047",
    fontSize: 10.5,
    fontWeight: 900,
    padding: "2px 8px",
    borderRadius: 6,
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  modTitle: { margin: 0, fontSize: 18, fontWeight: 900, color: "#0f172a" },
  modSub: { fontSize: 12, color: "#475569", marginTop: 2, fontWeight: 600 },
  statusStrip: { display: "flex", gap: 8, flexWrap: "wrap" },
  pillGreen: {
    background: "#dcfce7",
    color: "#15803d",
    padding: "5px 10px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 800,
  },
  pillBlue: {
    background: "#dbeafe",
    color: "#1d4ed8",
    padding: "5px 10px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 800,
  },
  pillAmber: {
    background: "#fef3c7",
    color: "#b45309",
    padding: "5px 10px",
    borderRadius: 999,
    fontSize: 11.5,
    fontWeight: 800,
  },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 14,
  },
  kpiCard: {
    borderRadius: 14,
    padding: "15px 16px",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    gap: 12,
    boxShadow: "0 8px 18px rgba(15, 23, 42, 0.12)",
  },
  kpiIcon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    background: "rgba(255,255,255,0.22)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 19,
    flexShrink: 0,
  },
  kpiLbl: { fontSize: 12, fontWeight: 700, opacity: 0.96 },
  kpiNum: { fontSize: 25, fontWeight: 900, lineHeight: 1.15, marginTop: 2 },
  kpiHint: { fontSize: 11, fontWeight: 600, opacity: 0.92, marginTop: 2 },
  actionBar: {
    background: "#ffffff",
    borderRadius: 12,
    padding: "10px 14px",
    border: "1px solid #dbeafe",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },
  tabBtn: {
    padding: "6px 11px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    background: "#f8fafc",
    color: "#1e293b",
    fontSize: 11.5,
    fontWeight: 700,
    cursor: "pointer",
  },
  tabBtnActive: {
    background: "#1d4ed8",
    color: "#ffffff",
    borderColor: "#1d4ed8",
    fontWeight: 800,
  },
  filterBar: {
    background: "#ffffff",
    borderRadius: 12,
    padding: "10px 14px",
    border: "1px solid #dbeafe",
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    minWidth: 200,
    padding: "7px 11px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 12.5,
  },
  selectInput: {
    padding: "7px 10px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 12,
    fontWeight: 700,
    background: "#ffffff",
  },
  card: {
    background: "#ffffff",
    borderRadius: 14,
    padding: 16,
    border: "1px solid #dbeafe",
    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.05)",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottom: "1px solid #f1f5f9",
  },
  cardTitle: { fontSize: 15, fontWeight: 800, color: "#0f172a" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 },
  trHead: { background: "#f8fafc", borderBottom: "1.5px solid #e2e8f0" },
  th: { padding: "9px 8px", textAlign: "left", color: "#475569", fontWeight: 800, whiteSpace: "nowrap" },
  trBody: { borderBottom: "1px solid #f1f5f9" },
  td: { padding: "8.5px 8px", color: "#334155", fontWeight: 600, whiteSpace: "nowrap" },
  badge: {
    padding: "2px 8px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 800,
  },
  btnGreen: {
    border: "none",
    background: "#059669",
    color: "#ffffff",
    padding: "7px 13px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 800,
    cursor: "pointer",
  },
  btnBlue: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    padding: "7px 13px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 800,
    cursor: "pointer",
  },
  btnAmber: {
    border: "none",
    background: "#d97706",
    color: "#ffffff",
    padding: "7px 13px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 800,
    cursor: "pointer",
  },
  btnSlate: {
    border: "none",
    background: "#334155",
    color: "#ffffff",
    padding: "7px 13px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 800,
    cursor: "pointer",
  },
  btnLight: {
    border: "1px solid #cbd5e1",
    background: "#f8fafc",
    color: "#1e293b",
    padding: "7px 12px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },
  btnBlueSm: {
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    padding: "4px 8px",
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
  },
  btnRedSm: {
    border: "none",
    background: "#dc2626",
    color: "#ffffff",
    padding: "4px 8px",
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 700,
    cursor: "pointer",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
  },
  lbl: { display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 },
  input: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 12.5,
  },
  monitorGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 12,
  },
  monitorBox: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
    padding: 14,
  },
  monLabel: { fontSize: 12, color: "#64748b", fontWeight: 700 },
  monVal: { fontSize: 20, color: "#0f172a", fontWeight: 900, marginTop: 4 },
};