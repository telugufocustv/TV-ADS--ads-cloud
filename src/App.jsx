app_jsx_code = '''import { useEffect, useMemo, useState } from "react";
import AreaClientManager from "./AreaClientManager";

const DEFAULT_API = "/api";
const TFT_LOGO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">
      <circle cx="40" cy="40" r="38" fill="#1d4ed8"/>
      <polygon points="31,24 57,40 31,56" fill="#ffffff"/>
    </svg>`
  );

function normalizeApi(val) {
  const raw = String(val || "").trim().replace(/\\/+$/, "");
  if (!raw) return DEFAULT_API;
  return /\\/api$/i.test(raw) ? raw : `${raw}/api`;
}

function getApiBase() {
  const saved = localStorage.getItem("tam_server_url");
  return saved ? normalizeApi(saved) : DEFAULT_API;
}

function getOrigin() {
  const saved = localStorage.getItem("tam_server_url");
  if (!saved) return window.location.origin;
  return String(saved).trim().replace(/\\/+$/, "").replace(/\\/api$/i, "");
}

function resolveMediaUrl(u) {
  const raw = String(u || "").trim();
  if (!raw) return "";
  if (/^(https?:\\/\\/|data:|blob:)/i.test(raw)) return raw;
  return raw.startsWith("/") ? `${getOrigin()}${raw}` : `${getOrigin()}/${raw}`;
}

async function api(path, options = {}) {
  const token = localStorage.getItem("tam_token");
  const res = await fetch(getApiBase() + path, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      msg = j.error || msg;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

const SIDEBAR_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: "🏠" },
  { id: "areaclient", label: "Area & Client Name", icon: "👥", badge: "NEW" },
  { id: "ads", label: "Ads Upload", icon: "⬆️" },
  { id: "screens", label: "TV Screens", icon: "📺" },
  { id: "playlists", label: "Playlists", icon: "☰" },
  { id: "categories", label: "Categories (19)", icon: "⊞" },
  { id: "news", label: "Tickers", icon: "T" },
  { id: "tvplayer", label: "Player Settings", icon: "⚙️" },
  { id: "railwaysync", label: "Railway Sync", icon: "🚆" },
  { id: "reports", label: "Reports", icon: "📊" },
  { id: "users", label: "Users", icon: "👤" },
  { id: "settings", label: "Settings", icon: "🔧" },
  { id: "backup", label: "Backup & Restore", icon: "💾" },
];

const CATEGORIES_19 = [
  { key: "cat_1", label: "1. 🏠 Dashboard" },
  { key: "cat_2", label: "2. 🔴 Live Center & Emergency" },
  { key: "cat_3", label: "3. 🏟 Outdoor LED & DTH/JioTV" },
  { key: "cat_4", label: "4. 📍 Areas & Zones" },
  { key: "cat_5", label: "5. 📺 TV Screens & LED Walls" },
  { key: "cat_6", label: "6. 🎞 Advertisements & Media" },
  { key: "cat_7", label: "7. ▶ Playlists" },
  { key: "cat_8", label: "8. 🕒 Time Schedules" },
  { key: "cat_9", label: "9. 📰 Flash News & Tickers" },
  { key: "cat_10", label: "10. 📱 Social Media Syndicate" },
  { key: "cat_11", label: "11. 🎨 Brand & Layout" },
  { key: "cat_12", label: "12. 🏢 Franchise & Owners" },
  { key: "cat_13", label: "13. 👥 Clients (CRM)" },
  { key: "cat_14", label: "14. 💰 Billing & Invoices" },
  { key: "cat_15", label: "15. 📢 Marketing Leads" },
  { key: "cat_16", label: "16. 🤖 AI Ad & Script Tools" },
  { key: "cat_17", label: "17. 📊 Playback Reports" },
  { key: "cat_18", label: "18. 🚨 System Alerts & Logs" },
  { key: "cat_19", label: "19. 🖥 Telugu Focus TV Ads Player" },
];

const DEFAULT_19_FEATURES = Object.fromEntries(
  CATEGORIES_19.map((c, idx) => [
    c.key,
    [
      {
        id: `${c.key}_f1`,
        title: `${c.label.replace(/^\\d+\\.\\s*/, "")} — Live Sync & Control`,
        value: "Active (4s Sync)",
        enabled: true,
      },
      {
        id: `${c.key}_f2`,
        title: `${c.label.replace(/^\\d+\\.\\s*/, "")} — Default Volume 4% & Rule`,
        value: "4% Default",
        enabled: true,
      },
      {
        id: `${c.key}_f3`,
        title: `${c.label.replace(/^\\d+\\.\\s*/, "")} — Schedule & Target Priority #${idx + 1}`,
        value: "All Screens",
        enabled: true,
      },
    ],
  ])
);

const emptyState = {
  areas: [],
  screens: [],
  ads: [],
  playlists: [],
  schedules: [],
  clients: [],
  billings: [],
  tickers: [],
  socials: [],
  users: [],
  playback: [],
  brandSettings: {
    brandName: "TFT ADS MANAGER PRO",
    logoUrl: "",
    masterVolume: 4,
    showClock: true,
    showWatermark: true,
    emergencyActive: false,
    emergencyTitle: "",
    categoryFeatures: DEFAULT_19_FEATURES,
  },
  cloudEnabled: false,
  dbPersistent: false,
};

function formatHMS(sec) {
  const s = Math.max(0, Number(sec || 0));
  const h = String(Math.floor(s / 3600)).padStart(2, "0");
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const r = String(Math.floor(s % 60)).padStart(2, "0");
  return `${h}:${m}:${r}`;
}

function formatDateShort(d) {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).replace(/ /g, "-");
}

function isVideoUrlOrMime(url = "", mime = "") {
  return mime.startsWith("video/") || /\\.(mp4|mov|mkv|avi|webm|3gp|m4v|wmv|flv)(\\?|$)/i.test(String(url || ""));
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("tam_token"));
  const [page, setPage] = useState("dashboard");
  const [activeCategoryKey, setActiveCategoryKey] = useState("cat_1");
  const [data, setData] = useState(emptyState);
  const [loading, setLoading] = useState(true);
  const [nowTick, setNowTick] = useState(new Date());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNowTick(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  async function loadState(silent = false) {
    if (!silent) setLoading(true);
    try {
      const res = await api("/state");
      setData({
        ...emptyState,
        ...res,
        brandSettings: {
          ...emptyState.brandSettings,
          ...(res.brandSettings || {}),
          categoryFeatures: {
            ...DEFAULT_19_FEATURES,
            ...((res.brandSettings && res.brandSettings.categoryFeatures) || {}),
          },
        },
      });
    } catch (e) {
      if (/login|session/i.test(e.message)) {
        localStorage.removeItem("tam_token");
        setToken(null);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    loadState(false);
    const iv = setInterval(() => loadState(true), 4000);
    return () => clearInterval(iv);
  }, [token]);

  async function saveCategoryFeatures(nextCatMap) {
    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify({ categoryFeatures: nextCatMap, updatedAt: new Date().toISOString() }),
    });
    await loadState(true);
  }

  const stats = useMemo(() => {
    const screens = data.screens || [];
    const ads = data.ads || [];
    const playlists = data.playlists || [];
    const clients = data.clients || [];
    const billings = data.billings || [];

    const onlineCount = screens.filter((s) => s.status === "online").length;
    const offlineCount = Math.max(0, screens.length - onlineCount);
    const ledWallsCount = screens.filter((s) => /led/i.test(String(s.screenType || s.type || s.name || ""))).length;
    const activePlaylists = playlists.length;
    const activeAds = ads.filter((a) => a.is_enabled !== false && !a.is_expired).length;
    const inactiveAds = Math.max(0, ads.length - activeAds);
    const uniqueClients = new Set([
      ...clients.map((c) => c.name),
      ...ads.map((a) => a.clientName || a.client_name).filter(Boolean),
      ...billings.map((b) => b.client).filter(Boolean),
    ]).size;

    const totalBytes = ads.reduce((sum, a) => sum + Number(a.optimized_size_bytes || a.fileSize || 0), 0);
    const usedGB = Number((totalBytes / (1024 * 1024 * 1024)).toFixed(2));
    const capGB = 100;
    const usedPct = Math.min(100, Math.max(0, Number(((usedGB / capGB) * 100).toFixed(2))));

    const totalAmount = billings.reduce((s, b) => s + Number(b.totalAmount || b.amount || 0), 0);
    const paidAmount = billings
      .filter((b) => String(b.status || "").toLowerCase() === "paid")
      .reduce((s, b) => s + Number(b.totalAmount || b.amount || 0), 0);
    const pendingAmount = Math.max(0, totalAmount - paidAmount);

    return {
      totalScreens: screens.length,
      onlineCount,
      offlineCount,
      ledWallsCount,
      activePlaylists,
      totalAds: ads.length,
      activeAds,
      inactiveAds,
      totalClients: uniqueClients,
      usedGB,
      capGB,
      usedPct,
      pendingGB: Number((capGB - usedGB).toFixed(2)),
      pendingPct: Number((100 - usedPct).toFixed(2)),
      totalAmount,
      paidAmount,
      pendingAmount,
    };
  }, [data]);

  if (!token) {
    return (
      <LoginScreen
        onSuccess={(tok) => {
          localStorage.setItem("tam_token", tok);
          setToken(tok);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div style={styles.centerBox}>
        <div style={styles.loaderCard}>
          <img src={data.brandSettings?.logoUrl || TFT_LOGO} alt="Logo" style={{ width: 56, height: 56, borderRadius: 12 }} />
          <div style={{ fontWeight: 900, fontSize: 19, color: "#0f172a" }}>TFT ADS MANAGER PRO</div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#475569" }}>Loading TV Advertisement Management System...</div>
        </div>
      </div>
    );
  }

  const pageMeta =
    page === "dashboard"
      ? { title: "Dashboard", sub: "TFT Ads Manager Pro - TV Advertisement Management System" }
      : page === "areaclient"
      ? { title: "Area & Client Name Management", sub: "Area-wise, TV-wise, Client-wise Advertisement Management" }
      : page === "screens"
      ? { title: "TV Screens & LED Walls Management", sub: "All TV Screens, Android TVs, Smart TVs, LED Walls & Digital Signage Control" }
      : {
          title: SIDEBAR_ITEMS.find((i) => i.id === page)?.label || "TFT Ads Manager Pro",
          sub: "TFT Ads Manager Pro - Bold Theme & Real-Time Sync",
        };

  const dateLabel = nowTick.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
  const timeLabel = nowTick.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const catFeaturesMap = data.brandSettings?.categoryFeatures || DEFAULT_19_FEATURES;
  const currentCatMeta = CATEGORIES_19.find((c) => c.key === activeCategoryKey) || CATEGORIES_19[0];
  const currentCatList = catFeaturesMap[activeCategoryKey] || [];

  return (
    <div className="tft-fit-root" style={styles.shell}>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; }
        html, body {
          margin: 0;
          padding: 0;
          font-family: 'Inter', 'Segoe UI', Roboto, 'Noto Sans Telugu', sans-serif;
          font-size: 14px;
          font-weight: 800;
          background: #eaf2fc;
          color: #0f172a;
          -webkit-font-smoothing: antialiased;
        }
        .tft-fit-root input,
        .tft-fit-root select,
        .tft-fit-root textarea {
          background: #ffffff !important;
          color: #0f172a !important;
          border: 1.5px solid #94a3b8 !important;
          border-radius: 7px !important;
          font-size: 12.5px !important;
          font-weight: 800 !important;
        }
        .tft-fit-root input[type="checkbox"],
        .tft-fit-root input[type="range"] {
          width: auto !important;
        }
        @media (max-width: 960px) {
          .tft-sidebar {
            position: fixed;
            left: ${mobileMenuOpen ? "0" : "-244px"};
            top: 0;
            bottom: 0;
            z-index: 60;
            transition: left 0.2s ease;
          }
          .tft-mobile-btn { display: inline-flex !important; }
        }
      `}</style>

      {/* LEFT SIDEBAR (EXACT CLEAN MENU STYLE + 19 CATEGORIES BAR) */}
      <aside className="tft-sidebar" style={styles.sidebar}>
        <div style={styles.brandBox}>
          <img src={data.brandSettings?.logoUrl || TFT_LOGO} alt="TFT" style={styles.brandLogo} />
          <div>
            <div style={styles.brandTitle}>TFT ADS</div>
            <div style={styles.brandSub}>MANAGER PRO</div>
          </div>
        </div>

        <nav style={styles.navList}>
          {SIDEBAR_ITEMS.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "categories") {
                    setPage("dashboard");
                  } else {
                    setPage(item.id);
                  }
                  setMobileMenuOpen(false);
                }}
                style={{
                  ...styles.navItem,
                  ...(active ? styles.navItemActive : {}),
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ width: 16, textAlign: "center", fontSize: 13.5 }}>{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {item.badge && <span style={styles.newBadge}>{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        <div style={styles.sidebarFooter}>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem("tam_token");
              setToken(null);
            }}
            style={styles.logoutBtn}
          >
            🚪 Logout
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div style={styles.mainArea}>
        <header style={styles.topHeader}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              type="button"
              className="tft-mobile-btn"
              onClick={() => setMobileMenuOpen((v) => !v)}
              style={styles.mobileBtn}
            >
              ☰
            </button>
            <div>
              <h1 style={styles.headerTitle}>{pageMeta.title}</h1>
              <div style={styles.headerSub}>{pageMeta.sub}</div>
            </div>
          </div>

          <div style={styles.headerRight}>
            <div style={styles.infoPill}>📅 {dateLabel}</div>
            <div style={styles.infoPill}>🕒 {timeLabel}</div>
            <div style={styles.adminPill}>
              <span style={styles.adminAvatar}>👤</span>
              <div style={{ textAlign: "left", lineHeight: 1.15 }}>
                <div style={{ fontSize: 12.5, fontWeight: 900, color: "#0f172a" }}>Admin</div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: "#475569" }}>Super Admin</div>
              </div>
              <span style={{ fontSize: 11, color: "#64748b", fontWeight: 900 }}>⌄</span>
            </div>
          </div>
        </header>

        <div style={styles.contentWrap}>
          {/* 19 CATEGORIES MENU BAR */}
          <div style={styles.cat19Bar}>
            <div style={styles.cat19BarHeader}>
              <span style={{ fontSize: 13, fontWeight: 900, color: "#1e3a8a" }}>
                ⊞ 19 Categories Menu Bar ({currentCatMeta.label})
              </span>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: "#059669" }}>
                ● Real-Time Sync Active
              </span>
            </div>
            <div style={styles.cat19ChipWrap}>
              {CATEGORIES_19.map((cat) => {
                const isSel = activeCategoryKey === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => {
                      setActiveCategoryKey(cat.key);
                      if (cat.key === "cat_1") setPage("dashboard");
                      else if (cat.key === "cat_5") setPage("screens");
                    }}
                    style={{
                      ...styles.cat19Chip,
                      ...(isSel ? styles.cat19ChipActive : {}),
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {page === "dashboard" && (
            <DashboardView
              data={data}
              stats={stats}
              setPage={setPage}
              reload={() => loadState(true)}
            />
          )}

          {page === "areaclient" && (
            <AreaClientWorkspace
              data={data}
              stats={stats}
              reload={() => loadState(true)}
            />
          )}

          {page === "screens" && (
            <ScreensAndLedWallsWorkspace
              data={data}
              stats={stats}
              reload={() => loadState(true)}
            />
          )}

          {page !== "dashboard" && page !== "areaclient" && page !== "screens" && (
            <div style={styles.card}>
              <div style={styles.cardHead}>
                <span style={styles.cardTitle}>{pageMeta.title}</span>
                <button type="button" onClick={() => setPage("dashboard")} style={styles.btnBlue}>
                  ← Dashboard
                </button>
              </div>
              <AreaClientManager />
            </div>
          )}

          {/* 19 CATEGORIES OPTIONS WITH EDIT / CHANGE / DELETE / SAVE */}
          <Category19Panel
            catMeta={currentCatMeta}
            items={currentCatList}
            onSaveList={async (nextItems) => {
              await saveCategoryFeatures({ ...catFeaturesMap, [activeCategoryKey]: nextItems });
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Category19Panel({ catMeta, items, onSaveList }) {
  const [newTitle, setNewTitle] = useState("");
  const [newValue, setNewValue] = useState("Active");
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftValue, setDraftValue] = useState("");
  const [busy, setBusy] = useState(false);

  async function addOption(e) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setBusy(true);
    try {
      const next = [
        ...items,
        {
          id: `${catMeta.key}_${Date.now()}`,
          title: newTitle.trim(),
          value: newValue.trim() || "Active",
          enabled: true,
        },
      ];
      await onSaveList(next);
      setNewTitle("");
      setNewValue("Active");
      alert("✅ కొత్త ఆప్షన్ సేవ్ అయింది!");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(it) {
    setEditingId(it.id);
    setDraftTitle(it.title);
    setDraftValue(it.value || "");
  }

  async function commitEdit(id) {
    if (!draftTitle.trim()) return;
    setBusy(true);
    try {
      const next = items.map((it) =>
        it.id === id ? { ...it, title: draftTitle.trim(), value: draftValue.trim() } : it
      );
      await onSaveList(next);
      setEditingId(null);
      alert("✅ మార్పులు సేవ్ అయ్యాయి!");
    } finally {
      setBusy(false);
    }
  }

  async function changeToggle(id) {
    setBusy(true);
    try {
      const next = items.map((it) => (it.id === id ? { ...it, enabled: !it.enabled } : it));
      await onSaveList(next);
    } finally {
      setBusy(false);
    }
  }

  async function deleteOption(id) {
    if (!window.confirm("ఈ ఆప్షన్‌ను డిలీట్ చేయాలా?")) return;
    setBusy(true);
    try {
      await onSaveList(items.filter((it) => it.id !== id));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ ...styles.card, marginTop: 16 }}>
      <div style={styles.cardHead}>
        <span style={styles.cardTitle}>{catMeta.label} — Options & Features (Edit / Change / Delete / Save)</span>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onSaveList(items);
              alert("✅ కేటగిరీ సెట్టింగ్స్ సేవ్ & సింక్ అయ్యాయి!");
            } finally {
              setBusy(false);
            }
          }}
          style={styles.btnGreen}
        >
          💾 Save Category
        </button>
      </div>

      <form onSubmit={addOption} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="New Option / Feature Name"
          style={{ ...styles.searchInput, flex: 1, minWidth: 200 }}
        />
        <input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="Value (e.g. 4% Vol, Auto)"
          style={{ ...styles.searchInput, width: 170 }}
        />
        <button type="submit" disabled={busy} style={styles.btnBlue}>
          + Add & Save
        </button>
      </form>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map((it, idx) => {
          const isEditing = editingId === it.id;
          return (
            <div
              key={it.id}
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 10,
                border: "1.5px solid #cbd5e1",
                background: it.enabled !== false ? "#f8fafc" : "#f1f5f9",
              }}
            >
              {isEditing ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, flex: 1 }}>
                  <input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    style={{ ...styles.searchInput, flex: 1, minWidth: 200 }}
                  />
                  <input
                    value={draftValue}
                    onChange={(e) => setDraftValue(e.target.value)}
                    style={{ ...styles.searchInput, width: 150 }}
                  />
                  <button type="button" disabled={busy} onClick={() => commitEdit(it.id)} style={styles.btnGreen}>
                    💾 Save
                  </button>
                  <button type="button" onClick={() => setEditingId(null)} style={styles.btnLight}>
                    Cancel
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <span style={{ color: "#1d4ed8", fontWeight: 900 }}>#{idx + 1} </span>
                    <span style={{ fontWeight: 900, color: "#0f172a" }}>{it.title}</span>
                    <span style={{ marginLeft: 10, fontSize: 11.5, fontWeight: 900, color: "#2563eb" }}>
                      [{it.value || "Active"}]
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button type="button" disabled={busy} onClick={() => startEdit(it)} style={styles.btnBlue}>
                      ✏️ Edit
                    </button>
                    <button type="button" disabled={busy} onClick={() => changeToggle(it.id)} style={styles.btnSlate}>
                      🔄 Change ({it.enabled !== false ? "ON" : "OFF"})
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteOption(it.id)}
                      style={{ ...styles.btnBlue, background: "#dc2626" }}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DashboardView({ data, stats, setPage, reload }) {
  const recentAds = (data.ads || []).slice(0, 5);
  const areas = data.areas || [];
  const areaMap = new Map(areas.map((a) => [String(a.id), a.name]));
  const onlinePct = stats.totalScreens > 0 ? Math.round((stats.onlineCount / stats.totalScreens) * 100) : 0;

  async function quickDeleteAd(adId) {
    if (!window.confirm("ఈ Advertisement ను తొలగించాలా?")) return;
    const next = (data.ads || []).filter((a) => String(a.id) !== String(adId));
    await api("/ads", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function quickEditAd(ad) {
    const nextTitle = window.prompt("Ad Title మార్చండి:", ad.name || ad.ad_title || "");
    if (nextTitle === null || !nextTitle.trim()) return;
    const next = (data.ads || []).map((a) =>
      String(a.id) === String(ad.id) ? { ...a, name: nextTitle.trim(), ad_title: nextTitle.trim() } : a
    );
    await api("/ads", { method: "PUT", body: JSON.stringify(next) });
    await reload();
    alert("✅ Ad Title సేవ్ అయింది!");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={styles.kpiGrid5}>
        <div style={{ ...styles.kpiCard, background: "linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)" }}>
          <div style={styles.kpiIconBox}>📺</div>
          <div>
            <div style={styles.kpiLabel}>Total TV Screens</div>
            <div style={styles.kpiValue}>{stats.totalScreens}</div>
            <div style={styles.kpiSub}>
              ( {stats.onlineCount} Online | {stats.offlineCount} Offline )
            </div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, background: "linear-gradient(135deg, #059669 0%, #10b981 100%)" }}>
          <div style={styles.kpiIconBox}>▶️</div>
          <div>
            <div style={styles.kpiLabel}>Total Ads</div>
            <div style={styles.kpiValue}>{stats.totalAds}</div>
            <div style={styles.kpiSub}>
              ( Active: {stats.activeAds} | Inactive: {stats.inactiveAds} )
            </div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, background: "linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)" }}>
          <div style={styles.kpiIconBox}>☰</div>
          <div>
            <div style={styles.kpiLabel}>Total Playlists</div>
            <div style={styles.kpiValue}>{stats.totalPlaylists}</div>
            <div style={styles.kpiSub}>Active TV Loops</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, background: "linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)" }}>
          <div style={styles.kpiIconBox}>⊞</div>
          <div>
            <div style={styles.kpiLabel}>Total Categories</div>
            <div style={styles.kpiValue}>19</div>
            <div style={styles.kpiSub}>All Modules Ready</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, background: "linear-gradient(135deg, #be185d 0%, #ec4899 100%)" }}>
          <div style={styles.kpiIconBox}>👥</div>
          <div>
            <div style={styles.kpiLabel}>Total Clients</div>
            <div style={styles.kpiValue}>{stats.totalClients}</div>
            <div style={styles.kpiSub}>Advertisers & Shops</div>
          </div>
        </div>
      </div>

      <div style={styles.twoColRow}>
        <div style={styles.card}>
          <div style={styles.cardHead}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={styles.headBadgeBlue}>🖥️</span>
              <span style={styles.cardTitle}>Server Information</span>
              <span style={styles.onlineChip}>Online</span>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div style={styles.serverInfoList}>
              <div style={styles.infoRow}>
                <span style={styles.infoKey}>Server Provider :</span>
                <strong style={styles.infoVal}>☁️ Railway / Cloud Node</strong>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoKey}>Server Status :</span>
                <strong style={{ ...styles.infoVal, color: "#059669" }}>● Running</strong>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoKey}>Server Location :</span>
                <strong style={styles.infoVal}>📍 Hyderabad / US-East</strong>
              </div>
              <div style={styles.infoRow}>
                <span style={styles.infoKey}>Sync Engine :</span>
                <strong style={styles.infoVal}>⚡ Real-Time Live Sync</strong>
              </div>
            </div>

            <div style={styles.serverRackGraphic}>
              <div style={styles.rackSlot} />
              <div style={styles.rackSlot} />
              <div style={styles.rackSlot} />
              <div style={styles.rackCheck}>✓</div>
            </div>
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardHead}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={styles.headBadgeBlue}>💾</span>
              <span style={styles.cardTitle}>Media Storage</span>
            </div>
            <span style={{ fontSize: 13.5, fontWeight: 900, color: "#1e293b" }}>Total : {stats.capGB}.00 GB</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ flex: 1 }}>
              <div style={styles.progressTrack}>
                <div style={{ ...styles.progressFill, width: `${stats.usedPct}%` }} />
              </div>

              <div style={styles.storageLegendRow}>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: "#334155" }}>
                  <span style={{ color: "#10b981", fontWeight: 900 }}>●</span> Used :{" "}
                  <strong>{stats.usedGB} GB ({stats.usedPct}%)</strong>
                </span>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: "#334155" }}>
                  <span style={{ color: "#ef4444", fontWeight: 900 }}>●</span> Remaining :{" "}
                  <strong>{stats.pendingGB} GB ({stats.pendingPct}%)</strong>
                </span>
              </div>
            </div>

            <div style={styles.cloudBox}>☁️</div>
          </div>
        </div>
      </div>

      <div style={styles.quickActionsBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 900, color: "#1e3a8a", fontSize: 15.5 }}>
          <span>🚀</span>
          <span>Quick Actions</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button type="button" onClick={() => setPage("areaclient")} style={{ ...styles.qaBtn, background: "#059669" }}>
            ⬆️ Upload Ads
          </button>
          <button type="button" onClick={() => setPage("playlists")} style={{ ...styles.qaBtn, background: "#2563eb" }}>
            ☰ Add Playlist
          </button>
          <button type="button" onClick={() => setPage("screens")} style={{ ...styles.qaBtn, background: "#0284c7" }}>
            📺 Add TV Screen
          </button>
          <button type="button" onClick={() => setPage("areaclient")} style={{ ...styles.qaBtn, background: "#d97706" }}>
            👥 Area & Client
          </button>
          <button type="button" onClick={() => setPage("reports")} style={{ ...styles.qaBtn, background: "#475569" }}>
            📊 Server Report
          </button>
        </div>
      </div>

      <div style={styles.bottomGrid}>
        <div style={styles.card}>
          <div style={styles.cardHead}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: "#2563eb", fontWeight: 900 }}>▶</span>
              <span style={styles.cardTitle}>Recent Ads (Latest 5)</span>
            </div>
            <button type="button" onClick={() => setPage("areaclient")} style={styles.linkBtn}>
              View All Ads →
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.thRow}>
                  <th style={styles.th}>#</th>
                  <th style={styles.th}>Ad Title</th>
                  <th style={styles.th}>Client Name</th>
                  <th style={styles.th}>Area</th>
                  <th style={styles.th}>Duration</th>
                  <th style={styles.th}>Status</th>
                  <th style={styles.th}>Upload Date</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentAds.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 20, textAlign: "center", color: "#64748b", fontSize: 13 }}>
                      ఇంకా Ads లేవు. <b>Area & Client Name</b> నుండి కొత్త Advertisement యాడ్ చేయండి.
                    </td>
                  </tr>
                ) : (
                  recentAds.map((ad, i) => (
                    <tr key={ad.id || i} style={styles.tr}>
                      <td style={styles.td}>{i + 1}</td>
                      <td style={{ ...styles.td, fontWeight: 900, color: "#0f172a" }}>
                        {ad.name || ad.ad_title || ""}
                      </td>
                      <td style={styles.td}>{ad.clientName || ad.client_name || ad.client || ""}</td>
                      <td style={styles.td}>{ad.area_name || areaMap.get(String(ad.areaId)) || ""}</td>
                      <td style={{ ...styles.td, fontFamily: "monospace", fontWeight: 900 }}>
                        {formatHMS(ad.duration || ad.duration_seconds || 0)}
                      </td>
                      <td style={styles.td}>
                        <span style={styles.activeBadge}>
                          {ad.is_enabled === false ? "Inactive" : "Active"}
                        </span>
                      </td>
                      <td style={styles.td}>{formatDateShort(ad.createdAt || ad.upload_date)}</td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 4 }}>
                          <button type="button" onClick={() => quickEditAd(ad)} style={{ ...styles.miniActBtn, background: "#2563eb" }} title="Edit & Save">
                            ✏️
                          </button>
                          <button type="button" onClick={() => setPage("areaclient")} style={{ ...styles.miniActBtn, background: "#f59e0b" }} title="Change / Manage">
                            🔄
                          </button>
                          <button type="button" onClick={() => quickDeleteAd(ad.id)} style={{ ...styles.miniActBtn, background: "#ef4444" }} title="Delete">
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardHead}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: "#2563eb", fontWeight: 900 }}>📺</span>
              <span style={styles.cardTitle}>TV Status</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
            <div
              style={{
                width: 112,
                height: 112,
                borderRadius: "50%",
                background: `conic-gradient(#10b981 0% ${onlinePct}%, #ef4444 ${onlinePct}% 100%)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: 78,
                  height: 78,
                  borderRadius: "50%",
                  background: "#ffffff",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span style={{ fontSize: 21, fontWeight: 900, color: "#0f172a" }}>{stats.totalScreens}</span>
                <span style={{ fontSize: 11, fontWeight: 800, color: "#64748b" }}>TVs</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, fontWeight: 800, flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><b style={{ color: "#10b981" }}>●</b> Online TVs</span>
                <strong>: {stats.onlineCount}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><b style={{ color: "#ef4444" }}>●</b> Offline TVs</span>
                <strong>: {stats.offlineCount}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><b style={{ color: "#3b82f6" }}>●</b> Total TVs</span>
                <strong>: {stats.totalScreens}</strong>
              </div>
            </div>
          </div>

          <div style={styles.smoothBanner}>✓ All systems are running smoothly.</div>
        </div>
      </div>
    </div>
  );
}

function ScreensAndLedWallsWorkspace({ data, stats, reload }) {
  const screens = data.screens || [];
  const areas = data.areas || [];
  const ads = data.ads || [];
  const playlists = data.playlists || [];
  const areaById = new Map(areas.map((a) => [String(a.id), a]));
  const playlistById = new Map(playlists.map((p) => [String(p.id), p]));

  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("ALL");
  const [clientFilter, setClientFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [selectedIds, setSelectedIds] = useState([]);
  const [activeDeviceId, setActiveDeviceId] = useState(screens[0]?.id || "");
  const [inspectorTab, setInspectorTab] = useState("Overview");
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [addForm, setAddForm] = useState({
    name: "",
    shortCode: "",
    type: "Android TV",
    areaName: "",
    clientName: "",
    resolution: '55" (1920 x 1080)',
    playlistId: playlists[0]?.id || "",
    volume: 4,
  });

  useEffect(() => {
    if (!activeDeviceId && screens[0]?.id) {
      setActiveDeviceId(screens[0].id);
    }
  }, [screens, activeDeviceId]);

  const filteredDevices = useMemo(() => {
    return screens.filter((sc) => {
      const ar = areaById.get(String(sc.areaId)) || {};
      const areaLabel = ar.name || sc.area_name || sc.group || "";
      const devType = sc.screenType || sc.type || (/led/i.test(sc.name || "") ? "LED Wall" : "Android TV");

      if (areaFilter !== "ALL" && areaLabel !== areaFilter) return false;
      if (clientFilter !== "ALL" && String(sc.clientName || "") !== clientFilter) return false;
      if (typeFilter !== "ALL" && devType !== typeFilter) return false;
      if (statusFilter !== "ALL" && String(sc.status || "offline").toLowerCase() !== statusFilter.toLowerCase()) return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${sc.name || ""} ${sc.shortCode || ""} ${areaLabel} ${sc.clientName || ""} ${devType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [screens, areaFilter, clientFilter, typeFilter, statusFilter, search, areaById]);

  const selectedDevice =
    filteredDevices.find((d) => String(d.id) === String(activeDeviceId)) ||
    screens.find((d) => String(d.id) === String(activeDeviceId)) ||
    filteredDevices[0] ||
    screens[0] ||
    null;

  const selectedDeviceArea = selectedDevice ? areaById.get(String(selectedDevice.areaId)) || {} : {};
  const selectedDevicePlaylist = selectedDevice ? playlistById.get(String(selectedDevice.playlistId)) : null;

  const onlinePct = stats.totalScreens > 0 ? Math.round((stats.onlineCount / stats.totalScreens) * 100) : 0;
  const offlinePct = stats.totalScreens > 0 ? Math.max(0, 100 - onlinePct) : 0;

  async function sendDeviceCommand(command, payload = {}, targetScreenId = null) {
    const idToUse = targetScreenId || selectedDevice?.id || "ALL";
    await api(`/screens/${encodeURIComponent(idToUse)}/command`, {
      method: "POST",
      body: JSON.stringify({ command, payload }),
    });
    await reload();
  }

  async function handleAddDevice(e) {
    e.preventDefault();
    if (!addForm.name.trim()) return alert("Device Name ఇవ్వండి.");

    let areaId = "";
    if (addForm.areaName.trim()) {
      const found = areas.find((a) => String(a.name).toLowerCase() === addForm.areaName.trim().toLowerCase());
      if (found) areaId = found.id;
      else {
        areaId = `area_${Date.now()}`;
        await api("/areas", { method: "PUT", body: JSON.stringify([...areas, { id: areaId, name: addForm.areaName.trim(), active: true }]) });
      }
    }

    const newDev = {
      id: `tv_${Date.now()}`,
      shortCode: addForm.shortCode.trim() || `TFT${1001 + screens.length}`,
      name: addForm.name.trim(),
      screenType: addForm.type,
      areaId,
      area_name: addForm.areaName.trim(),
      clientName: addForm.clientName.trim(),
      resolution: addForm.resolution,
      playlistId: addForm.playlistId || null,
      volume: Number(addForm.volume ?? 4),
      orientation: "landscape",
      fitMode: "fill",
      status: "online",
      lastSeen: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    await api("/screens", { method: "PUT", body: JSON.stringify([...screens, newDev]) });
    setActiveDeviceId(newDev.id);
    setShowAddModal(false);
    setAddForm({
      name: "",
      shortCode: "",
      type: "Android TV",
      areaName: "",
      clientName: "",
      resolution: '55" (1920 x 1080)',
      playlistId: playlists[0]?.id || "",
      volume: 4,
    });
    await reload();
    alert("✅ Device సేవ్ అయింది!");
  }

  async function saveEditedDevice(e) {
    e.preventDefault();
    if (!editingDevice) return;
    const next = screens.map((s) =>
      String(s.id) === String(editingDevice.id)
        ? {
            ...s,
            name: editingDevice.name.trim(),
            shortCode: editingDevice.shortCode.trim(),
            screenType: editingDevice.screenType,
            area_name: editingDevice.areaName.trim(),
            clientName: editingDevice.clientName.trim(),
            volume: Math.max(0, Math.min(100, Number(editingDevice.volume ?? 4))),
          }
        : s
    );
    await api("/screens", { method: "PUT", body: JSON.stringify(next) });
    setEditingDevice(null);
    await reload();
    alert("✅ Device మార్పులు సేవ్ అయ్యాయి!");
  }

  async function bulkAssignPlaylist() {
    if (!selectedIds.length) return alert("ముందుగా Devices సెలెక్ట్ చేయండి.");
    if (!playlists.length) return alert("ముందుగా Playlist క్రియేట్ చేయండి.");
    const plId = playlists[0].id;
    const setIds = new Set(selectedIds.map(String));
    const next = screens.map((s) => (setIds.has(String(s.id)) ? { ...s, playlistId: plId } : s));
    await api("/screens", { method: "PUT", body: JSON.stringify(next) });
    await reload();
    alert(`✅ ${selectedIds.length} Devices కు "${playlists[0].name}" Assign అయింది!`);
  }

  async function bulkDeleteDevices() {
    if (!selectedIds.length) return alert("ముందుగా Devices సెలెక్ట్ చేయండి.");
    if (!window.confirm(`${selectedIds.length} Devices డిలీట్ చేయాలా?`)) return;
    const setIds = new Set(selectedIds.map(String));
    const next = screens.filter((s) => !setIds.has(String(s.id)));
    await api("/screens", { method: "PUT", body: JSON.stringify(next) });
    setSelectedIds([]);
    await reload();
  }

  function exportDevicesCsv() {
    const rows = [
      ["Device Name", "Device Code", "Type", "Area", "Client", "Status", "Playlist", "Volume"],
      ...filteredDevices.map((d) => {
        const ar = areaById.get(String(d.areaId)) || {};
        const pl = playlistById.get(String(d.playlistId));
        return [
          d.name || "",
          d.shortCode || "",
          d.screenType || d.type || "Android TV",
          ar.name || d.area_name || "",
          d.clientName || "",
          d.status || "offline",
          pl?.name || "",
          `${d.volume ?? 4}%`,
        ];
      }),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "TFT_TV_Screens_LED_Walls.csv";
    a.click();
  }

  const uniqueAreaNames = Array.from(
    new Set(screens.map((s) => areaById.get(String(s.areaId))?.name || s.area_name).filter(Boolean))
  );
  const uniqueClientNames = Array.from(new Set(screens.map((s) => s.clientName).filter(Boolean)));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={styles.kpiGrid6}>
        <div style={{ ...styles.kpiSmall, background: "linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)" }}>
          <div style={styles.smallKpiLabel}>Total Devices</div>
          <div style={styles.smallKpiVal}>{stats.totalScreens}</div>
          <div style={styles.kpiSub}>(TVs + LED Walls)</div>
        </div>

        <div style={{ ...styles.kpiSmall, background: "linear-gradient(135deg, #059669 0%, #10b981 100%)" }}>
          <div style={styles.smallKpiLabel}>Online Devices</div>
          <div style={styles.smallKpiVal}>{stats.onlineCount}</div>
          <div style={styles.kpiSub}>({onlinePct}.00%)</div>
        </div>

        <div style={{ ...styles.kpiSmall, background: "linear-gradient(135deg, #e11d48 0%, #f43f5e 100%)" }}>
          <div style={styles.smallKpiLabel}>Offline Devices</div>
          <div style={styles.smallKpiVal}>{stats.offlineCount}</div>
          <div style={styles.kpiSub}>({offlinePct}.00%)</div>
        </div>

        <div style={{ ...styles.kpiSmall, background: "linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)" }}>
          <div style={styles.smallKpiLabel}>LED Walls</div>
          <div style={styles.smallKpiVal}>{stats.ledWallsCount}</div>
          <div style={styles.kpiSub}>(Large Displays)</div>
        </div>

        <div style={{ ...styles.kpiSmall, background: "linear-gradient(135deg, #d97706 0%, #f59e0b 100%)" }}>
          <div style={styles.smallKpiLabel}>Active Playlists</div>
          <div style={styles.smallKpiVal}>{stats.activePlaylists}</div>
          <div style={styles.kpiSub}>Synced Loops</div>
        </div>

        <div style={{ ...styles.kpiSmall, background: "linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)" }}>
          <div style={styles.smallKpiLabel}>Total Ads</div>
          <div style={styles.smallKpiVal}>{stats.totalAds}</div>
          <div style={styles.kpiSub}>Media Library</div>
        </div>
      </div>

      <div style={styles.screensMidRow}>
        <div style={styles.card}>
          <div style={styles.cardHead}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={styles.headBadgeBlue}>📺</span>
              <span style={styles.cardTitle}>Device Status Overview</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div
              style={{
                width: 112,
                height: 112,
                borderRadius: "50%",
                background: `conic-gradient(#10b981 0% ${onlinePct}%, #ef4444 ${onlinePct}% 100%)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: 78,
                  height: 78,
                  borderRadius: "50%",
                  background: "#ffffff",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span style={{ fontSize: 19, fontWeight: 900, color: "#0f172a" }}>{stats.totalScreens}</span>
                <span style={{ fontSize: 10.5, color: "#64748b", fontWeight: 800 }}>Devices</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 7, fontSize: 12.5, fontWeight: 800, flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><b style={{ color: "#10b981" }}>●</b> Online</span>
                <strong>: {stats.onlineCount} ({onlinePct}%)</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><b style={{ color: "#ef4444" }}>●</b> Offline</span>
                <strong>: {stats.offlineCount} ({offlinePct}%)</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><b style={{ color: "#3b82f6" }}>●</b> Sync</span>
                <strong>: Live (4s)</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><b style={{ color: "#f59e0b" }}>●</b> Default Vol</span>
                <strong>: {data.brandSettings?.masterVolume ?? 4}%</strong>
              </div>
            </div>
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardHead}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={styles.headBadgeBlue}>⚡</span>
              <span style={styles.cardTitle}>Quick Actions</span>
            </div>
          </div>

          <div style={styles.quickGrid8}>
            <button type="button" onClick={() => setShowAddModal(true)} style={styles.tileBtn}>
              <span style={{ color: "#2563eb", fontSize: 17, fontWeight: 900 }}>+</span>
              <span>Add Device</span>
            </button>
            <button type="button" onClick={() => reload()} style={styles.tileBtn}>
              <span style={{ color: "#059669", fontSize: 15, fontWeight: 900 }}>↻</span>
              <span>Sync All</span>
            </button>
            <button type="button" onClick={bulkAssignPlaylist} style={styles.tileBtn}>
              <span style={{ color: "#2563eb", fontSize: 15, fontWeight: 900 }}>▶</span>
              <span>Assign Playlist</span>
            </button>
            <button type="button" onClick={() => sendDeviceCommand("RELOAD_APP")} style={styles.tileBtn}>
              <span style={{ color: "#0284c7", fontSize: 15, fontWeight: 900 }}>↻</span>
              <span>Restart Player</span>
            </button>
            <button type="button" onClick={() => sendDeviceCommand("RELOAD_APP")} style={styles.tileBtn}>
              <span style={{ color: "#10b981", fontSize: 15, fontWeight: 900 }}>⬆️</span>
              <span>Update Player</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await api("/set-volume", { method: "POST", body: JSON.stringify({ target: "ALL", volume: 4 }) });
                await reload();
                alert("🔊 Volume 4% Set!");
              }}
              style={styles.tileBtn}
            >
              <span style={{ color: "#f59e0b", fontSize: 15, fontWeight: 900 }}>🔊</span>
              <span>Set Volume 4%</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedDevice) {
                  window.open(`${getOrigin()}/tv/${selectedDevice.shortCode || 1}`, "_blank", "noopener,noreferrer");
                }
              }}
              style={styles.tileBtn}
            >
              <span style={{ color: "#2563eb", fontSize: 15, fontWeight: 900 }}>📷</span>
              <span>Open TV</span>
            </button>
            <button type="button" onClick={() => sendDeviceCommand("CLEAR_CACHE")} style={styles.tileBtn}>
              <span style={{ color: "#ef4444", fontSize: 15, fontWeight: 900 }}>🗑️</span>
              <span>Clear Cache</span>
            </button>
          </div>

          <div style={{ fontSize: 12.5, fontWeight: 900, color: "#1e293b", margin: "12px 0 8px" }}>
            ◎ Advanced Features
          </div>
          <div style={styles.quickGrid6}>
            <button type="button" onClick={() => setStatusFilter("ALL")} style={styles.advTileBtn}>
              📍 Device Map
            </button>
            <button type="button" onClick={() => setStatusFilter("online")} style={styles.advTileBtn}>
              🖥️ Live Monitor
            </button>
            <button type="button" onClick={() => setStatusFilter("offline")} style={styles.advTileBtn}>
              🔔 Auto Alerts
            </button>
            <button type="button" onClick={exportDevicesCsv} style={styles.advTileBtn}>
              ☑️ Playback Proof
            </button>
            <button type="button" onClick={bulkAssignPlaylist} style={styles.advTileBtn}>
              ⊞ Multi-Screen
            </button>
            <button
              type="button"
              onClick={() => {
                const off = !(data.brandSettings?.emergencyActive);
                api("/system-settings", {
                  method: "PUT",
                  body: JSON.stringify({ emergencyActive: off, emergencyTitle: off ? "🚨 Urgent Broadcast Alert" : "" }),
                }).then(() => reload());
              }}
              style={styles.advTileBtn}
            >
              📢 Emergency
            </button>
          </div>
        </div>
      </div>

      <div style={styles.screensBottomSplit}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
          <div style={styles.card}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="🔍 Search by TV Name, Device Code or Client..."
                style={{ ...styles.searchInput, flex: 1, minWidth: 200 }}
              />
              <select value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} style={styles.filterSel}>
                <option value="ALL">All Areas</option>
                {uniqueAreaNames.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} style={styles.filterSel}>
                <option value="ALL">All Clients</option>
                {uniqueClientNames.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={styles.filterSel}>
                <option value="ALL">All Types</option>
                <option value="Android TV">Android TV</option>
                <option value="Smart TV">Smart TV</option>
                <option value="LED Wall">LED Wall</option>
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={styles.filterSel}>
                <option value="ALL">All Status</option>
                <option value="online">Online</option>
                <option value="offline">Offline</option>
              </select>
              <button type="button" onClick={exportDevicesCsv} style={styles.btnBlue}>
                ⬇️ Export
              </button>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.thRow}>
                    <th style={styles.th}>Sel</th>
                    <th style={styles.th}>#</th>
                    <th style={styles.th}>Device Name</th>
                    <th style={styles.th}>Device Code</th>
                    <th style={styles.th}>Type</th>
                    <th style={styles.th}>Area / Location</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Current Playing</th>
                    <th style={styles.th}>Last Sync</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDevices.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ padding: 20, textAlign: "center", color: "#64748b", fontSize: 13 }}>
                        Devices లేవు. <b>+ Add Device</b> క్లిక్ చేసి TV లేదా LED Wall యాడ్ చేయండి.
                      </td>
                    </tr>
                  ) : (
                    filteredDevices.map((dev, idx) => {
                      const ar = areaById.get(String(dev.areaId)) || {};
                      const pl = playlistById.get(String(dev.playlistId));
                      const firstAd = pl?.adIds?.[0] ? ads.find((a) => String(a.id) === String(pl.adIds[0])) : ads[0];
                      const devType = dev.screenType || dev.type || (/led/i.test(dev.name || "") ? "LED Wall" : "Android TV");
                      const isOnline = dev.status === "online";
                      const isChecked = selectedIds.includes(String(dev.id));
                      const isRowActive = selectedDevice && String(selectedDevice.id) === String(dev.id);

                      return (
                        <tr
                          key={dev.id}
                          onClick={() => setActiveDeviceId(dev.id)}
                          style={{
                            ...styles.tr,
                            cursor: "pointer",
                            background: isRowActive ? "#eff6ff" : "#ffffff",
                          }}
                        >
                          <td style={styles.td} onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedIds([...selectedIds, String(dev.id)]);
                                else setSelectedIds(selectedIds.filter((x) => x !== String(dev.id)));
                              }}
                            />
                          </td>
                          <td style={styles.td}>{idx + 1}</td>
                          <td style={{ ...styles.td, fontWeight: 900, color: "#0f172a" }}>📺 {dev.name}</td>
                          <td style={styles.td}>
                            <span style={styles.codePill}>{dev.shortCode || `TFT${1001 + idx}`}</span>
                          </td>
                          <td style={styles.td}>{devType}</td>
                          <td style={styles.td}>{ar.name || dev.area_name || ""}</td>
                          <td style={styles.td}>
                            <span
                              style={{
                                ...styles.statusDotPill,
                                background: isOnline ? "#dcfce7" : "#ffe4e6",
                                color: isOnline ? "#15803d" : "#be123c",
                              }}
                            >
                              ● {isOnline ? "Online" : "Offline"}
                            </span>
                          </td>
                          <td style={styles.td}>
                            {firstAd ? (
                              <span style={styles.playingChip}>▶ {firstAd.name || firstAd.ad_title}</span>
                            ) : (
                              <span style={{ color: "#94a3b8" }}>--</span>
                            )}
                          </td>
                          <td style={styles.td}>{dev.lastSeen ? "Synced" : "--"}</td>
                          <td style={styles.td} onClick={(e) => e.stopPropagation()}>
                            <div style={{ display: "flex", gap: 4 }}>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingDevice({
                                    id: dev.id,
                                    name: dev.name || "",
                                    shortCode: dev.shortCode || "",
                                    screenType: devType,
                                    areaName: ar.name || dev.area_name || "",
                                    clientName: dev.clientName || "",
                                    volume: dev.volume ?? 4,
                                  })
                                }
                                style={{ ...styles.miniActBtn, background: "#2563eb" }}
                                title="Edit & Save"
                              >
                                ✏️
                              </button>
                              <button
                                type="button"
                                onClick={() => window.open(`${getOrigin()}/tv/${dev.shortCode || idx + 1}`, "_blank", "noopener,noreferrer")}
                                style={{ ...styles.miniActBtn, background: "#10b981" }}
                                title="Play"
                              >
                                ▶
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm(`"${dev.name}" డిలీట్ చేయాలా?`)) return;
                                  const next = screens.filter((s) => String(s.id) !== String(dev.id));
                                  await api("/screens", { method: "PUT", body: JSON.stringify(next) });
                                  await reload();
                                }}
                                style={{ ...styles.miniActBtn, background: "#ef4444" }}
                                title="Delete"
                              >
                                🗑️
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

            <div style={styles.bulkBar}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <button
                  type="button"
                  onClick={() => setSelectedIds(filteredDevices.map((d) => String(d.id)))}
                  style={styles.btnLight}
                >
                  ☐ Select All
                </button>
                <span style={{ fontSize: 12.5, fontWeight: 900, color: "#475569" }}>Bulk Actions:</span>
                <button type="button" onClick={bulkAssignPlaylist} style={{ ...styles.qaBtn, background: "#10b981", padding: "6px 12px" }}>
                  ▶ Assign Playlist
                </button>
                <button type="button" onClick={() => sendDeviceCommand("RELOAD_APP")} style={{ ...styles.qaBtn, background: "#2563eb", padding: "6px 12px" }}>
                  ↻ Restart
                </button>
                <button type="button" onClick={() => sendDeviceCommand("RELOAD_APP")} style={{ ...styles.qaBtn, background: "#7c3aed", padding: "6px 12px" }}>
                  ⬆️ Update Player
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await api("/set-volume", { method: "POST", body: JSON.stringify({ target: "ALL", volume: 4 }) });
                    await reload();
                  }}
                  style={{ ...styles.qaBtn, background: "#d97706", padding: "6px 12px" }}
                >
                  🔊 Set Volume (4%)
                </button>
                <button type="button" onClick={bulkDeleteDevices} style={{ ...styles.qaBtn, background: "#ef4444", padding: "6px 12px" }}>
                  🗑️ Delete
                </button>
              </div>

              <div style={{ fontSize: 12.5, fontWeight: 900, color: "#334155" }}>
                Selected: <b>{selectedIds.length}</b>
              </div>
            </div>
          </div>
        </div>

        <div style={styles.rightFormCard}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <strong style={{ fontSize: 15, fontWeight: 900, color: "#0f172a" }}>
              {selectedDevice ? `${selectedDevice.name} (${selectedDevice.shortCode || "TFT1001"})` : "Device Inspector"}
            </strong>
            <span style={styles.onlineChip}>
              {selectedDevice?.status === "online" ? "Online" : "Ready"}
            </span>
          </div>

          <div style={styles.inspectorTopBox}>
            <div style={styles.playerPreviewScreen}>
              <div style={{ fontSize: 11, fontWeight: 900, color: "#fde047" }}>▶ TFT ADS PLAYER</div>
              <div style={{ fontSize: 10.5, fontWeight: 900, color: "#e2e8f0", marginTop: 4 }}>
                Vol: {selectedDevice?.volume ?? 4}%
              </div>
            </div>

            <div style={{ fontSize: 11.5, fontWeight: 800, lineHeight: 1.55, color: "#334155", flex: 1 }}>
              <div><b>Type</b> : {selectedDevice?.screenType || selectedDevice?.type || "Android TV"}</div>
              <div><b>Area</b> : {selectedDeviceArea.name || selectedDevice?.area_name || "--"}</div>
              <div><b>Client</b> : {selectedDevice?.clientName || "--"}</div>
              <div><b>Screen</b> : {selectedDevice?.resolution || '55" (1920 x 1080)'}</div>
            </div>
          </div>

          <div style={styles.inspectorTabs}>
            {["Overview", "Playback", "Storage", "Remote"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setInspectorTab(t)}
                style={{
                  ...styles.inspTabBtn,
                  ...(inspectorTab === t ? styles.inspTabBtnActive : {}),
                }}
              >
                {t}
              </button>
            ))}
          </div>

          {inspectorTab === "Overview" && (
            <div style={{ fontSize: 12, fontWeight: 800, display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
              <div style={styles.inspMetaRow}>
                <span>Total Ads</span>
                <strong>: {ads.length}</strong>
              </div>
              <div style={styles.inspMetaRow}>
                <span>Current Playlist</span>
                <strong>: {selectedDevicePlaylist?.name || "Main Playlist"}</strong>
              </div>
              <div style={styles.inspMetaRow}>
                <span>Audio Volume</span>
                <strong>: {selectedDevice?.volume ?? 4}%</strong>
              </div>
              <div style={styles.inspMetaRow}>
                <span>Last Sync</span>
                <strong>: Live Sync Active</strong>
              </div>
            </div>
          )}

          {inspectorTab === "Playback" && (
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 12, color: "#334155" }}>
              <div>• Assigned Playlist: <b>{selectedDevicePlaylist?.name || "Default Loop"}</b></div>
              <div>• Total Plays Logged: <b>{(data.playback || []).length}</b></div>
            </div>
          )}

          {inspectorTab === "Storage" && (
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 12, color: "#334155" }}>
              <div>• Media Used: <b>{stats.usedGB} GB / {stats.capGB}.00 GB</b></div>
              <div>• Offline Cache: <b>Enabled</b></div>
            </div>
          )}

          {inspectorTab === "Remote" && (
            <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 12, color: "#334155" }}>
              <div>• Screen Power: <b>{selectedDevice?.screenPower === "off" ? "OFF" : "ON"}</b></div>
              <div>• Player URL: <b>{`${getOrigin()}/tv/${selectedDevice?.shortCode || 1}`}</b></div>
            </div>
          )}

          <div style={{ fontSize: 12.5, fontWeight: 900, color: "#1e293b", marginBottom: 8 }}>
            ◎ Remote Control
          </div>
          <div style={styles.remoteGrid3}>
            <button
              type="button"
              onClick={() => sendDeviceCommand("RELOAD_APP")}
              style={{ ...styles.remBtn, background: "#059669" }}
            >
              ↻ Restart Player
            </button>
            <button
              type="button"
              onClick={() => reload()}
              style={{ ...styles.remBtn, background: "#2563eb" }}
            >
              ↻ Sync Now
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!selectedDevice || !playlists.length) return;
                const next = screens.map((s) =>
                  String(s.id) === String(selectedDevice.id) ? { ...s, playlistId: playlists[0].id } : s
                );
                await api("/screens", { method: "PUT", body: JSON.stringify(next) });
                await reload();
              }}
              style={{ ...styles.remBtn, background: "#d97706" }}
            >
              ☰ Change Playlist
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!selectedDevice) return;
                await api("/set-volume", {
                  method: "POST",
                  body: JSON.stringify({ target: "SCREEN", screenId: selectedDevice.id, volume: 4 }),
                });
                await reload();
              }}
              style={{ ...styles.remBtn, background: "#0284c7" }}
            >
              🔊 Set Volume 4%
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedDevice) {
                  window.open(`${getOrigin()}/tv/${selectedDevice.shortCode || 1}`, "_blank", "noopener,noreferrer");
                }
              }}
              style={{ ...styles.remBtn, background: "#f59e0b" }}
            >
              📷 Open Player
            </button>
            <button
              type="button"
              onClick={() => sendDeviceCommand("CLEAR_CACHE")}
              style={{ ...styles.remBtn, background: "#e11d48" }}
            >
              🗑️ Clear Cache
            </button>
            <button
              type="button"
              onClick={() => sendDeviceCommand("RELOAD_APP")}
              style={{ ...styles.remBtn, background: "#4f46e5" }}
            >
              ⬆️ Update Player
            </button>
            <button
              type="button"
              onClick={() => {
                const nextCmd = selectedDevice?.screenPower === "off" ? "SCREEN_ON" : "SCREEN_OFF";
                sendDeviceCommand(nextCmd);
              }}
              style={{ ...styles.remBtn, background: "#dc2626" }}
            >
              ⏻ Screen On/Off
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              style={{ ...styles.remBtn, background: "#475569" }}
            >
              ••• More...
            </button>
          </div>
        </div>
      </div>

      {editingDevice && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={saveEditedDevice} style={styles.modalCard}>
            <h3 style={{ margin: "0 0 12px", fontWeight: 900 }}>✏️ Edit Device & Save</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <input
                placeholder="Device Name"
                value={editingDevice.name}
                onChange={(e) => setEditingDevice({ ...editingDevice, name: e.target.value })}
                style={styles.formInput}
                required
              />
              <input
                placeholder="Device Code"
                value={editingDevice.shortCode}
                onChange={(e) => setEditingDevice({ ...editingDevice, shortCode: e.target.value })}
                style={styles.formInput}
              />
              <select
                value={editingDevice.screenType}
                onChange={(e) => setEditingDevice({ ...editingDevice, screenType: e.target.value })}
                style={styles.formInput}
              >
                <option value="Android TV">Android TV</option>
                <option value="Smart TV">Smart TV</option>
                <option value="LED Wall">LED Wall</option>
              </select>
              <input
                placeholder="Area Name"
                value={editingDevice.areaName}
                onChange={(e) => setEditingDevice({ ...editingDevice, areaName: e.target.value })}
                style={styles.formInput}
              />
              <input
                placeholder="Client Name"
                value={editingDevice.clientName}
                onChange={(e) => setEditingDevice({ ...editingDevice, clientName: e.target.value })}
                style={styles.formInput}
              />
              <input
                type="number"
                min="0"
                max="100"
                placeholder="Volume %"
                value={editingDevice.volume}
                onChange={(e) => setEditingDevice({ ...editingDevice, volume: e.target.value })}
                style={styles.formInput}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setEditingDevice(null)} style={styles.btnLight}>
                Cancel
              </button>
              <button type="submit" style={styles.btnGreen}>
                💾 Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddModal && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={handleAddDevice} style={styles.modalCard}>
            <h3 style={{ margin: "0 0 12px", fontWeight: 900 }}>+ Add New TV Screen / LED Wall</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <input
                placeholder="Device Name (e.g. Pandu TV)"
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                style={styles.formInput}
                required
              />
              <input
                placeholder="Device Code (e.g. TFT1001)"
                value={addForm.shortCode}
                onChange={(e) => setAddForm({ ...addForm, shortCode: e.target.value })}
                style={styles.formInput}
              />
              <select
                value={addForm.type}
                onChange={(e) => setAddForm({ ...addForm, type: e.target.value })}
                style={styles.formInput}
              >
                <option value="Android TV">Android TV</option>
                <option value="Smart TV">Smart TV</option>
                <option value="LED Wall">LED Wall</option>
              </select>
              <input
                placeholder="Area / Location"
                value={addForm.areaName}
                onChange={(e) => setAddForm({ ...addForm, areaName: e.target.value })}
                style={styles.formInput}
              />
              <input
                placeholder="Client Name"
                value={addForm.clientName}
                onChange={(e) => setAddForm({ ...addForm, clientName: e.target.value })}
                style={styles.formInput}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setShowAddModal(false)} style={styles.btnLight}>
                Cancel
              </button>
              <button type="submit" style={styles.btnGreen}>
                Save Device
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function AreaClientWorkspace({ data, stats, reload }) {
  const [search, setSearch] = useState("");
  const [selectedTvId, setSelectedTvId] = useState(data.screens?.[0]?.id || "");
  const [showAddTvModal, setShowAddTvModal] = useState(false);
  const [tvForm, setTvForm] = useState({ name: "", areaName: "", city: "", state: "", shortCode: "" });

  const [manualArea, setManualArea] = useState("");
  const [manualCity, setManualCity] = useState("");
  const [manualState, setManualState] = useState("");

  const [previewLocalUrl, setPreviewLocalUrl] = useState("");
  const [previewIsVideo, setPreviewIsVideo] = useState(false);

  const [editingAd, setEditingAd] = useState(null);
  const [editPreviewUrl, setEditPreviewUrl] = useState("");
  const [editPreviewIsVideo, setEditPreviewIsVideo] = useState(false);

  const [adForm, setAdForm] = useState({
    adTitle: "",
    clientName: "",
    socialUrl: "",
    audioVolume: 4,
    totalAmount: 0,
    paidAmount: 0,
    addDate: new Date().toISOString().slice(0, 10),
    expiryDate: "",
    schedule: "None (Default)",
    hours: 0,
    minutes: 0,
    seconds: 15,
    file: null,
    replaceExisting: false,
    saveAnother: false,
  });
  const [savingAd, setSavingAd] = useState(false);
  const [selectedRowIds, setSelectedRowIds] = useState([]);

  const screens = data.screens || [];
  const areas = data.areas || [];
  const ads = data.ads || [];
  const areaById = new Map(areas.map((a) => [String(a.id), a]));

  const activeTv = screens.find((s) => String(s.id) === String(selectedTvId)) || screens[0] || null;
  const activeArea = activeTv ? areaById.get(String(activeTv.areaId)) || {} : {};

  useEffect(() => {
    if (activeTv) {
      setManualArea(activeArea.name || activeTv.area_name || "");
      setManualCity(activeArea.city || activeTv.city || "");
      setManualState(activeArea.state || activeTv.state || "");
    }
  }, [activeTv?.id]);

  const filteredScreens = screens.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const ar = areaById.get(String(s.areaId)) || {};
    return (
      String(s.name || "").toLowerCase().includes(q) ||
      String(ar.name || s.area_name || "").toLowerCase().includes(q) ||
      String(ar.city || s.city || "").toLowerCase().includes(q) ||
      String(s.clientName || "").toLowerCase().includes(q)
    );
  });

  const tvAds = activeTv
    ? ads.filter((a) => !a.tv_id || String(a.tv_id) === String(activeTv.id))
    : ads;

  const pendingAmount = Math.max(0, Number(adForm.totalAmount || 0) - Number(adForm.paidAmount || 0));

  function handleChooseFile(file) {
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    const isVid = file.type.startsWith("video/") || /\\.(mp4|mov|mkv|avi|webm|3gp|m4v|wmv|flv)(\\?|$)/i.test(file.name);
    setPreviewLocalUrl(objUrl);
    setPreviewIsVideo(isVid);

    if (isVid) {
      const vidEl = document.createElement("video");
      vidEl.preload = "metadata";
      vidEl.src = objUrl;
      vidEl.onloadedmetadata = () => {
        const totalSec = Math.max(1, Math.round(vidEl.duration || 15));
        setAdForm((p) => ({
          ...p,
          file,
          adTitle: p.adTitle || file.name.replace(/\\.[^.]+$/, ""),
          hours: Math.floor(totalSec / 3600),
          minutes: Math.floor((totalSec % 3600) / 60),
          seconds: totalSec % 60,
        }));
      };
    } else {
      setAdForm((p) => ({
        ...p,
        file,
        adTitle: p.adTitle || file.name.replace(/\\.[^.]+$/, ""),
        hours: 0,
        minutes: 0,
        seconds: 10,
      }));
    }
  }

  async function createTvAndArea(e) {
    e.preventDefault();
    if (!tvForm.name.trim() || !tvForm.areaName.trim()) {
      return alert("TV Title మరియు Area Name ఇవ్వండి.");
    }
    let areaId = "";
    const existingArea = areas.find(
      (a) => String(a.name).toLowerCase() === tvForm.areaName.trim().toLowerCase()
    );
    if (existingArea) {
      areaId = existingArea.id;
    } else {
      areaId = `area_${Date.now()}`;
      await api("/areas", {
        method: "PUT",
        body: JSON.stringify([
          ...areas,
          { id: areaId, name: tvForm.areaName.trim(), city: tvForm.city.trim(), state: tvForm.state.trim(), active: true },
        ]),
      });
    }

    const newTvId = `tv_${Date.now()}`;
    const nextScreens = [
      ...screens,
      {
        id: newTvId,
        shortCode: tvForm.shortCode.trim() || String(screens.length + 1),
        name: tvForm.name.trim(),
        areaId,
        area_name: tvForm.areaName.trim(),
        city: tvForm.city.trim(),
        state: tvForm.state.trim(),
        orientation: "landscape",
        fitMode: "fill",
        volume: 4,
        status: "online",
        playlistId: data.playlists?.[0]?.id || null,
        createdAt: new Date().toISOString(),
      },
    ];
    await api("/screens", { method: "PUT", body: JSON.stringify(nextScreens) });
    setSelectedTvId(newTvId);
    setManualArea(tvForm.areaName.trim());
    setManualCity(tvForm.city.trim());
    setManualState(tvForm.state.trim());
    setShowAddTvModal(false);
    setTvForm({ name: "", areaName: "", city: "", state: "", shortCode: "" });
    await reload();
  }

  async function saveNewAdvertisement(e) {
    e.preventDefault();
    if (!adForm.adTitle.trim() || !adForm.clientName.trim()) {
      return alert("Ad Title మరియు Client Name ఇవ్వండి.");
    }
    setSavingAd(true);
    try {
      let fileUrl = adForm.socialUrl.trim();
      let fileType = fileUrl ? "social/stream" : "video/mp4";
      let fileSize = 0;

      if (adForm.file) {
        const fd = new FormData();
        fd.append("file", adForm.file);
        const up = await api("/upload", { method: "POST", body: fd });
        fileUrl = up.fileUrl;
        fileType = up.fileType || adForm.file.type || "video/mp4";
        fileSize = Number(up.fileSize || adForm.file.size || 0);
      }

      const durSec = Math.max(
        1,
        (Number(adForm.hours) || 0) * 3600 + (Number(adForm.minutes) || 0) * 60 + (Number(adForm.seconds) || 0)
      );

      const newAd = {
        id: `ad_${Date.now()}`,
        name: adForm.adTitle.trim(),
        ad_title: adForm.adTitle.trim(),
        clientName: adForm.clientName.trim(),
        client_name: adForm.clientName.trim(),
        tv_id: activeTv?.id || "",
        areaId: activeTv?.areaId || "",
        area_name: manualArea.trim(),
        city: manualCity.trim(),
        state: manualState.trim(),
        social_url: adForm.socialUrl.trim(),
        fileUrl,
        fileType,
        fileSize,
        optimized_size_bytes: fileSize,
        duration: durSec,
        duration_seconds: durSec,
        audio_volume: Number(adForm.audioVolume ?? 4),
        schedule_type: adForm.schedule,
        total_amount: Number(adForm.totalAmount || 0),
        paid_amount: Number(adForm.paidAmount || 0),
        pending_amount: pendingAmount,
        payment_status: pendingAmount <= 0 ? "Paid" : Number(adForm.paidAmount || 0) > 0 ? "Partial" : "Pending",
        add_date: adForm.addDate,
        upload_date: new Date().toISOString(),
        expiry_date: adForm.expiryDate || "",
        is_enabled: true,
        isSocial: Boolean(!adForm.file && adForm.socialUrl.trim()),
        createdAt: new Date().toISOString(),
      };

      const nextAds = [newAd, ...(data.ads || [])];
      await api("/ads", { method: "PUT", body: JSON.stringify(nextAds) });

      setPreviewLocalUrl("");
      setPreviewIsVideo(false);
      setAdForm((prev) => ({
        ...prev,
        adTitle: "",
        clientName: prev.saveAnother ? prev.clientName : "",
        socialUrl: "",
        file: null,
        hours: 0,
        minutes: 0,
        seconds: 15,
      }));
      await reload();
      alert("✅ Advertisement సేవ్ అయింది మరియు లైవ్ సింక్ అయింది!");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingAd(false);
    }
  }

  function openEditAdModal(ad) {
    const totalSec = Math.max(0, Number(ad.duration ?? ad.duration_seconds ?? 15));
    const src = resolveMediaUrl(ad.fileUrl || ad.optimized_file_url || ad.original_file_url || "");
    setEditingAd({
      ...ad,
      id: ad.id,
      adTitle: ad.name || ad.ad_title || "",
      clientName: ad.clientName || ad.client_name || "",
      areaName: ad.area_name || "",
      city: ad.city || "",
      state: ad.state || "",
      socialUrl: ad.social_url || (ad.isSocial ? ad.fileUrl : "") || "",
      audioVolume: ad.audio_volume !== undefined ? Number(ad.audio_volume) : 4,
      totalAmount: Number(ad.total_amount || 0),
      paidAmount: Number(ad.paid_amount || 0),
      addDate: (ad.add_date || "").slice(0, 10),
      uploadDate: ad.upload_date || ad.createdAt || new Date().toISOString(),
      expiryDate: (ad.expiry_date || "").slice(0, 10),
      schedule: ad.schedule_type || "None (Default)",
      hours: Math.floor(totalSec / 3600),
      minutes: Math.floor((totalSec % 3600) / 60),
      seconds: totalSec % 60,
      newFile: null,
      fileUrl: ad.fileUrl || "",
      fileType: ad.fileType || "",
      fileSize: Number(ad.fileSize || 0),
    });
    setEditPreviewUrl(src);
    setEditPreviewIsVideo(isVideoUrlOrMime(src, ad.fileType || ""));
  }

  async function saveEditedAd(e) {
    e.preventDefault();
    if (!editingAd) return;
    setSavingAd(true);
    try {
      let fileUrl = editingAd.socialUrl?.trim() ? editingAd.socialUrl.trim() : editingAd.fileUrl;
      let fileType = editingAd.fileType || "video/mp4";
      let fileSize = Number(editingAd.fileSize || 0);

      if (editingAd.newFile) {
        const fd = new FormData();
        fd.append("file", editingAd.newFile);
        const up = await api("/upload", { method: "POST", body: fd });
        fileUrl = up.fileUrl;
        fileType = up.fileType || editingAd.newFile.type || "video/mp4";
        fileSize = Number(up.fileSize || editingAd.newFile.size || 0);
      }

      const durSec = Math.max(
        1,
        (Number(editingAd.hours) || 0) * 3600 +
          (Number(editingAd.minutes) || 0) * 60 +
          (Number(editingAd.seconds) || 0)
      );
      const tot = Number(editingAd.totalAmount || 0);
      const pd = Number(editingAd.paidAmount || 0);
      const pend = Math.max(0, tot - pd);

      const updatedItem = {
        ...editingAd,
        name: editingAd.adTitle.trim(),
        ad_title: editingAd.adTitle.trim(),
        clientName: editingAd.clientName.trim(),
        client_name: editingAd.clientName.trim(),
        area_name: (editingAd.areaName || "").trim(),
        city: (editingAd.city || "").trim(),
        state: (editingAd.state || "").trim(),
        social_url: (editingAd.socialUrl || "").trim(),
        fileUrl,
        fileType,
        fileSize,
        optimized_size_bytes: fileSize,
        duration: durSec,
        duration_seconds: durSec,
        audio_volume: Number(editingAd.audioVolume ?? 4),
        schedule_type: editingAd.schedule || "None (Default)",
        total_amount: tot,
        paid_amount: pd,
        pending_amount: pend,
        payment_status: pend <= 0 ? "Paid" : pd > 0 ? "Partial" : "Pending",
        add_date: editingAd.addDate,
        expiry_date: editingAd.expiryDate,
        updatedAt: new Date().toISOString(),
      };
      delete updatedItem.newFile;

      const nextAds = (data.ads || []).map((a) => (String(a.id) === String(editingAd.id) ? updatedItem : a));
      await api("/ads", { method: "PUT", body: JSON.stringify(nextAds) });
      setEditingAd(null);
      setEditPreviewUrl("");
      await reload();
      alert("✅ Advertisement మార్పులు సేవ్ అయ్యాయి మరియు లైవ్ సింక్ అయింది!");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingAd(false);
    }
  }

  async function toggleAdRow(ad) {
    const next = (data.ads || []).map((a) =>
      String(a.id) === String(ad.id) ? { ...a, is_enabled: a.is_enabled === false ? true : false } : a
    );
    await api("/ads", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function bulkSetEnabled(enabled) {
    if (!selectedRowIds.length) return alert("ముందుగా కనీసం ఒక Ad సెలెక్ట్ చేయండి.");
    const setIds = new Set(selectedRowIds.map(String));
    const next = (data.ads || []).map((a) => (setIds.has(String(a.id)) ? { ...a, is_enabled: enabled } : a));
    await api("/ads", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  async function bulkDeleteSelected() {
    if (!selectedRowIds.length) return alert("ముందుగా కనీసం ఒక Ad సెలెక్ట్ చేయండి.");
    if (!window.confirm(`${selectedRowIds.length} Ads డిలీట్ చేయాలా?`)) return;
    const setIds = new Set(selectedRowIds.map(String));
    const next = (data.ads || []).filter((a) => !setIds.has(String(a.id)));
    await api("/ads", { method: "PUT", body: JSON.stringify(next) });
    setSelectedRowIds([]);
    await reload();
  }

  const editPending = editingAd
    ? Math.max(0, Number(editingAd.totalAmount || 0) - Number(editingAd.paidAmount || 0))
    : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={styles.kpiGrid6}>
        <div style={{ ...styles.kpiSmall, background: "#2563eb" }}>
          <div style={styles.smallKpiLabel}>Total TVs</div>
          <div style={styles.smallKpiVal}>{stats.totalScreens}</div>
        </div>
        <div style={{ ...styles.kpiSmall, background: "#059669" }}>
          <div style={styles.smallKpiLabel}>Total Ads</div>
          <div style={styles.smallKpiVal}>{stats.totalAds}</div>
        </div>
        <div style={{ ...styles.kpiSmall, background: "#d97706" }}>
          <div style={styles.smallKpiLabel}>Total Clients</div>
          <div style={styles.smallKpiVal}>{stats.totalClients}</div>
        </div>
        <div style={{ ...styles.kpiSmall, background: "#7c3aed" }}>
          <div style={styles.smallKpiLabel}>Total Amount</div>
          <div style={styles.smallKpiVal}>₹{stats.totalAmount.toLocaleString("en-IN")}</div>
        </div>
        <div style={{ ...styles.kpiSmall, background: "#16a34a" }}>
          <div style={styles.smallKpiLabel}>Paid Amount</div>
          <div style={styles.smallKpiVal}>₹{stats.paidAmount.toLocaleString("en-IN")}</div>
        </div>
        <div style={{ ...styles.kpiSmall, background: "#e11d48" }}>
          <div style={styles.smallKpiLabel}>Pending Amount</div>
          <div style={styles.smallKpiVal}>₹{stats.pendingAmount.toLocaleString("en-IN")}</div>
        </div>
      </div>

      <div style={styles.areaSplitLayout}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div style={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: "#2563eb", fontWeight: 900 }}>📍</span>
                <span style={styles.cardTitle}>Area & Client Name</span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="🔍 Search TV / Area / Client..."
                  style={styles.searchInput}
                />
                <button type="button" onClick={() => setSearch("")} style={styles.btnSlate}>
                  ▼ Filter
                </button>
                <button type="button" onClick={() => setShowAddTvModal(true)} style={styles.btnGreen}>
                  + Add TV / Area
                </button>
              </div>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.thRow}>
                    <th style={styles.th}>#</th>
                    <th style={styles.th}>TV Title</th>
                    <th style={styles.th}>Area Name</th>
                    <th style={styles.th}>City</th>
                    <th style={styles.th}>State</th>
                    <th style={styles.th}>Total Ads</th>
                    <th style={styles.th}>Active</th>
                    <th style={styles.th}>Disabled</th>
                    <th style={styles.th}>Total Amount</th>
                    <th style={styles.th}>Paid</th>
                    <th style={styles.th}>Pending</th>
                    <th style={styles.th}>Manage</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredScreens.length === 0 ? (
                    <tr>
                      <td colSpan={12} style={{ padding: 18, textAlign: "center", color: "#64748b", fontSize: 13 }}>
                        TV / Area లేదు. <b>+ Add TV / Area</b> క్లిక్ చేసి యాడ్ చేయండి.
                      </td>
                    </tr>
                  ) : (
                    filteredScreens.map((sc, idx) => {
                      const ar = areaById.get(String(sc.areaId)) || {};
                      const scAds = ads.filter((a) => !a.tv_id || String(a.tv_id) === String(sc.id));
                      const act = scAds.filter((a) => a.is_enabled !== false).length;
                      const dis = Math.max(0, scAds.length - act);
                      const totAmt = scAds.reduce((s, a) => s + Number(a.total_amount || 0), 0);
                      const pdAmt = scAds.reduce((s, a) => s + Number(a.paid_amount || 0), 0);
                      const pndAmt = Math.max(0, totAmt - pdAmt);
                      const isSelected = activeTv && String(activeTv.id) === String(sc.id);

                      return (
                        <tr
                          key={sc.id}
                          style={{
                            ...styles.tr,
                            background: isSelected ? "#eff6ff" : "#ffffff",
                          }}
                        >
                          <td style={styles.td}>{idx + 1}</td>
                          <td style={{ ...styles.td, fontWeight: 900, color: "#0f172a" }}>▶ {sc.name}</td>
                          <td style={styles.td}>{ar.name || sc.area_name || ""}</td>
                          <td style={styles.td}>{ar.city || sc.city || ""}</td>
                          <td style={styles.td}>{ar.state || sc.state || ""}</td>
                          <td style={{ ...styles.td, fontWeight: 900 }}>{scAds.length}</td>
                          <td style={{ ...styles.td, color: "#059669", fontWeight: 900 }}>{act}</td>
                          <td style={{ ...styles.td, color: "#e11d48", fontWeight: 900 }}>{dis}</td>
                          <td style={styles.td}>₹{totAmt.toLocaleString("en-IN")}</td>
                          <td style={{ ...styles.td, color: "#059669", fontWeight: 900 }}>₹{pdAmt.toLocaleString("en-IN")}</td>
                          <td style={{ ...styles.td, color: "#e11d48", fontWeight: 900 }}>₹{pndAmt.toLocaleString("en-IN")}</td>
                          <td style={styles.td}>
                            <button type="button" onClick={() => setSelectedTvId(sc.id)} style={styles.manageAdsBtn}>
                              ⚙ Manage Ads
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div style={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: "#2563eb", fontWeight: 900 }}>📺</span>
                <span style={styles.cardTitle}>
                  {activeTv ? `${activeTv.name} - Advertisement List (${tvAds.length} Ads)` : `Advertisement List (${tvAds.length} Ads)`}
                </span>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => document.getElementById("tft-ad-title-input")?.focus()}
                  style={styles.btnGreen}
                >
                  + Upload More Videos
                </button>
                <button type="button" onClick={() => bulkSetEnabled(true)} style={styles.btnSlate}>
                  Bulk Actions ⌄
                </button>
                <button type="button" onClick={() => window.print()} style={styles.btnBlue}>
                  ☰ Server Report
                </button>
              </div>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.thRow}>
                    <th style={styles.th}>Sel</th>
                    <th style={styles.th}>Thumbnail</th>
                    <th style={styles.th}>Ad Title</th>
                    <th style={styles.th}>Client / Advertiser</th>
                    <th style={styles.th}>Duration</th>
                    <th style={styles.th}>Volume</th>
                    <th style={styles.th}>Schedule</th>
                    <th style={styles.th}>Expiry Date</th>
                    <th style={styles.th}>Payment</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tvAds.length === 0 ? (
                    <tr>
                      <td colSpan={11} style={{ padding: 18, textAlign: "center", color: "#64748b", fontSize: 13 }}>
                        ఇంకా Ads లేవు. కుడివైపు ఉన్న <b>Add New Advertisement</b> నుండి యాడ్ చేయండి.
                      </td>
                    </tr>
                  ) : (
                    tvAds.map((ad, i) => {
                      const checked = selectedRowIds.includes(String(ad.id));
                      const enabled = ad.is_enabled !== false;
                      const paySt = ad.payment_status || (Number(ad.pending_amount || 0) <= 0 ? "Paid" : "Pending");
                      const thumbSrc = resolveMediaUrl(ad.fileUrl || "");

                      return (
                        <tr key={ad.id || i} style={styles.tr}>
                          <td style={styles.td}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedRowIds([...selectedRowIds, String(ad.id)]);
                                else setSelectedRowIds(selectedRowIds.filter((x) => x !== String(ad.id)));
                              }}
                            />
                          </td>
                          <td style={styles.td}>
                            <div style={styles.thumbBox}>
                              {thumbSrc && !isVideoUrlOrMime(thumbSrc, ad.fileType) ? (
                                <img src={thumbSrc} alt="" style={{ width: 24, height: 24, objectFit: "cover", borderRadius: 4 }} />
                              ) : (
                                <span>▶</span>
                              )}
                              <span style={styles.thumbTime}>
                                {String(Math.floor((ad.duration || 0) / 60)).padStart(2, "0")}:
                                {String((ad.duration || 0) % 60).padStart(2, "0")}
                              </span>
                            </div>
                          </td>
                          <td style={{ ...styles.td, fontWeight: 900, color: "#0f172a" }}>
                            {ad.name || ad.ad_title}
                          </td>
                          <td style={styles.td}>{ad.clientName || ad.client_name || ""}</td>
                          <td style={{ ...styles.td, fontFamily: "monospace", fontWeight: 900 }}>
                            {formatHMS(ad.duration || ad.duration_seconds || 0)}
                          </td>
                          <td style={styles.td}>🔊 {ad.audio_volume ?? 4}%</td>
                          <td style={styles.td}>{ad.schedule_type || "None"}</td>
                          <td style={styles.td}>{formatDateShort(ad.expiry_date)}</td>
                          <td style={styles.td}>
                            <span
                              style={{
                                ...styles.payPill,
                                background: paySt === "Paid" ? "#dcfce7" : paySt === "Partial" ? "#fef3c7" : "#ffe4e6",
                                color: paySt === "Paid" ? "#15803d" : paySt === "Partial" ? "#b45309" : "#be123c",
                              }}
                            >
                              {paySt}
                            </span>
                          </td>
                          <td style={styles.td}>
                            <button
                              type="button"
                              onClick={() => toggleAdRow(ad)}
                              style={{
                                ...styles.switchBtn,
                                background: enabled ? "#10b981" : "#cbd5e1",
                              }}
                            >
                              <span
                                style={{
                                  ...styles.switchKnob,
                                  transform: enabled ? "translateX(16px)" : "translateX(0px)",
                                }}
                              />
                            </button>
                          </td>
                          <td style={styles.td}>
                            <div style={{ display: "flex", gap: 4 }}>
                              <button
                                type="button"
                                onClick={() => openEditAdModal(ad)}
                                style={{ ...styles.miniActBtn, background: "#2563eb" }}
                                title="Edit Details & Save"
                              >
                                ✏️
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditAdModal(ad)}
                                style={{ ...styles.miniActBtn, background: "#f59e0b" }}
                                title="Change / Replace Media"
                              >
                                🔄
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm("ఈ Ad డిలీట్ చేయాలా?")) return;
                                  const next = (data.ads || []).filter((x) => String(x.id) !== String(ad.id));
                                  await api("/ads", { method: "PUT", body: JSON.stringify(next) });
                                  await reload();
                                }}
                                style={{ ...styles.miniActBtn, background: "#ef4444" }}
                                title="Delete"
                              >
                                🗑️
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

            <div style={styles.bulkBar}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <button type="button" onClick={() => setSelectedRowIds(tvAds.map((a) => String(a.id)))} style={styles.btnLight}>
                  ☐ Select All
                </button>
                <button type="button" onClick={() => setSelectedRowIds([])} style={styles.btnLight}>
                  ☐ Unselect All
                </button>
                <button type="button" onClick={() => bulkSetEnabled(true)} style={{ ...styles.qaBtn, background: "#10b981", padding: "6px 12px" }}>
                  ▶ Enable Selected
                </button>
                <button type="button" onClick={() => bulkSetEnabled(false)} style={{ ...styles.qaBtn, background: "#f59e0b", padding: "6px 12px" }}>
                  ⏸ Disable Selected
                </button>
                <button type="button" onClick={bulkDeleteSelected} style={{ ...styles.qaBtn, background: "#ef4444", padding: "6px 12px" }}>
                  🗑️ Delete Selected
                </button>
              </div>

              <div style={{ fontSize: 12.5, fontWeight: 900, color: "#334155" }}>
                Selected: <b>{selectedRowIds.length}</b> &nbsp; Total Ads: <b>{tvAds.length}</b>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={saveNewAdvertisement} style={styles.rightFormCard}>
          <div style={styles.rightFormHeader}>☁️ Add New Advertisement</div>

          <div style={styles.dropBox}>
            {previewLocalUrl ? (
              <div style={{ marginBottom: 8 }}>
                {previewIsVideo ? (
                  <video
                    src={previewLocalUrl}
                    controls
                    muted
                    playsInline
                    style={{ width: "100%", maxHeight: 115, borderRadius: 8, background: "#000", objectFit: "contain" }}
                  />
                ) : (
                  <img
                    src={previewLocalUrl}
                    alt="Preview"
                    style={{ width: "100%", maxHeight: 115, borderRadius: 8, objectFit: "contain", background: "#000" }}
                  />
                )}
              </div>
            ) : (
              <>
                <div style={{ fontSize: 22 }}>☁️</div>
                <div style={{ fontSize: 13, fontWeight: 900, color: "#1e293b" }}>Upload Video / Image</div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: "#64748b", marginBottom: 8 }}>
                  MP4, MOV, MKV, AVI, WEBM, JPG, PNG, GIF etc.
                </div>
              </>
            )}

            <label style={styles.chooseFileBtn}>
              Choose File
              <input
                type="file"
                accept="video/*,image/*"
                style={{ display: "none" }}
                onChange={(e) => handleChooseFile(e.target.files?.[0])}
              />
            </label>
            <div style={{ fontSize: 11, color: "#2563eb", marginTop: 6, fontWeight: 900 }}>
              {adForm.file ? `Selected: ${adForm.file.name}` : "or Drag & Drop Here"}
            </div>
          </div>

          <div style={styles.formGrid2}>
            <div>
              <label style={styles.formLbl}>TV Title *</label>
              <select
                value={selectedTvId}
                onChange={(e) => setSelectedTvId(e.target.value)}
                style={styles.formInput}
              >
                {screens.length === 0 ? (
                  <option value="">Select TV</option>
                ) : (
                  screens.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label style={styles.formLbl}>Area Name *</label>
              <input
                type="text"
                value={manualArea}
                onChange={(e) => setManualArea(e.target.value)}
                placeholder="Enter Area Name"
                style={styles.formInput}
                required
              />
            </div>
          </div>

          <div style={styles.formGrid2}>
            <div>
              <label style={styles.formLbl}>City *</label>
              <input
                type="text"
                value={manualCity}
                onChange={(e) => setManualCity(e.target.value)}
                placeholder="Enter City"
                style={styles.formInput}
                required
              />
            </div>
            <div>
              <label style={styles.formLbl}>State *</label>
              <input
                type="text"
                value={manualState}
                onChange={(e) => setManualState(e.target.value)}
                placeholder="Enter State"
                style={styles.formInput}
                required
              />
            </div>
          </div>

          <div style={{ marginTop: 8 }}>
            <label style={styles.formLbl}>Ad Video / Image Title *</label>
            <input
              id="tft-ad-title-input"
              type="text"
              value={adForm.adTitle}
              onChange={(e) => setAdForm({ ...adForm, adTitle: e.target.value })}
              placeholder="Enter Ad Title"
              style={styles.formInput}
              required
            />
          </div>

          <div style={{ marginTop: 8 }}>
            <label style={styles.formLbl}>Advertiser / Client Name *</label>
            <input
              type="text"
              value={adForm.clientName}
              onChange={(e) => setAdForm({ ...adForm, clientName: e.target.value })}
              placeholder="Enter Client Name"
              style={styles.formInput}
              required
            />
          </div>

          <div style={{ marginTop: 8 }}>
            <label style={styles.formLbl}>Social Media Link / Video URL (Option B)</label>
            <input
              type="text"
              value={adForm.socialUrl}
              onChange={(e) => setAdForm({ ...adForm, socialUrl: e.target.value })}
              placeholder="https://..."
              style={styles.formInput}
            />
          </div>

          <div style={{ marginTop: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 900, color: "#334155" }}>
              <span>🔊 Audio Sound (0–100%)</span>
              <span style={{ color: "#2563eb" }}>{adForm.audioVolume}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={adForm.audioVolume}
              onChange={(e) => setAdForm({ ...adForm, audioVolume: Number(e.target.value) })}
              style={{ width: "100%", marginTop: 4 }}
            />
          </div>

          <div style={styles.paymentBox}>
            <div style={{ fontSize: 12, fontWeight: 900, color: "#1e293b", marginBottom: 6 }}>💰 Payment Details (₹)</div>
            <div style={styles.formGrid3}>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: "#64748b" }}>Total</div>
                <input
                  type="number"
                  value={adForm.totalAmount}
                  onChange={(e) => setAdForm({ ...adForm, totalAmount: e.target.value })}
                  style={styles.payInput}
                />
              </div>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: "#059669" }}>Paid</div>
                <input
                  type="number"
                  value={adForm.paidAmount}
                  onChange={(e) => setAdForm({ ...adForm, paidAmount: e.target.value })}
                  style={{ ...styles.payInput, color: "#059669" }}
                />
              </div>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: "#e11d48" }}>Pending</div>
                <input
                  type="number"
                  readOnly
                  value={pendingAmount}
                  style={{ ...styles.payInput, background: "#fff1f2", color: "#e11d48" }}
                />
              </div>
            </div>
          </div>

          <div style={{ ...styles.formGrid3, marginTop: 8 }}>
            <div>
              <label style={{ fontSize: 10.5, fontWeight: 800, color: "#475569" }}>Add Date</label>
              <input
                type="date"
                value={adForm.addDate}
                onChange={(e) => setAdForm({ ...adForm, addDate: e.target.value })}
                style={styles.miniDateInput}
              />
            </div>
            <div>
              <label style={{ fontSize: 10.5, fontWeight: 800, color: "#475569" }}>Upload Date</label>
              <input
                type="text"
                readOnly
                value={formatDateShort(new Date())}
                style={{ ...styles.miniDateInput, background: "#f8fafc" }}
              />
            </div>
            <div>
              <label style={{ fontSize: 10.5, fontWeight: 800, color: "#475569" }}>Expiry Date</label>
              <input
                type="date"
                value={adForm.expiryDate}
                onChange={(e) => setAdForm({ ...adForm, expiryDate: e.target.value })}
                style={styles.miniDateInput}
              />
            </div>
          </div>

          <div style={{ marginTop: 8 }}>
            <label style={styles.formLbl}>🕒 Automated Time Schedules</label>
            <select
              value={adForm.schedule}
              onChange={(e) => setAdForm({ ...adForm, schedule: e.target.value })}
              style={styles.formInput}
            >
              <option value="None (Default)">None (Default)</option>
              <option value="Daily">Daily Schedule</option>
              <option value="08:00-22:00">08:00 - 22:00</option>
              <option value="Peak Hours">Peak Hours</option>
            </select>
          </div>

          <div style={{ marginTop: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label style={styles.formLbl}>⏱️ Video / Ad Duration (HH:MM:SS)</label>
              <button
                type="button"
                onClick={() => setAdForm({ ...adForm, hours: 0, minutes: 0, seconds: 15 })}
                style={styles.autoChip}
              >
                ↻ Auto
              </button>
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
              <input
                type="number"
                min="0"
                value={adForm.hours}
                onChange={(e) => setAdForm({ ...adForm, hours: Number(e.target.value) })}
                style={styles.hmsInput}
              />
              <span>:</span>
              <input
                type="number"
                min="0"
                max="59"
                value={adForm.minutes}
                onChange={(e) => setAdForm({ ...adForm, minutes: Number(e.target.value) })}
                style={styles.hmsInput}
              />
              <span>:</span>
              <input
                type="number"
                min="1"
                max="59"
                value={adForm.seconds}
                onChange={(e) => setAdForm({ ...adForm, seconds: Number(e.target.value) })}
                style={styles.hmsInput}
              />
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 800, color: "#334155", marginTop: 10 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={adForm.replaceExisting}
                onChange={(e) => setAdForm({ ...adForm, replaceExisting: e.target.checked })}
              />
              Replace Existing Ad
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={adForm.saveAnother}
                onChange={(e) => setAdForm({ ...adForm, saveAnother: e.target.checked })}
              />
              Save another ad after this
            </label>
          </div>

          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button type="submit" disabled={savingAd} style={styles.saveAdBtn}>
              {savingAd ? "Saving..." : "💾 Save Advertisement"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewLocalUrl("");
                setAdForm((p) => ({ ...p, adTitle: "", clientName: "", socialUrl: "", file: null, audioVolume: 4 }));
              }}
              style={styles.cancelAdBtn}
            >
              ✕ Cancel
            </button>
          </div>
        </form>
      </div>

      {editingAd && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={saveEditedAd} style={{ ...styles.modalCard, maxWidth: 520, maxHeight: "90vh", overflowY: "auto" }}>
            <div style={styles.rightFormHeader}>✏️ Edit Advertisement & Save Changes</div>

            <div style={styles.dropBox}>
              {editPreviewUrl && (
                <div style={{ marginBottom: 8 }}>
                  {editPreviewIsVideo ? (
                    <video
                      src={editPreviewUrl}
                      controls
                      muted
                      playsInline
                      style={{ width: "100%", maxHeight: 130, borderRadius: 8, background: "#000", objectFit: "contain" }}
                    />
                  ) : (
                    <img
                      src={editPreviewUrl}
                      alt="Preview"
                      style={{ width: "100%", maxHeight: 130, borderRadius: 8, objectFit: "contain", background: "#000" }}
                    />
                  )}
                </div>
              )}
              <label style={styles.chooseFileBtn}>
                Change / Replace File
                <input
                  type="file"
                  accept="video/*,image/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const u = URL.createObjectURL(f);
                    const vid = f.type.startsWith("video/") || /\\.(mp4|mov|mkv|avi|webm|3gp|m4v|wmv|flv)(\\?|$)/i.test(f.name);
                    setEditPreviewUrl(u);
                    setEditPreviewIsVideo(vid);
                    setEditingAd({ ...editingAd, newFile: f });
                  }}
                />
              </label>
            </div>

            <div style={styles.formGrid3}>
              <div>
                <label style={styles.formLbl}>Area Name *</label>
                <input
                  value={editingAd.areaName}
                  onChange={(e) => setEditingAd({ ...editingAd, areaName: e.target.value })}
                  style={styles.formInput}
                />
              </div>
              <div>
                <label style={styles.formLbl}>City *</label>
                <input
                  value={editingAd.city}
                  onChange={(e) => setEditingAd({ ...editingAd, city: e.target.value })}
                  style={styles.formInput}
                />
              </div>
              <div>
                <label style={styles.formLbl}>State *</label>
                <input
                  value={editingAd.state}
                  onChange={(e) => setEditingAd({ ...editingAd, state: e.target.value })}
                  style={styles.formInput}
                />
              </div>
            </div>

            <div style={styles.formGrid2}>
              <div>
                <label style={styles.formLbl}>Ad Title *</label>
                <input
                  value={editingAd.adTitle}
                  onChange={(e) => setEditingAd({ ...editingAd, adTitle: e.target.value })}
                  style={styles.formInput}
                  required
                />
              </div>
              <div>
                <label style={styles.formLbl}>Client Name *</label>
                <input
                  value={editingAd.clientName}
                  onChange={(e) => setEditingAd({ ...editingAd, clientName: e.target.value })}
                  style={styles.formInput}
                  required
                />
              </div>
            </div>

            <div style={{ marginTop: 8 }}>
              <label style={styles.formLbl}>Social Media Link / Video URL</label>
              <input
                value={editingAd.socialUrl}
                onChange={(e) => setEditingAd({ ...editingAd, socialUrl: e.target.value })}
                style={styles.formInput}
              />
            </div>

            <div style={{ marginTop: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 900 }}>
                <span>🔊 Audio Sound (0–100%)</span>
                <span>{editingAd.audioVolume}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={editingAd.audioVolume}
                onChange={(e) => setEditingAd({ ...editingAd, audioVolume: Number(e.target.value) })}
                style={{ width: "100%" }}
              />
            </div>

            <div style={styles.paymentBox}>
              <div style={styles.formGrid3}>
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: "#64748b" }}>Total ₹</div>
                  <input
                    type="number"
                    value={editingAd.totalAmount}
                    onChange={(e) => setEditingAd({ ...editingAd, totalAmount: e.target.value })}
                    style={styles.payInput}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: "#059669" }}>Paid ₹</div>
                  <input
                    type="number"
                    value={editingAd.paidAmount}
                    onChange={(e) => setEditingAd({ ...editingAd, paidAmount: e.target.value })}
                    style={{ ...styles.payInput, color: "#059669" }}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: "#e11d48" }}>Pending ₹</div>
                  <input
                    type="number"
                    readOnly
                    value={editPending}
                    style={{ ...styles.payInput, background: "#fff1f2", color: "#e11d48" }}
                  />
                </div>
              </div>
            </div>

            <div style={{ ...styles.formGrid3, marginTop: 8 }}>
              <div>
                <label style={{ fontSize: 10.5, fontWeight: 800 }}>Add Date</label>
                <input
                  type="date"
                  value={editingAd.addDate}
                  onChange={(e) => setEditingAd({ ...editingAd, addDate: e.target.value })}
                  style={styles.miniDateInput}
                />
              </div>
              <div>
                <label style={{ fontSize: 10.5, fontWeight: 800 }}>Upload Date</label>
                <input
                  type="text"
                  readOnly
                  value={formatDateShort(editingAd.uploadDate)}
                  style={{ ...styles.miniDateInput, background: "#f8fafc" }}
                />
              </div>
              <div>
                <label style={{ fontSize: 10.5, fontWeight: 800 }}>Expiry Date</label>
                <input
                  type="date"
                  value={editingAd.expiryDate}
                  onChange={(e) => setEditingAd({ ...editingAd, expiryDate: e.target.value })}
                  style={styles.miniDateInput}
                />
              </div>
            </div>

            <div style={styles.formGrid2}>
              <div>
                <label style={styles.formLbl}>Automated Time Schedules</label>
                <select
                  value={editingAd.schedule}
                  onChange={(e) => setEditingAd({ ...editingAd, schedule: e.target.value })}
                  style={styles.formInput}
                >
                  <option value="None (Default)">None (Default)</option>
                  <option value="Daily">Daily Schedule</option>
                  <option value="08:00-22:00">08:00 - 22:00</option>
                  <option value="Peak Hours">Peak Hours</option>
                </select>
              </div>
              <div>
                <label style={styles.formLbl}>Duration (HH:MM:SS)</label>
                <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  <input
                    type="number"
                    min="0"
                    value={editingAd.hours}
                    onChange={(e) => setEditingAd({ ...editingAd, hours: Number(e.target.value) })}
                    style={styles.hmsInput}
                  />
                  <span>:</span>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={editingAd.minutes}
                    onChange={(e) => setEditingAd({ ...editingAd, minutes: Number(e.target.value) })}
                    style={styles.hmsInput}
                  />
                  <span>:</span>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={editingAd.seconds}
                    onChange={(e) => setEditingAd({ ...editingAd, seconds: Number(e.target.value) })}
                    style={styles.hmsInput}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              <button
                type="button"
                onClick={() => {
                  setEditingAd(null);
                  setEditPreviewUrl("");
                }}
                style={styles.cancelAdBtn}
              >
                ✕ Cancel
              </button>
              <button type="submit" disabled={savingAd} style={styles.saveAdBtn}>
                {savingAd ? "Saving..." : "💾 Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddTvModal && (
        <div style={styles.modalBackdrop}>
          <form onSubmit={createTvAndArea} style={styles.modalCard}>
            <h3 style={{ margin: "0 0 12px", fontWeight: 900 }}>+ Add New TV & Area</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <input
                placeholder="TV Title"
                value={tvForm.name}
                onChange={(e) => setTvForm({ ...tvForm, name: e.target.value })}
                style={styles.formInput}
                required
              />
              <input
                placeholder="Area Name"
                value={tvForm.areaName}
                onChange={(e) => setTvForm({ ...tvForm, areaName: e.target.value })}
                style={styles.formInput}
                required
              />
              <input
                placeholder="City"
                value={tvForm.city}
                onChange={(e) => setTvForm({ ...tvForm, city: e.target.value })}
                style={styles.formInput}
              />
              <input
                placeholder="State"
                value={tvForm.state}
                onChange={(e) => setTvForm({ ...tvForm, state: e.target.value })}
                style={styles.formInput}
              />
              <input
                placeholder="Player Short Code (e.g. 1, 2)"
                value={tvForm.shortCode}
                onChange={(e) => setTvForm({ ...tvForm, shortCode: e.target.value })}
                style={styles.formInput}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setShowAddTvModal(false)} style={styles.btnLight}>
                Cancel
              </button>
              <button type="submit" style={styles.btnGreen}>
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function LoginScreen({ onSuccess }) {
  const [serverUrl, setServerUrl] = useState(localStorage.getItem("tam_server_url") || getOrigin());
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    localStorage.setItem("tam_server_url", serverUrl.trim().replace(/\\/+$/, ""));
    try {
      const res = await api("/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      if (!res?.token) throw new Error("Token missing");
      onSuccess(res.token);
    } catch (err) {
      setError(err.message || "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={styles.centerBox}>
      <form onSubmit={handleLogin} style={styles.loginCard}>
        <img src={TFT_LOGO} alt="TFT" style={{ width: 58, height: 58, borderRadius: 14, margin: "0 auto 10px", display: "block" }} />
        <h2 style={{ margin: "0 0 4px", textAlign: "center", fontWeight: 900, color: "#0f172a" }}>TFT ADS MANAGER PRO</h2>
        <p style={{ margin: "0 0 18px", textAlign: "center", fontSize: 13, fontWeight: 800, color: "#64748b" }}>
          TV Advertisement Management System
        </p>

        <label style={styles.formLbl}>Server URL</label>
        <input
          value={serverUrl}
          onChange={(e) => setServerUrl(e.target.value)}
          style={{ ...styles.formInput, marginBottom: 10 }}
        />

        <label style={styles.formLbl}>Username</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          style={{ ...styles.formInput, marginBottom: 10 }}
          required
        />

        <label style={styles.formLbl}>Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ ...styles.formInput, marginBottom: 14 }}
          required
        />

        {error && (
          <div style={{ padding: 10, background: "#fee2e2", color: "#991b1b", borderRadius: 8, fontSize: 12.5, fontWeight: 800, marginBottom: 12 }}>
            {error}
          </div>
        )}

        <button type="submit" disabled={busy} style={{ ...styles.btnBlue, width: "100%", padding: 11 }}>
          {busy ? "Logging in..." : "Login to Dashboard"}
        </button>
      </form>
    </div>
  );
}

const styles = {
  shell: { display: "flex", minHeight: "100vh", background: "#eaf2fc" },
  sidebar: {
    width: 226,
    flexShrink: 0,
    background: "linear-gradient(180deg, #0952c8 0%, #172554 100%)",
    color: "#ffffff",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    padding: "14px 10px",
    boxShadow: "2px 0 12px rgba(9, 82, 200, 0.16)",
  },
  brandBox: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "6px 8px 14px",
    borderBottom: "1px solid rgba(255,255,255,0.16)",
  },
  brandLogo: { width: 40, height: 40, borderRadius: "50%", background: "#fff", padding: 2 },
  brandTitle: { fontSize: 15.5, fontWeight: 900, letterSpacing: 0.4, color: "#fff" },
  brandSub: { fontSize: 10.5, fontWeight: 900, color: "#fde047", letterSpacing: 1 },
  navList: { display: "flex", flexDirection: "column", gap: 4, marginTop: 10, overflowY: "auto" },
  navItem: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    padding: "9px 12px",
    borderRadius: 10,
    border: "none",
    background: "transparent",
    color: "#e2e8f0",
    fontSize: 13,
    fontWeight: 800,
    cursor: "pointer",
    textAlign: "left",
  },
  navItemActive: {
    background: "#ffffff",
    color: "#0b57d0",
    fontWeight: 900,
    boxShadow: "0 4px 12px rgba(0,0,0,0.14)",
  },
  newBadge: {
    background: "#ef4444",
    color: "#fff",
    fontSize: 9.5,
    fontWeight: 900,
    padding: "2px 6px",
    borderRadius: 6,
  },
  sidebarFooter: { paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.15)" },
  logoutBtn: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 8,
    border: "none",
    background: "rgba(255,255,255,0.12)",
    color: "#fff",
    fontWeight: 900,
    fontSize: 12.5,
    cursor: "pointer",
  },
  mainArea: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column" },
  topHeader: {
    background: "linear-gradient(90deg, #1649c9 0%, #2563eb 65%, #3b82f6 100%)",
    color: "#ffffff",
    padding: "12px 20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    boxShadow: "0 4px 14px rgba(29, 78, 216, 0.2)",
  },
  mobileBtn: {
    display: "none",
    padding: "6px 10px",
    borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.4)",
    background: "rgba(255,255,255,0.15)",
    color: "#fff",
    fontSize: 16,
    fontWeight: 900,
    cursor: "pointer",
  },
  headerTitle: { margin: 0, fontSize: 20, fontWeight: 900, color: "#ffffff" },
  headerSub: { fontSize: 12.5, fontWeight: 800, color: "#dbeafe", marginTop: 2 },
  headerRight: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  infoPill: {
    background: "rgba(255,255,255,0.18)",
    color: "#fff",
    padding: "6px 12px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 800,
  },
  adminPill: {
    background: "#ffffff",
    color: "#0f172a",
    padding: "4px 12px 4px 6px",
    borderRadius: 999,
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  adminAvatar: {
    width: 26,
    height: 26,
    borderRadius: "50%",
    background: "#dbeafe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
  },
  contentWrap: { padding: 16, maxWidth: 1600, width: "100%", margin: "0 auto" },
  cat19Bar: {
    background: "#ffffff",
    borderRadius: 14,
    padding: "12px 14px",
    border: "1.5px solid #cbd5e1",
    boxShadow: "0 4px 14px rgba(15, 23, 42, 0.05)",
    marginBottom: 14,
  },
  cat19BarHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  cat19ChipWrap: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
  },
  cat19Chip: {
    padding: "6px 10px",
    borderRadius: 8,
    border: "1.5px solid #cbd5e1",
    background: "#f8fafc",
    color: "#0f172a",
    fontSize: 11.5,
    fontWeight: 800,
    cursor: "pointer",
  },
  cat19ChipActive: {
    background: "#1d4ed8",
    borderColor: "#1d4ed8",
    color: "#ffffff",
    fontWeight: 900,
  },
  screensMidRow: {
    display: "grid",
    gridTemplateColumns: "minmax(280px, 345px) minmax(0, 1fr)",
    gap: 14,
  },
  quickGrid8: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(94px, 1fr))",
    gap: 8,
  },
  quickGrid6: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(105px, 1fr))",
    gap: 8,
  },
  tileBtn: {
    background: "#f8fafc",
    border: "1.5px solid #cbd5e1",
    borderRadius: 9,
    padding: "8px 6px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 3,
    fontSize: 11.5,
    fontWeight: 900,
    color: "#1e293b",
    cursor: "pointer",
  },
  advTileBtn: {
    background: "#ffffff",
    border: "1.5px solid #cbd5e1",
    borderRadius: 8,
    padding: "7px 8px",
    fontSize: 11.5,
    fontWeight: 900,
    color: "#1e293b",
    cursor: "pointer",
  },
  screensBottomSplit: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 315px",
    gap: 14,
    alignItems: "start",
  },
  filterSel: {
    padding: "6px 10px",
    borderRadius: 8,
    border: "1.5px solid #94a3b8",
    fontSize: 12,
    fontWeight: 800,
  },
  codePill: {
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "2px 7px",
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 900,
  },
  statusDotPill: {
    padding: "2px 8px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 900,
  },
  playingChip: {
    background: "#fff7ed",
    color: "#c2410c",
    padding: "2px 8px",
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 900,
  },
  inspectorTopBox: {
    display: "flex",
    gap: 10,
    alignItems: "center",
    background: "#f8fafc",
    border: "1.5px solid #cbd5e1",
    borderRadius: 10,
    padding: 8,
    marginBottom: 10,
  },
  playerPreviewScreen: {
    width: 98,
    height: 64,
    borderRadius: 8,
    background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    flexShrink: 0,
  },
  inspectorTabs: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: 4,
    background: "#f1f5f9",
    padding: 4,
    borderRadius: 8,
    marginBottom: 10,
  },
  inspTabBtn: {
    border: "none",
    background: "transparent",
    padding: "5px 4px",
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 900,
    color: "#475569",
    cursor: "pointer",
  },
  inspTabBtnActive: {
    background: "#2563eb",
    color: "#ffffff",
  },
  inspMetaRow: {
    display: "flex",
    justifyContent: "space-between",
    padding: "4px 2px",
    borderBottom: "1px dashed #e2e8f0",
  },
  remoteGrid3: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 6,
  },
  remBtn: {
    border: "none",
    color: "#ffffff",
    borderRadius: 8,
    padding: "8px 5px",
    fontSize: 10.5,
    fontWeight: 900,
    cursor: "pointer",
  },
  kpiGrid5: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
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
  kpiIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    background: "rgba(255,255,255,0.22)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 20,
    flexShrink: 0,
  },
  kpiLabel: { fontSize: 12.5, fontWeight: 900, opacity: 0.98 },
  kpiValue: { fontSize: 27, fontWeight: 900, lineHeight: 1.15, marginTop: 2 },
  kpiSub: { fontSize: 11, fontWeight: 800, opacity: 0.94, marginTop: 2 },
  twoColRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
    gap: 16,
  },
  card: {
    background: "#ffffff",
    borderRadius: 14,
    padding: 15,
    border: "1.5px solid #cbd5e1",
    boxShadow: "0 4px 14px rgba(15, 23, 42, 0.05)",
  },
  cardHead: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 8,
    borderBottom: "1px solid #e2e8f0",
  },
  headBadgeBlue: {
    background: "#eff6ff",
    color: "#2563eb",
    padding: "4px 7px",
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 900,
  },
  cardTitle: { fontSize: 15.5, fontWeight: 900, color: "#0f172a" },
  onlineChip: {
    background: "#dcfce7",
    color: "#15803d",
    fontSize: 11,
    fontWeight: 900,
    padding: "2px 8px",
    borderRadius: 999,
  },
  serverInfoList: { display: "flex", flexDirection: "column", gap: 7, flex: 1 },
  infoRow: { display: "flex", justifyContent: "space-between", fontSize: 13, gap: 8 },
  infoKey: { color: "#475569", fontWeight: 800 },
  infoVal: { color: "#0f172a", fontWeight: 900 },
  serverRackGraphic: {
    width: 70,
    background: "#e0f2fe",
    borderRadius: 12,
    padding: 10,
    display: "flex",
    flexDirection: "column",
    gap: 6,
    alignItems: "center",
    border: "1px solid #bae6fd",
  },
  rackSlot: { width: "100%", height: 8, borderRadius: 4, background: "#3b82f6" },
  rackCheck: {
    width: 24,
    height: 24,
    borderRadius: "50%",
    background: "#10b981",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 12,
    fontWeight: 900,
  },
  progressTrack: {
    width: "100%",
    height: 14,
    borderRadius: 999,
    background: "#e2e8f0",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    background: "linear-gradient(90deg, #10b981 0%, #22c55e 100%)",
    borderRadius: 999,
  },
  storageLegendRow: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  cloudBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 26,
    flexShrink: 0,
  },
  quickActionsBar: {
    background: "#ffffff",
    borderRadius: 14,
    padding: "12px 16px",
    border: "1.5px solid #cbd5e1",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  qaBtn: {
    border: "none",
    color: "#ffffff",
    padding: "8px 14px",
    borderRadius: 9,
    fontSize: 12,
    fontWeight: 900,
    cursor: "pointer",
    boxShadow: "0 3px 8px rgba(15,23,42,0.12)",
  },
  bottomGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 2fr) minmax(270px, 1fr)",
    gap: 16,
  },
  linkBtn: {
    background: "transparent",
    border: "none",
    color: "#2563eb",
    fontWeight: 900,
    fontSize: 12.5,
    cursor: "pointer",
  },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 },
  thRow: { background: "#f8fafc", borderBottom: "1.5px solid #cbd5e1" },
  th: { padding: "9px 8px", textAlign: "left", color: "#334155", fontWeight: 900, whiteSpace: "nowrap" },
  tr: { borderBottom: "1px solid #e2e8f0" },
  td: { padding: "8.5px 8px", color: "#1e293b", fontWeight: 800, whiteSpace: "nowrap" },
  activeBadge: {
    background: "#dcfce7",
    color: "#15803d",
    padding: "2px 8px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 900,
  },
  miniActBtn: {
    border: "none",
    color: "#fff",
    borderRadius: 6,
    padding: "4px 6px",
    fontSize: 11,
    fontWeight: 900,
    cursor: "pointer",
  },
  smoothBanner: {
    background: "#ecfdf5",
    color: "#047857",
    border: "1px solid #a7f3d0",
    borderRadius: 10,
    padding: "9px 12px",
    fontSize: 12.5,
    fontWeight: 900,
  },
  kpiGrid6: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: 10,
  },
  kpiSmall: {
    borderRadius: 12,
    padding: "11px 14px",
    color: "#ffffff",
    boxShadow: "0 4px 12px rgba(15,23,42,0.1)",
  },
  smallKpiLabel: { fontSize: 11.5, fontWeight: 900, opacity: 0.98 },
  smallKpiVal: { fontSize: 20, fontWeight: 900, marginTop: 2 },
  areaSplitLayout: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 315px",
    gap: 16,
    alignItems: "start",
  },
  searchInput: {
    padding: "7px 12px",
    borderRadius: 8,
    border: "1.5px solid #94a3b8",
    fontSize: 12,
    fontWeight: 800,
    minWidth: 185,
  },
  btnSlate: {
    padding: "7px 12px",
    borderRadius: 8,
    border: "1.5px solid #94a3b8",
    background: "#f8fafc",
    color: "#0f172a",
    fontSize: 12,
    fontWeight: 900,
    cursor: "pointer",
  },
  btnGreen: {
    padding: "7px 12px",
    borderRadius: 8,
    border: "none",
    background: "#059669",
    color: "#ffffff",
    fontSize: 12,
    fontWeight: 900,
    cursor: "pointer",
  },
  btnBlue: {
    padding: "7px 12px",
    borderRadius: 8,
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: 12,
    fontWeight: 900,
    cursor: "pointer",
  },
  btnLight: {
    padding: "6px 10px",
    borderRadius: 7,
    border: "1.5px solid #cbd5e1",
    background: "#ffffff",
    color: "#1e293b",
    fontSize: 11.5,
    fontWeight: 900,
    cursor: "pointer",
  },
  manageAdsBtn: {
    padding: "5px 10px",
    borderRadius: 7,
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    fontSize: 11,
    fontWeight: 900,
    cursor: "pointer",
  },
  thumbBox: {
    width: 64,
    height: 36,
    borderRadius: 6,
    background: "#1e293b",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 6px",
    fontSize: 10,
    fontWeight: 900,
  },
  thumbTime: {
    background: "rgba(0,0,0,0.65)",
    padding: "1px 4px",
    borderRadius: 4,
    fontSize: 9.5,
    fontWeight: 900,
  },
  payPill: {
    padding: "2px 8px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 900,
  },
  switchBtn: {
    width: 36,
    height: 20,
    borderRadius: 999,
    border: "none",
    padding: 2,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
  },
  switchKnob: {
    width: 16,
    height: 16,
    borderRadius: "50%",
    background: "#ffffff",
    transition: "transform 0.15s ease",
  },
  bulkBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTop: "1.5px solid #cbd5e1",
  },
  rightFormCard: {
    background: "#ffffff",
    borderRadius: 14,
    padding: 14,
    border: "1.5px solid #cbd5e1",
    boxShadow: "0 4px 14px rgba(15,23,42,0.06)",
    position: "sticky",
    top: 14,
  },
  rightFormHeader: {
    background: "linear-gradient(90deg, #1649c9 0%, #2563eb 100%)",
    color: "#ffffff",
    padding: "9px 12px",
    borderRadius: 10,
    fontSize: 13.5,
    fontWeight: 900,
    marginBottom: 10,
  },
  dropBox: {
    border: "1.5px dashed #60a5fa",
    background: "#f8fafc",
    borderRadius: 10,
    padding: 11,
    textAlign: "center",
    marginBottom: 10,
  },
  chooseFileBtn: {
    display: "inline-block",
    background: "#2563eb",
    color: "#ffffff",
    padding: "6px 14px",
    borderRadius: 7,
    fontSize: 12,
    fontWeight: 900,
    cursor: "pointer",
  },
  formGrid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 },
  formGrid3: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 },
  formLbl: { display: "block", fontSize: 11.5, fontWeight: 900, color: "#1e293b", marginBottom: 3 },
  formInput: {
    width: "100%",
    padding: "7px 9px",
    borderRadius: 7,
    border: "1.5px solid #94a3b8",
    fontSize: 12,
    fontWeight: 800,
    color: "#0f172a",
  },
  paymentBox: {
    marginTop: 10,
    background: "#f8fafc",
    border: "1.5px solid #cbd5e1",
    borderRadius: 9,
    padding: 8,
  },
  payInput: {
    width: "100%",
    padding: "5px 6px",
    borderRadius: 6,
    border: "1.5px solid #94a3b8",
    fontSize: 12,
    fontWeight: 900,
    marginTop: 2,
  },
  miniDateInput: {
    width: "100%",
    padding: "5px 4px",
    borderRadius: 6,
    border: "1.5px solid #94a3b8",
    fontSize: 10.5,
    fontWeight: 800,
    marginTop: 2,
  },
  autoChip: {
    border: "1.5px solid #94a3b8",
    background: "#f1f5f9",
    borderRadius: 6,
    padding: "2px 7px",
    fontSize: 10.5,
    fontWeight: 900,
    cursor: "pointer",
  },
  hmsInput: {
    width: 46,
    padding: "5px 6px",
    borderRadius: 6,
    border: "1.5px solid #94a3b8",
    fontSize: 12,
    textAlign: "center",
    fontWeight: 900,
  },
  saveAdBtn: {
    flex: 1,
    padding: "9px 10px",
    borderRadius: 8,
    border: "none",
    background: "#059669",
    color: "#ffffff",
    fontSize: 12,
    fontWeight: 900,
    cursor: "pointer",
  },
  cancelAdBtn: {
    padding: "9px 12px",
    borderRadius: 8,
    border: "1.5px solid #cbd5e1",
    background: "#f8fafc",
    color: "#334155",
    fontSize: 12,
    fontWeight: 900,
    cursor: "pointer",
  },
  centerBox: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "linear-gradient(135deg, #1d4ed8 0%, #0f172a 100%)",
    padding: 16,
  },
  loaderCard: {
    background: "#fff",
    padding: 28,
    borderRadius: 16,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
  },
  loginCard: {
    background: "#ffffff",
    padding: 28,
    borderRadius: 16,
    width: "100%",
    maxWidth: 380,
    boxShadow: "0 20px 35px rgba(0,0,0,0.25)",
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(15,23,42,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    zIndex: 100,
  },
  modalCard: {
    background: "#ffffff",
    padding: 20,
    borderRadius: 14,
    width: "100%",
    maxWidth: 420,
  },
};
'''

with open("App.jsx", "w", encoding="utf-8") as f:
    f.write(app_jsx_code)

print("App.jsx written successfully. Bytes:", len(app_jsx_code.encode("utf-8")))
