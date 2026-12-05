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

  if (tvMode.isPlayer) {
    return (
      <iframe
        src={`/player?code=${encodeURIComponent(tvMode.shortCode)}&autoplay=1`}
        title="Telugu Focus TV Ads Player"
        allow="autoplay; fullscreen"
        style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", border: "none", background: "#000", zIndex: 99999 }}
      />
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
    systemSettings: { brandName: "TFT ADS MANAGER", logoUrl: TFT_DEFAULT_LOGO, masterVolume: 5, showClock: true, showWatermark: true, tickerSpeed: 22 },
    brandSettings: { brandName: "TFT ADS MANAGER", logoUrl: TFT_DEFAULT_LOGO, masterVolume: 5, showClock: true, showWatermark: true, tickerSpeed: 22 }
  });

  const [shortCodeInput, setShortCodeInput] = useState("1");
  const [screenShareActive, setScreenShareActive] = useState(false);
  const [liveFrame, setLiveFrame] = useState(null);

  const getServerOrigin = () => window.location.origin;
  const mediaUrl = (url) => {
    if (!url) return "";
    const s = String(url);
    return /^https?:|^data:|^blob:/i.test(s) ? s : `${getServerOrigin()}${s.startsWith("/") ? s : "/" + s}`;
  };

  // Auto-compress any Image or Video > 9.5 MB down to under 10 MB before uploading
  const compressFileUnder10MB = async (file) => {
    const MAX_BYTES = 9.5 * 1024 * 1024;
    if (!file || file.size <= MAX_BYTES) return file;

    if (file.type.startsWith("image/")) {
      return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          const scale = Math.min(1, 1920 / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              if (blob && blob.size < file.size) {
                resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
              } else {
                resolve(file);
              }
            },
            "image/jpeg",
            0.78
          );
        };
        img.onerror = () => resolve(file);
        img.src = url;
      });
    }

    if (file.type.startsWith("video/") && typeof MediaRecorder !== "undefined") {
      try {
        return await new Promise((resolve) => {
          const video = document.createElement("video");
          const srcUrl = URL.createObjectURL(file);
          video.src = srcUrl;
          video.muted = true;
          video.playsInline = true;

          video.onloadedmetadata = () => {
            const dur = Math.max(1, Math.min(video.duration || 15, 120));
            const targetBitsPerSec = Math.max(450000, Math.min(2200000, Math.floor((7.5 * 8 * 1024 * 1024) / dur)));
            const scale = Math.min(1, 1280 / Math.max(video.videoWidth || 1280, video.videoHeight || 720));
            const canvas = document.createElement("canvas");
            canvas.width = Math.round((video.videoWidth || 1280) * scale);
            canvas.height = Math.round((video.videoHeight || 720) * scale);
            const ctx = canvas.getContext("2d");

            const stream = canvas.captureStream(24);
            const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8") ? "video/webm;codecs=vp8" : "video/webm";
            const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: targetBitsPerSec });
            const chunks = [];
            recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
            recorder.onstop = () => {
              URL.revokeObjectURL(srcUrl);
              const outBlob = new Blob(chunks, { type: "video/webm" });
              if (outBlob.size > 0 && outBlob.size <= MAX_BYTES) {
                resolve(new File([outBlob], file.name.replace(/\.[^.]+$/, ".webm"), { type: "video/webm" }));
              } else {
                resolve(file);
              }
            };

            video.play().then(() => {
              recorder.start(250);
              const draw = () => {
                if (video.paused || video.ended) {
                  if (recorder.state !== "inactive") recorder.stop();
                  return;
                }
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                requestAnimationFrame(draw);
              };
              draw();
            }).catch(() => {
              URL.revokeObjectURL(srcUrl);
              resolve(file);
            });
          };
          video.onerror = () => {
            URL.revokeObjectURL(srcUrl);
            resolve(file);
          };
        });
      } catch {
        return file;
      }
    }

    return file;
  };

  const api = async (url, options = {}) => {
    let bodyToSend = options.body;
    const isFormData = typeof FormData !== "undefined" && bodyToSend instanceof FormData;

    if (isFormData && bodyToSend.has("file")) {
      const rawFile = bodyToSend.get("file");
      if (rawFile && rawFile.size > 9.5 * 1024 * 1024) {
        const compressed = await compressFileUnder10MB(rawFile);
        const nextFd = new FormData();
        for (const [k, v] of bodyToSend.entries()) {
          nextFd.append(k, k === "file" ? compressed : v);
        }
        bodyToSend = nextFd;
      }
    }

    const headers = {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    };
    const res = await fetch(`${DEFAULT_API}${url}`, {
      ...options,
      body: bodyToSend,
      headers
    });
    if (res.status === 401) {
      setToken("");
      localStorage.removeItem("tft_token");
      throw new Error("Session expired");
    }
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error || "Request failed");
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
    if (token) reload();
  }, [token]);

  useEffect(() => {
    if (!screenShareActive || !shortCodeInput) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${DEFAULT_API}/player-code/${encodeURIComponent(shortCodeInput)}/screen-share/live`);
        const data = await res.json();
        if (data.frame && data.frame.imageBase64) setLiveFrame(data.frame);
      } catch {}
    }, 1500);
    return () => clearInterval(timer);
  }, [screenShareActive, shortCodeInput]);

  const toggleScreenShare = async (enable) => {
    const code = String(shortCodeInput).trim() || "1";
    setScreenShareActive(enable);
    if (!enable) setLiveFrame(null);
    await fetch(`${DEFAULT_API}/player-code/${encodeURIComponent(code)}/screen-share/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: enable })
    });
  };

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
            <input type="text" value={loginUser} onChange={(e) => setLoginUser(e.target.value)} required style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Password</label>
            <input type="password" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} placeholder="Enter password" required style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
          </div>
          <button type="submit" disabled={loading} style={{ width: "100%", padding: 12, background: "#1d4ed8", color: "#fff", border: "none", borderRadius: 8, fontWeight: "bold", fontSize: 15, cursor: "pointer" }}>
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
          {sidebarOpen && <div style={{ fontWeight: 800, fontSize: 15, color: "#facc15" }}>{state.brandSettings?.brandName || "TFT ADS MANAGER"}</div>}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} style={{ background: "#1e293b", color: "#fff", border: "none", borderRadius: 6, padding: "6px 10px", cursor: "pointer" }}>☰</button>
        </div>

        <nav style={{ flex: 1, overflowY: "auto", padding: "10px 8px" }}>
          {CATEGORIES.map((cat) => {
            const isActive = page === cat.id;
            const isPlayerCat = cat.id === "tft_player_control";
            return (
              <button
                key={cat.id}
                onClick={() => setPage(cat.id)}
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
                  background: isActive ? "#2563eb" : isPlayerCat ? "linear-gradient(90deg, #1e40af, #6d28d9)" : "transparent"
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
          <button onClick={handleLogout} style={{ width: "100%", padding: 8, background: "#dc2626", color: "#fff", border: "none", borderRadius: 6, fontWeight: "bold", cursor: "pointer" }}>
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

        {page === "tft_player_control" && (
          <div style={{ maxWidth: 1150, margin: "0 auto" }}>
            <div style={{ background: "#0f172a", color: "#fff", padding: "16px 22px", borderRadius: 12, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <h3 style={{ margin: 0, color: "#facc15" }}>🖥️ Live Screen Share (షార్ట్ ప్లేయర్ కోడ్ ద్వారా డివైజ్ స్క్రీన్ చూడండి)</h3>
                <small style={{ color: "#cbd5e1" }}>Short Player Code ఎంటర్ చేసి Live Screen Share నొక్కితే ఆ టీవీ స్క్రీన్ ఇక్కడ లైవ్‌లో కనిపిస్తుంది.</small>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="text"
                  value={shortCodeInput}
                  onChange={(e) => setShortCodeInput(e.target.value)}
                  placeholder="Code (1, 2, 3...)"
                  style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #475569", width: 130, fontWeight: "bold" }}
                />
                <button
                  onClick={() => toggleScreenShare(!screenShareActive)}
                  style={{ background: screenShareActive ? "#dc2626" : "#7c3aed", color: "#fff", border: "none", padding: "9px 16px", borderRadius: 8, fontWeight: "bold", cursor: "pointer" }}
                >
                  {screenShareActive ? "⏹ Stop Screen Share" : "🖥️ Start Live Screen Share"}
                </button>
              </div>
            </div>

            {screenShareActive && (
              <div style={{ marginBottom: 18, background: "#090d16", padding: 16, borderRadius: 12, textAlign: "center" }}>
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
                  <div style={{ padding: 36, color: "#94a3b8", fontSize: 14 }}>
                    డివైజ్ లో Telugu Focus TV Ads Player యాప్ ఓపెన్ అయి ఉన్నప్పుడు ఇక్కడ లైవ్ స్క్రీన్ కనిపిస్తుంది.
                  </div>
                )}
              </div>
            )}

            <TeluguFocusAdPlayer {...sharedProps} />
          </div>
        )}
      </main>
    </div>
  );
}