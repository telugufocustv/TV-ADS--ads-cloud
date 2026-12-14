import { useEffect, useMemo, useState } from "react";
import TftAdsManagerModule from "./TftAdsManagerModule";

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
  const raw = String(val || "").trim().replace(/\/+$/, "");
  if (!raw) return DEFAULT_API;
  return /\/api$/i.test(raw) ? raw : `${raw}/api`;
}

function getApiBase() {
  const saved = localStorage.getItem("tam_server_url");
  return saved ? normalizeApi(saved) : DEFAULT_API;
}

function getOrigin() {
  const saved = localStorage.getItem("tam_server_url");
  if (!saved) return window.location.origin;
  return String(saved).trim().replace(/\/+$/, "").replace(/\/api$/i, "");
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
  { id: "tft_ads_manager", label: "TFT ADS MANAGER", icon: "⚡", badge: "NEW" },
  { id: "areaclient", label: "Area & Client Name", icon: "👥" },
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

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("tam_token"));
  const [page, setPage] = useState("dashboard");
  const [data, setData] = useState(emptyState);
  const [loading, setLoading] = useState(true);
  const [nowTick, setNowTick] = useState(new Date());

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

  const stats = useMemo(() => {
    const screens = data.screens || [];
    const ads = data.ads || [];
    const playlists = data.playlists || [];
    const clients = data.clients || [];

    const onlineCount = screens.filter((s) => s.status === "online").length;
    const offlineCount = Math.max(0, screens.length - onlineCount);
    const activeAds = ads.filter((a) => a.is_enabled !== false && !a.is_expired).length;
    const inactiveAds = Math.max(0, ads.length - activeAds);
    const uniqueClients = new Set([
      ...clients.map((c) => c.name),
      ...ads.map((a) => a.clientName || a.client_name).filter(Boolean),
    ]).size;

    const totalBytes = ads.reduce((sum, a) => sum + Number(a.optimized_size_bytes || a.fileSize || 0), 0);
    const usedGB = Number((totalBytes / (1024 * 1024 * 1024)).toFixed(2));
    const capGB = 100;
    const usedPct = Math.min(100, Math.max(0, Number(((usedGB / capGB) * 100).toFixed(2))));

    return {
      totalScreens: screens.length,
      onlineCount,
      offlineCount,
      totalAds: ads.length,
      activeAds,
      inactiveAds,
      totalPlaylists: playlists.length,
      totalClients: uniqueClients,
      usedGB,
      capGB,
      usedPct,
      pendingGB: Number((capGB - usedGB).toFixed(2)),
      pendingPct: Number((100 - usedPct).toFixed(2)),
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
          <img src={data.brandSettings?.logoUrl || TFT_LOGO} alt="Logo" style={{ width: 52, height: 52, borderRadius: 12 }} />
          <div style={{ fontWeight: 800, fontSize: 17, color: "#0f172a" }}>TFT ADS MANAGER PRO</div>
          <div style={{ fontSize: 12.5, color: "#475569" }}>Connecting to TFT ADS MANAGER...</div>
        </div>
      </div>
    );
  }

  const pageMeta =
    page === "dashboard"
      ? { title: "Dashboard", sub: "TFT Ads Manager Pro - TV Advertisement Management System" }
      : page === "tft_ads_manager"
      ? { title: "TFT ADS MANAGER", sub: "TFT Ads Manager Pro - Central Command & Live Sync Control" }
      : {
          title: SIDEBAR_ITEMS.find((i) => i.id === page)?.label || "TFT ADS MANAGER",
          sub: "TFT Ads Manager Pro - TV Advertisement Management System",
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

  return (
    <div style={styles.shell}>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; }
        html, body {
          margin: 0;
          padding: 0;
          font-family: 'Segoe UI', Roboto, 'Noto Sans Telugu', sans-serif;
          background: #eef4fb;
          color: #0f172a;
        }
      `}</style>

      {/* DARK NAVY BLUE SIDEBAR */}
      <aside style={styles.sidebar}>
        <div>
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
                  onClick={() => setPage(item.id)}
                  style={{
                    ...styles.navItem,
                    ...(active ? styles.navItemActive : {}),
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ width: 16, textAlign: "center", fontSize: 13 }}>{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge && <span style={styles.newBadge}>{item.badge}</span>}
                </button>
              );
            })}
          </nav>
        </div>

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

      {/* MAIN WORKSPACE */}
      <div style={styles.mainArea}>
        {/* BLUE & PURPLE GRADIENT TOP HEADER */}
        <header style={styles.topHeader}>
          <div>
            <h1 style={styles.headerTitle}>{pageMeta.title}</h1>
            <div style={styles.headerSub}>{pageMeta.sub}</div>
          </div>

          <div style={styles.headerRight}>
            <div style={styles.infoPill}>📅 {dateLabel}</div>
            <div style={styles.infoPill}>🕒 {timeLabel}</div>
            <div style={styles.adminPill}>
              <span style={styles.adminAvatar}>👤</span>
              <div style={{ textAlign: "left", lineHeight: 1.15 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: "#0f172a" }}>Admin</div>
                <div style={{ fontSize: 10, fontWeight: 600, color: "#475569" }}>Super Admin</div>
              </div>
              <span style={{ fontSize: 10, color: "#64748b" }}>⌄</span>
            </div>
          </div>
        </header>

        <div style={styles.contentWrap}>
          {page === "dashboard" && (
            <DashboardOverview
              data={data}
              stats={stats}
              setPage={setPage}
              reload={() => loadState(true)}
            />
          )}

          {page === "tft_ads_manager" && (
            <TftAdsManagerModule
              data={data}
              onReload={() => loadState(true)}
              onNavigatePage={(targetPage) => setPage(targetPage)}
            />
          )}

          {page !== "dashboard" && page !== "tft_ads_manager" && (
            <TftAdsManagerModule
              data={data}
              onReload={() => loadState(true)}
              onNavigatePage={(targetPage) => setPage(targetPage)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function DashboardOverview({ data, stats, setPage, reload }) {
  const recentAds = (data.ads || []).slice(0, 5);
  const areas = data.areas || [];
  const areaMap = new Map(areas.map((a) => [String(a.id), a.name]));
  const onlinePct = stats.totalScreens > 0 ? Math.round((stats.onlineCount / stats.totalScreens) * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={styles.kpiGrid5}>
        <div style={{ ...styles.kpiCard, background: "linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)" }}>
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

        <div style={styles.card}>
          <div style={styles.cardHead}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={styles.headBadgeBlue}>💾</span>
              <span style={styles.cardTitle}>Media Storage</span>
            </div>
            <span style={{ fontSize: 12.5, fontWeight: 800, color: "#1e293b" }}>Total : {stats.capGB}.00 GB</span>
          </div>

          <div style={styles.progressTrack}>
            <div style={{ ...styles.progressFill, width: `${stats.usedPct}%` }} />
          </div>

          <div style={styles.storageLegendRow}>
            <span style={{ fontSize: 12, color: "#334155", fontWeight: 700 }}>
              <span style={{ color: "#10b981" }}>●</span> Used :{" "}
              <strong>{stats.usedGB} GB ({stats.usedPct}%)</strong>
            </span>
            <span style={{ fontSize: 12, color: "#334155", fontWeight: 700 }}>
              <span style={{ color: "#ef4444" }}>●</span> Remaining :{" "}
              <strong>{stats.pendingGB} GB ({stats.pendingPct}%)</strong>
            </span>
          </div>
        </div>
      </div>

      <div style={styles.quickActionsBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: "#1e3a8a", fontSize: 14 }}>
          <span>🚀</span>
          <span>Quick Actions</span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button type="button" onClick={() => setPage("tft_ads_manager")} style={{ ...styles.qaBtn, background: "#059669" }}>
            ⚡ TFT ADS MANAGER
          </button>
          <button type="button" onClick={() => setPage("ads")} style={{ ...styles.qaBtn, background: "#2563eb" }}>
            ⬆️ Upload Ads
          </button>
          <button type="button" onClick={() => setPage("screens")} style={{ ...styles.qaBtn, background: "#0284c7" }}>
            📺 TV Screens
          </button>
          <button type="button" onClick={() => reload()} style={{ ...styles.qaBtn, background: "#475569" }}>
            ↻ Sync Now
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
            <button type="button" onClick={() => setPage("tft_ads_manager")} style={styles.linkBtn}>
              Open TFT ADS MANAGER →
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.thRow}>
                  <th style={styles.th}>#</th>
                  <th style={styles.th}>Ad Title</th>
                  <th style={styles.th}>Client</th>
                  <th style={styles.th}>Area</th>
                  <th style={styles.th}>Duration</th>
                  <th style={styles.th}>Status</th>
                  <th style={styles.th}>Upload Date</th>
                </tr>
              </thead>
              <tbody>
                {recentAds.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: 16, textAlign: "center", color: "#64748b", fontSize: 12 }}>
                      ఇంకా Ads లేవు.
                    </td>
                  </tr>
                ) : (
                  recentAds.map((ad, i) => (
                    <tr key={ad.id || i} style={mStyles.trBody}>
                      <td style={styles.td}>{i + 1}</td>
                      <td style={{ ...styles.td, fontWeight: 800, color: "#0f172a" }}>
                        {ad.name || ad.ad_title || ""}
                      </td>
                      <td style={styles.td}>{ad.clientName || ad.client_name || ad.client || ""}</td>
                      <td style={styles.td}>{ad.area_name || areaMap.get(String(ad.areaId)) || ""}</td>
                      <td style={{ ...styles.td, fontFamily: "monospace" }}>
                        {formatHMS(ad.duration || ad.duration_seconds || 0)}
                      </td>
                      <td style={styles.td}>
                        <span style={styles.activeBadge}>
                          {ad.is_enabled === false ? "Inactive" : "Active"}
                        </span>
                      </td>
                      <td style={styles.td}>{formatDateShort(ad.createdAt || ad.upload_date)}</td>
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

          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 12 }}>
            <div
              style={{
                width: 96,
                height: 96,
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
                  width: 68,
                  height: 68,
                  borderRadius: "50%",
                  background: "#ffffff",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span style={{ fontSize: 18, fontWeight: 900, color: "#0f172a" }}>{stats.totalScreens}</span>
                <span style={{ fontSize: 10, fontWeight: 700, color: "#64748b" }}>TVs</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 700, flex: 1 }}>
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
    localStorage.setItem("tam_server_url", serverUrl.trim().replace(/\/+$/, ""));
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
        <img src={TFT_LOGO} alt="TFT" style={{ width: 54, height: 54, borderRadius: 14, margin: "0 auto 10px", display: "block" }} />
        <h2 style={{ margin: "0 0 4px", textAlign: "center", fontWeight: 800, color: "#0f172a" }}>TFT ADS MANAGER PRO</h2>
        <p style={{ margin: "0 0 16px", textAlign: "center", fontSize: 12.5, color: "#64748b" }}>
          TV Advertisement Management System
        </p>

        <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>Server URL</label>
        <input
          value={serverUrl}
          onChange={(e) => setServerUrl(e.target.value)}
          style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #cbd5e1", marginBottom: 10 }}
        />

        <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>Username</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #cbd5e1", marginBottom: 10 }}
          required
        />

        <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ width: "100%", padding: "8px 10px", borderRadius: 7, border: "1px solid #cbd5e1", marginBottom: 14 }}
          required
        />

        {error && (
          <div style={{ padding: 9, background: "#fee2e2", color: "#991b1b", borderRadius: 7, fontSize: 12, marginBottom: 12 }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          style={{ width: "100%", padding: 10, borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontWeight: 800, cursor: "pointer" }}
        >
          {busy ? "Logging in..." : "Login to Dashboard"}
        </button>
      </form>
    </div>
  );
}

const styles = {
  shell: { display: "flex", minHeight: "100vh", background: "#eef4fb" },
  sidebar: {
    width: 228,
    flexShrink: 0,
    background: "linear-gradient(180deg, #0b1938 0%, #071024 100%)",
    color: "#ffffff",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    padding: "14px 10px",
    boxShadow: "2px 0 14px rgba(7, 16, 36, 0.25)",
  },
  brandBox: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "4px 6px 14px",
    borderBottom: "1px solid rgba(255,255,255,0.12)",
  },
  brandLogo: { width: 38, height: 38, borderRadius: "50%", background: "#fff", padding: 2 },
  brandTitle: { fontSize: 15, fontWeight: 900, letterSpacing: 0.4, color: "#ffffff" },
  brandSub: { fontSize: 10, fontWeight: 800, color: "#93c5fd", letterSpacing: 1 },
  navList: { display: "flex", flexDirection: "column", gap: 3, marginTop: 10 },
  navItem: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    padding: "8.5px 11px",
    borderRadius: 9,
    border: "none",
    background: "transparent",
    color: "#cbd5e1",
    fontSize: 12.5,
    fontWeight: 700,
    cursor: "pointer",
    textAlign: "left",
  },
  navItemActive: {
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 800,
    boxShadow: "0 4px 10px rgba(37, 99, 235, 0.35)",
  },
  newBadge: {
    background: "#ef4444",
    color: "#fff",
    fontSize: 9,
    fontWeight: 900,
    padding: "2px 6px",
    borderRadius: 6,
  },
  sidebarFooter: { paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.12)" },
  logoutBtn: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 8,
    border: "none",
    background: "rgba(255,255,255,0.1)",
    color: "#f8fafc",
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
  },
  mainArea: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column" },
  topHeader: {
    background: "linear-gradient(90deg, #1e3a8a 0%, #4f46e5 55%, #7c3aed 100%)",
    color: "#ffffff",
    padding: "12px 20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    boxShadow: "0 4px 14px rgba(79, 70, 229, 0.22)",
  },
  headerTitle: { margin: 0, fontSize: 20, fontWeight: 900, color: "#ffffff" },
  headerSub: { fontSize: 12, fontWeight: 500, color: "#e0e7ff", marginTop: 2 },
  headerRight: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  infoPill: {
    background: "rgba(255,255,255,0.16)",
    color: "#ffffff",
    padding: "6px 12px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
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
    background: "#e0e7ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
  },
  contentWrap: { padding: 16, maxWidth: 1600, width: "100%", margin: "0 auto" },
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
  kpiLabel: { fontSize: 12, fontWeight: 700, opacity: 0.96 },
  kpiValue: { fontSize: 26, fontWeight: 900, lineHeight: 1.15, marginTop: 2 },
  kpiSub: { fontSize: 11, fontWeight: 600, opacity: 0.92, marginTop: 2 },
  twoColRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
    gap: 14,
  },
  card: {
    background: "#ffffff",
    borderRadius: 14,
    padding: 15,
    border: "1px solid #dbeafe",
    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.05)",
  },
  cardHead: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    paddingBottom: 7,
    borderBottom: "1px solid #f1f5f9",
  },
  headBadgeBlue: {
    background: "#eff6ff",
    color: "#2563eb",
    padding: "4px 7px",
    borderRadius: 7,
    fontSize: 12.5,
  },
  cardTitle: { fontSize: 15, fontWeight: 800, color: "#0f172a" },
  onlineChip: {
    background: "#dcfce7",
    color: "#15803d",
    fontSize: 10.5,
    fontWeight: 800,
    padding: "2px 8px",
    borderRadius: 999,
  },
  infoRow: { display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "4px 0" },
  infoKey: { color: "#64748b", fontWeight: 700 },
  infoVal: { color: "#0f172a", fontWeight: 800 },
  progressTrack: {
    width: "100%",
    height: 13,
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
    marginTop: 9,
  },
  quickActionsBar: {
    background: "#ffffff",
    borderRadius: 14,
    padding: "11px 16px",
    border: "1px solid #dbeafe",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
  },
  qaBtn: {
    border: "none",
    color: "#ffffff",
    padding: "7px 13px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 800,
    cursor: "pointer",
  },
  bottomGrid: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 2fr) minmax(265px, 1fr)",
    gap: 14,
  },
  linkBtn: {
    background: "transparent",
    border: "none",
    color: "#2563eb",
    fontWeight: 800,
    fontSize: 12,
    cursor: "pointer",
  },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 12.5 },
  thRow: { background: "#f8fafc", borderBottom: "1.5px solid #e2e8f0" },
  th: { padding: "8px", textAlign: "left", color: "#475569", fontWeight: 800, whiteSpace: "nowrap" },
  td: { padding: "8px", color: "#334155", fontWeight: 700, whiteSpace: "nowrap" },
  activeBadge: {
    background: "#dcfce7",
    color: "#15803d",
    padding: "2px 8px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 800,
  },
  smoothBanner: {
    background: "#ecfdf5",
    color: "#047857",
    border: "1px solid #a7f3d0",
    borderRadius: 9,
    padding: "8px 11px",
    fontSize: 12,
    fontWeight: 800,
  },
  centerBox: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)",
    padding: 16,
  },
  loaderCard: {
    background: "#ffffff",
    padding: 26,
    borderRadius: 14,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
  },
  loginCard: {
    background: "#ffffff",
    padding: 26,
    borderRadius: 14,
    width: "100%",
    maxWidth: 380,
    boxShadow: "0 18px 32px rgba(0,0,0,0.25)",
  },
};
