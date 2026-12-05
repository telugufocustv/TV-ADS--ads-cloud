import { useEffect, useMemo, useState } from "react";
import LiveCenter from "./LiveCenter";
import TeluguFocusAdPlayer from "./TeluguFocusAdPlayer";
import Dashboard from "./Dashboard";
import Areas from "./Areas";
import Screens from "./Screens";
import Ads from "./Ads";
import Playlists from "./Playlists";
import Schedules from "./Schedules";
import {
  BrandLayoutSettings,
  Franchise,
  CRM,
  Billing,
  FlashNews,
  SocialMedia,
  MarketingLeads,
  AITools,
  Reports,
  Settings
} from "./AllAdvancedModules";

const DEFAULT_API = "/api";
const TFT_DEFAULT_LOGO = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="54" viewBox="0 0 220 54">
    <rect width="220" height="54" rx="10" fill="#172554"/>
    <circle cx="28" cy="27" r="16" fill="#facc15"/>
    <polygon points="24,19 36,27 24,35" fill="#172554"/>
    <text x="54" y="25" fill="#ffffff" font-family="Arial,sans-serif" font-weight="bold" font-size="16">TFT ADS MANAGER</text>
    <text x="54" y="42" fill="#93c5fd" font-family="Arial,sans-serif" font-size="11">TELUGU FOCUS TV NETWORK</text>
  </svg>`
);

const CATEGORIES = [
  { id: "dashboard", label: "1. Dashboard", icon: "📊" },
  { id: "live", label: "2. Live Center & Emergency", icon: "🔴" },
  { id: "areas", label: "3. Areas & Zones", icon: "📍" },
  { id: "screens", label: "4. TV Screens & LED Walls", icon: "🖥️" },
  { id: "ads", label: "5. Advertisements & Media", icon: "🎬" },
  { id: "playlists", label: "6. Playlists", icon: "📋" },
  { id: "schedules", label: "7. Time Schedules", icon: "⏰" },
  { id: "tickers", label: "8. Flash News & Tickers", icon: "📰" },
  { id: "social", label: "9. Social Media Syndicate", icon: "📱" },
  { id: "brand", label: "10. Brand & Layout", icon: "🎨" },
  { id: "franchise", label: "11. Franchise & Owners", icon: "🏢" },
  { id: "crm", label: "12. Clients (CRM)", icon: "🤝" },
  { id: "billing", label: "13. Billing & Invoices", icon: "💳" },
  { id: "leads", label: "14. Marketing Leads", icon: "📣" },
  { id: "ai", label: "15. AI Ad & Script Tools", icon: "🤖" },
  { id: "reports", label: "16. Playback Reports", icon: "📈" },
  { id: "alerts", label: "17. System Alerts & Logs", icon: "🚨" },
  { id: "settings", label: "18. Users, Password & Backup", icon: "🔐" },
  { id: "tft_player_control", label: "19. Telugu Focus TV Ads Player", icon: "📺" }
];

function SharedModal({ title, close, children }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.72)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: "16px", overflowY: "auto" }}>
      <div style={{ background: "#fff", padding: "22px", borderRadius: "12px", width: "100%", maxWidth: "520px", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 50px rgba(0,0,0,0.35)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e2e8f0", paddingBottom: "10px", marginBottom: "14px" }}>
          <h3 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>{title}</h3>
          <button type="button" onClick={close} style={{ background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "6px", padding: "4px 10px", fontWeight: "bold", cursor: "pointer" }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function SharedField({ label, value, set, type = "text", placeholder = "" }) {
  return (
    <div style={{ marginBottom: "12px" }}>
      {label && <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", color: "#334155", marginBottom: "4px" }}>{label}</label>}
      <input
        type={type}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => set && set(e.target.value)}
        style={{ width: "100%", padding: "9px 11px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box", fontSize: "13px" }}
      />
    </div>
  );
}

// Detect if opened in TV Player Mode (/tv/1, /tv/2, /player, or ?player=1)
function detectTvPlayerMode() {
  if (typeof window === "undefined") return { isPlayer: false, shortCode: "" };
  const path = window.location.pathname || "";
  const params = new URLSearchParams(window.location.search || "");
  const tvMatch = path.match(/^\/tv\/([^/]+)/i);
  if (tvMatch) {
    return { isPlayer: true, shortCode: decodeURIComponent(tvMatch[1]) };
  }
  if (path.toLowerCase().startsWith("/player") || params.get("player") === "1" || params.get("mode") === "player") {
    const code = params.get("code") || params.get("tv") || localStorage.getItem("tft_short_player_code") || "1";
    return { isPlayer: true, shortCode: code };
  }
  return { isPlayer: false, shortCode: "" };
}

export default function App() {
  const tvMode = useMemo(() => detectTvPlayerMode(), []);

  // If this device opened /tv/1, /tv/2, /tv/3, or /player -> Launch Full-Screen Auto-Play Telugu Focus TV Ads Player immediately!
  if (tvMode.isPlayer) {
    return (
      <div style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", background: "#000", overflow: "hidden", zIndex: 99999 }}>
        <TeluguFocusAdPlayer
          screenId={tvMode.shortCode}
          shortCode={tvMode.shortCode}
          initialShortCode={tvMode.shortCode}
          autoPlay={true}
          fullScreen={true}
          getServerOrigin={() => window.location.origin}
          mediaUrl={(u) => (!u ? "" : /^https?:|^data:|^blob:/i.test(u) ? u : `${window.location.origin}${u.startsWith("/") ? u : "/" + u}`)}
        />
      </div>
    );
  }

  const [token, setToken] = useState(() => localStorage.getItem("tft_token") || "");
  const [username, setUsername] = useState(() => localStorage.getItem("tft_user") || "admin");
  const [loginUser, setLoginUser] = useState("admin");
  const [loginPass, setLoginPass] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [state, setState] = useState({
    areas: [],
    screens: [],
    ads: [],
    playlists: [],
    schedules: [],
    devices: [],
    playback: [],
    franchises: [],
    clients: [],
    billings: [],
    tickers: [],
    socials: [],
    leads: [],
    livePresets: [],
    emergencyTemplates: [],
    broadcastLogs: [],
    socialChannels: [],
    paymentAuditLogs: [],
    reportEmails: ["tv9focus@gmail.com"],
    alerts: [],
    users: [],
    systemSettings: {
      brandName: "TFT ADS MANAGER",
      logoUrl: TFT_DEFAULT_LOGO,
      masterVolume: 85,
      showClock: true,
      showWatermark: true,
      tickerSpeed: 22
    },
    brandSettings: {
      brandName: "TFT ADS MANAGER",
      logoUrl: TFT_DEFAULT_LOGO,
      masterVolume: 85,
      showClock: true,
      showWatermark: true,
      tickerSpeed: 22
    }
  });

  // 19th Category: Short Player Code Remote Control & Live Screen Share States
  const [shortCodeInput, setShortCodeInput] = useState("1");
  const [selectedPlayerData, setSelectedPlayerData] = useState(null);
  const [playerForm, setPlayerForm] = useState({
    name: "Telugu Focus TV #1",
    orientation: "landscape",
    fitMode: "contain",
    volume: 85,
    tickerSpeed: 22,
    autoBootEnabled: true,
    showLogo: true,
    showClock: true,
    tickerEnabled: true,
    emergencyText: ""
  });
  const [screenShareActive, setScreenShareActive] = useState(false);
  const [liveFrame, setLiveFrame] = useState(null);
  const [playerMsg, setPlayerMsg] = useState("");

  const getServerOrigin = () => window.location.origin;

  const mediaUrl = (url) => {
    if (!url) return "";
    const s = String(url);
    if (s.startsWith("http://") || s.startsWith("https://") || s.startsWith("data:") || s.startsWith("blob:")) {
      return s;
    }
    return `${getServerOrigin()}${s.startsWith("/") ? s : "/" + s}`;
  };

  const api = async (url, options = {}) => {
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    const headers = {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    };
    const res = await fetch(`${DEFAULT_API}${url}`, {
      ...options,
      headers
    });
    if (res.status === 401) {
      setToken("");
      localStorage.removeItem("tft_token");
      throw new Error("Session expired");
    }
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error || "Request failed");
    }
    return json;
  };

  const reload = async () => {
    if (!token) return;
    try {
      const data = await api("/state");
      if (data && !data.error) {
        setState(prev => ({
          ...prev,
          ...data,
          systemSettings: data.systemSettings || data.brandSettings || prev.systemSettings,
          brandSettings: data.brandSettings || data.systemSettings || prev.brandSettings
        }));
      }
    } catch (e) {
      console.error("State fetch error:", e);
    }
  };

  useEffect(() => {
    if (token) {
      reload();
    }
  }, [token]);

  useEffect(() => {
    if (!screenShareActive || !shortCodeInput) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${DEFAULT_API}/player-code/${encodeURIComponent(shortCodeInput)}/screen-share/live`);
        const data = await res.json();
        if (data.frame && data.frame.imageBase64) {
          setLiveFrame(data.frame);
        }
      } catch {}
    }, 1500);
    return () => clearInterval(timer);
  }, [screenShareActive, shortCodeInput]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setLoginError("");
    try {
      const res = await fetch(`${DEFAULT_API}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: loginUser, password: loginPass })
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        setLoginError(data.error || "Login failed");
      } else {
        setToken(data.token);
        setUsername(data.username || loginUser);
        localStorage.setItem("tft_token", data.token);
        localStorage.setItem("tft_user", data.username || loginUser);
      }
    } catch {
      setLoginError("Server connection failed");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken("");
    localStorage.removeItem("tft_token");
  };

  const loadPlayerByCode = async (codeOverride) => {
    const code = String(codeOverride ?? shortCodeInput).trim();
    if (!code) return;
    setPlayerMsg("Loading device settings...");
    try {
      const res = await fetch(`${DEFAULT_API}/player-code/${encodeURIComponent(code)}/settings`);
      const data = await res.json();
      setSelectedPlayerData(data);
      const sc = data.screen || {};
      const sys = data.settings || state.systemSettings || {};
      setPlayerForm({
        name: sc.name || `Telugu Focus TV #${code}`,
        orientation: sc.orientation || "landscape",
        fitMode: sc.fitMode || "contain",
        volume: sc.volume ?? sys.masterVolume ?? 85,
        tickerSpeed: sys.tickerSpeed || 22,
        autoBootEnabled: sys.autoBootEnabled !== false,
        showLogo: sys.showWatermark !== false,
        showClock: sys.showClock !== false,
        tickerEnabled: sys.tickerEnabled !== false,
        emergencyText: sys.emergencyActive ? (sys.emergencyText || "") : ""
      });
      setPlayerMsg(
        sc.id
          ? `✅ Connected: ${sc.name} (Short Player Code: ${code})`
          : `ℹ️ Short Player Code #${code} సిద్ధంగా ఉంది — సెట్టింగ్స్ సేవ్ చేస్తే ఆ డివైజ్‌కు వెళ్తాయి.`
      );
    } catch {
      setPlayerMsg("❌ సర్వర్ నుండి వివరాలు లోడ్ కాలేదు.");
    }
  };

  const pushPlayerCodeSettings = async () => {
    const code = String(shortCodeInput).trim();
    if (!code) return;
    setPlayerMsg("Pushing settings to player...");
    try {
      const emText = String(playerForm.emergencyText || "").trim();
      const res = await fetch(`${DEFAULT_API}/player-code/${encodeURIComponent(code)}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...playerForm,
          emergencyActive: emText.length > 0,
          emergencyText: emText
        })
      });
      const data = await res.json();
      if (data.ok) {
        setSelectedPlayerData(data);
        setPlayerMsg(`🚀 Short Player Code #${code} అప్‌డేట్ అయ్యింది! 5 సెకండ్లలోపు డివైజ్‌లో మారుతుంది.`);
        reload();
      }
    } catch {
      setPlayerMsg("❌ అప్‌డేట్ విఫలమైంది.");
    }
  };

  const toggleScreenShare = async (enable) => {
    const code = String(shortCodeInput).trim();
    if (!code) return;
    setScreenShareActive(enable);
    if (!enable) setLiveFrame(null);
    await fetch(`${DEFAULT_API}/player-code/${encodeURIComponent(code)}/screen-share/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: enable })
    });
  };

  const sendPlayerRemoteCommand = async (cmd) => {
    const code = String(shortCodeInput).trim();
    if (!code) return;
    await fetch(`${DEFAULT_API}/player-code/${encodeURIComponent(code)}/settings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ remoteCommand: cmd })
    });
    setPlayerMsg(`⚡ Command "${cmd}" Short Player Code #${code} కు పంపబడింది!`);
  };

  const syncAllPlayersNow = async () => {
    await fetch(`${DEFAULT_API}/player-code/ALL/settings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ forceSync: true })
    });
    setPlayerMsg("⚡ అన్ని Telugu Focus TV Ads Player డివైజ్‌లకు 5 సెకండ్లలోపు అప్‌డేట్ పంపబడింది!");
  };

  const counts = useMemo(() => {
    const screensList = state.screens || [];
    return {
      screens: screensList.length,
      online: screensList.filter(s => s.status === "online").length,
      plays: (state.playback || []).length,
      areas: (state.areas || []).length,
      franchises: (state.franchises || []).length,
      clients: (state.clients || []).length,
      ads: (state.ads || []).length,
      playlists: (state.playlists || []).length
    };
  }, [state]);

  const activeClientsCount = useMemo(
    () => (state.clients || []).filter(c => c.status !== "Expired").length,
    [state.clients]
  );

  const sharedProps = useMemo(() => ({
    data: state,
    state,
    counts,
    activeClientsCount,
    token,
    reload,
    refreshState: reload,
    api,
    apiFetch: api,
    setPage,
    onNavigate: setPage,
    getServerOrigin,
    mediaUrl,
    Modal: SharedModal,
    Field: SharedField
  }), [state, counts, activeClientsCount, token]);

  if (!token) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)", fontFamily: "system-ui, sans-serif", padding: 16 }}>
        <form onSubmit={handleLogin} style={{ background: "#fff", padding: 32, borderRadius: 16, width: "100%", maxWidth: 400, boxShadow: "0 20px 50px rgba(0,0,0,0.4)" }}>
          <div style={{ textAlign: "center", marginBottom: 20 }}>
            <img src={TFT_DEFAULT_LOGO} alt="TFT ADS MANAGER" style={{ height: 48, borderRadius: 8 }} />
            <h2 style={{ margin: "12px 0 4px", color: "#0f172a" }}>TFT ADS MANAGER</h2>
            <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>Admin & Telugu Focus TV Network Login</p>
          </div>
          {loginError && (
            <div style={{ background: "#fef2f2", color: "#dc2626", padding: 10, borderRadius: 8, fontSize: 13, marginBottom: 14, border: "1px solid #fecaca" }}>
              {loginError}
            </div>
          )}
          <div style={{ marginBottom: 14 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Username</label>
            <input
              type="text"
              value={loginUser}
              onChange={(e) => setLoginUser(e.target.value)}
              required
              style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", boxSizing: "border-box" }}
            />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Password</label>
            <input
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              placeholder="Enter password"
              required
              style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", boxSizing: "border-box" }}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            style={{ width: "100%", padding: 12, background: "#1d4ed8", color: "#fff", border: "none", borderRadius: 8, fontWeight: "bold", fontSize: 15, cursor: "pointer" }}
          >
            {loading ? "Logging in..." : "Login to Dashboard"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#f1f5f9", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <aside style={{ width: sidebarOpen ? 265 : 70, background: "#0f172a", color: "#fff", transition: "width 0.2s", display: "flex", flexDirection: "column", flexShrink: 0 }}>
        <div style={{ padding: "16px 14px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {sidebarOpen && (
            <div style={{ fontWeight: 800, fontSize: 15, color: "#facc15" }}>
              {state.brandSettings?.brandName || "TFT ADS MANAGER"}
            </div>
          )}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            style={{ background: "#1e293b", color: "#fff", border: "none", borderRadius: 6, padding: "6px 10px", cursor: "pointer" }}
          >
            ☰
          </button>
        </div>

        <nav style={{ flex: 1, overflowY: "auto", padding: "10px 8px" }}>
          {CATEGORIES.map((cat) => {
            const isActive = page === cat.id;
            const isPlayerCat = cat.id === "tft_player_control";
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setPage(cat.id);
                  if (isPlayerCat) loadPlayerByCode(shortCodeInput);
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 12px",
                  marginBottom: 4,
                  border: "none",
                  borderRadius: 8,
                  cursor: "pointer",
                  textAlign: "left",
                  fontSize: 13,
                  fontWeight: isActive || isPlayerCat ? 700 : 500,
                  color: "#fff",
                  background: isActive
                    ? "#2563eb"
                    : isPlayerCat
                    ? "linear-gradient(90deg, #1e40af, #6d28d9)"
                    : "transparent"
                }}
              >
                <span>{cat.icon}</span>
                {sidebarOpen && <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{cat.label}</span>}
              </button>
            );
          })}
        </nav>

        <div style={{ padding: 12, borderTop: "1px solid #1e293b", fontSize: 12 }}>
          {sidebarOpen && <div style={{ color: "#94a3b8", marginBottom: 8 }}>Logged in: <b style={{ color: "#fff" }}>{username}</b></div>}
          <button
            onClick={handleLogout}
            style={{ width: "100%", padding: 8, background: "#dc2626", color: "#fff", border: "none", borderRadius: 6, fontWeight: "bold", cursor: "pointer" }}
          >
            {sidebarOpen ? "Logout" : "🚪"}
          </button>
        </div>
      </aside>

      <main style={{ flex: 1, padding: 20, overflowY: "auto" }}>
        {page === "dashboard" && <Dashboard {...sharedProps} />}
        {page === "live" && <LiveCenter {...sharedProps} />}
        {page === "areas" && <Areas {...sharedProps} />}
        {page === "screens" && <Screens {...sharedProps} />}
        {page === "ads" && <Ads {...sharedProps} />}
        {page === "playlists" && <Playlists {...sharedProps} />}
        {page === "schedules" && <Schedules {...sharedProps} />}
        {page === "tickers" && <FlashNews {...sharedProps} />}
        {page === "social" && <SocialMedia {...sharedProps} />}
        {page === "brand" && <BrandLayoutSettings {...sharedProps} />}
        {page === "franchise" && <Franchise {...sharedProps} />}
        {page === "crm" && <CRM {...sharedProps} />}
        {page === "billing" && <Billing {...sharedProps} />}
        {page === "leads" && <MarketingLeads {...sharedProps} />}
        {page === "ai" && <AITools {...sharedProps} />}
        {page === "reports" && <Reports {...sharedProps} />}
        {page === "alerts" && <Reports {...sharedProps} />}
        {page === "settings" && <Settings {...sharedProps} />}

        {/* 19th Category: Telugu Focus TV Ads Player (Full Remote Control + Short Player Code + Live Screen Share + Built-in Player) */}
        {page === "tft_player_control" && (
          <div style={{ maxWidth: 1150, margin: "0 auto" }}>
            <div style={{ background: "#0f172a", color: "#fff", padding: "20px 24px", borderRadius: 12, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div>
                <h2 style={{ margin: 0, color: "#facc15" }}>📺 Telugu Focus TV Ads Player — Remote Controller & Screen Share</h2>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "#cbd5e1" }}>
                  Short Player Code (1, 2, 3...) ఎంటర్ చేసి ఏ డివైజ్ సెట్టింగ్స్ అయినా ఆపరేట్ చేయండి • 5 సెకండ్లలోపు ఆటో-సింక్
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  onClick={() => window.open(`${getServerOrigin()}/tv/${shortCodeInput || "1"}`, "_blank", "noopener,noreferrer")}
                  style={{ background: "#2563eb", color: "#fff", border: "none", padding: "11px 16px", borderRadius: 8, fontWeight: "bold", cursor: "pointer" }}
                >
                  ▶ Launch TV #{shortCodeInput || "1"} Player
                </button>
                <button
                  onClick={syncAllPlayersNow}
                  style={{ background: "#16a34a", color: "#fff", border: "none", padding: "11px 18px", borderRadius: 8, fontWeight: "bold", cursor: "pointer" }}
                >
                  ⚡ Sync Ads to All TVs Now (&lt; 5s)
                </button>
              </div>
            </div>

            <div style={{ background: "#fff", padding: 20, borderRadius: 12, marginTop: 16, boxShadow: "0 2px 10px rgba(0,0,0,0.06)" }}>
              <label style={{ display: "block", fontWeight: 700, marginBottom: 8 }}>
                Short Player Code ఎంటర్ చేయండి (ఉదా: TV 1 కి 1, TV 2 కి 2):
              </label>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <input
                  type="text"
                  value={shortCodeInput}
                  onChange={(e) => setShortCodeInput(e.target.value)}
                  placeholder="Short Player Code (1, 2, 3...)"
                  style={{ padding: "10px 14px", fontSize: 16, border: "2px solid #2563eb", borderRadius: 8, width: 250 }}
                />
                <button
                  onClick={() => loadPlayerByCode()}
                  style={{ background: "#2563eb", color: "#fff", border: "none", padding: "11px 20px", borderRadius: 8, fontWeight: "bold", cursor: "pointer" }}
                >
                  🔍 Open Player Settings
                </button>
                <button
                  onClick={() => toggleScreenShare(!screenShareActive)}
                  style={{ background: screenShareActive ? "#dc2626" : "#7c3aed", color: "#fff", border: "none", padding: "11px 18px", borderRadius: 8, fontWeight: "bold", cursor: "pointer" }}
                >
                  {screenShareActive ? "⏹ Stop Screen Share" : "🖥️ Live Screen Share (డివైజ్ స్క్రీన్ చూడండి)"}
                </button>
              </div>

              {playerMsg && (
                <div style={{ marginTop: 12, padding: 10, background: "#eff6ff", color: "#1e40af", borderRadius: 8, fontSize: 13, fontWeight: 600 }}>
                  {playerMsg}
                </div>
              )}

              {screenShareActive && (
                <div style={{ marginTop: 18, background: "#090d16", padding: 16, borderRadius: 10, textAlign: "center" }}>
                  <div style={{ color: "#4ade80", fontWeight: "bold", fontSize: 13, marginBottom: 10 }}>
                    {liveFrame
                      ? `🟢 LIVE SCREEN: ${liveFrame.deviceName} • Now Playing: ${liveFrame.currentAd || "Active Ads"}`
                      : `📡 Short Player Code #${shortCodeInput} స్క్రీన్ షేరింగ్ కోసం కనెక్ట్ అవుతోంది...`}
                  </div>
                  {liveFrame?.imageBase64 ? (
                    <img
                      src={liveFrame.imageBase64.startsWith("data:") ? liveFrame.imageBase64 : `data:image/jpeg;base64,${liveFrame.imageBase64}`}
                      alt="Live TV Screen"
                      style={{ width: "100%", maxHeight: 420, objectFit: "contain", borderRadius: 8, background: "#000" }}
                    />
                  ) : (
                    <div style={{ padding: 40, color: "#94a3b8", fontSize: 14 }}>
                      డివైజ్ లో Telugu Focus TV Ads Player యాప్ ఓపెన్ అయి ఉన్నప్పుడు ఇక్కడ లైవ్ స్క్రీన్ కనిపిస్తుంది.
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 16, marginTop: 20 }}>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>TV / Device Name:</label>
                  <input
                    type="text"
                    value={playerForm.name}
                    onChange={(e) => setPlayerForm({ ...playerForm, name: e.target.value })}
                    style={{ width: "100%", padding: 9, marginTop: 4, borderRadius: 6, border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Screen Orientation:</label>
                  <select
                    value={playerForm.orientation}
                    onChange={(e) => setPlayerForm({ ...playerForm, orientation: e.target.value })}
                    style={{ width: "100%", padding: 9, marginTop: 4, borderRadius: 6, border: "1px solid #cbd5e1" }}
                  >
                    <option value="landscape">Landscape (అడ్డంగా 16:9)</option>
                    <option value="portrait">Portrait (నిలువుగా 9:16)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Video Fit Mode:</label>
                  <select
                    value={playerForm.fitMode}
                    onChange={(e) => setPlayerForm({ ...playerForm, fitMode: e.target.value })}
                    style={{ width: "100%", padding: 9, marginTop: 4, borderRadius: 6, border: "1px solid #cbd5e1" }}
                  >
                    <option value="contain">Fit Screen (Contain)</option>
                    <option value="cover">Full Stretch (Cover)</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Player Volume: {playerForm.volume}%</label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={playerForm.volume}
                    onChange={(e) => setPlayerForm({ ...playerForm, volume: Number(e.target.value) })}
                    style={{ width: "100%", marginTop: 10 }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Ticker Speed:</label>
                  <input
                    type="number"
                    min="5"
                    max="60"
                    value={playerForm.tickerSpeed}
                    onChange={(e) => setPlayerForm({ ...playerForm, tickerSpeed: Number(e.target.value) })}
                    style={{ width: "100%", padding: 9, marginTop: 4, borderRadius: 6, border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Player Features:</label>
                  <div style={{ marginTop: 8, display: "flex", gap: 10, flexWrap: "wrap", fontSize: 13 }}>
                    <label><input type="checkbox" checked={playerForm.autoBootEnabled} onChange={(e) => setPlayerForm({ ...playerForm, autoBootEnabled: e.target.checked })} /> Auto-Boot</label>
                    <label><input type="checkbox" checked={playerForm.showLogo} onChange={(e) => setPlayerForm({ ...playerForm, showLogo: e.target.checked })} /> Watermark</label>
                    <label><input type="checkbox" checked={playerForm.showClock} onChange={(e) => setPlayerForm({ ...playerForm, showClock: e.target.checked })} /> Clock</label>
                    <label><input type="checkbox" checked={playerForm.tickerEnabled} onChange={(e) => setPlayerForm({ ...playerForm, tickerEnabled: e.target.checked })} /> Ticker</label>
                  </div>
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={{ fontSize: 13, fontWeight: 700 }}>Breaking / Emergency Alert Message:</label>
                  <input
                    type="text"
                    value={playerForm.emergencyText}
                    onChange={(e) => setPlayerForm({ ...playerForm, emergencyText: e.target.value })}
                    placeholder="Type breaking alert text (leave empty to turn off)"
                    style={{ width: "100%", padding: 9, marginTop: 4, borderRadius: 6, border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div style={{ marginTop: 20, display: "flex", gap: 12, flexWrap: "wrap" }}>
                <button
                  onClick={pushPlayerCodeSettings}
                  style={{ background: "#0f172a", color: "#fff", border: "none", padding: "12px 24px", borderRadius: 8, fontWeight: "bold", cursor: "pointer" }}
                >
                  💾 Save & Push to Player Now (&lt; 5s)
                </button>
                <button
                  onClick={() => sendPlayerRemoteCommand("REBOOT_PLAYER")}
                  style={{ background: "#dc2626", color: "#fff", border: "none", padding: "12px 18px", borderRadius: 8, fontWeight: "bold", cursor: "pointer" }}
                >
                  🔄 Restart Player App
                </button>
                <button
                  onClick={() => sendPlayerRemoteCommand("CLEAR_CACHE")}
                  style={{ background: "#d97706", color: "#fff", border: "none", padding: "12px 18px", borderRadius: 8, fontWeight: "bold", cursor: "pointer" }}
                >
                  🧹 Clear Player Cache
                </button>
              </div>
            </div>

            <div style={{ marginTop: 20 }}>
              <TeluguFocusAdPlayer {...sharedProps} initialShortCode={shortCodeInput} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
