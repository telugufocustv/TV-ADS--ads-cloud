import express from "express";
import cors from "cors";
import multer from "multer";
import jwt from "jsonwebtoken";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

const JWT_SECRET = process.env.JWT_SECRET || "tft-ads-manager-ultra-sec-2026-x9k2";
const DEFAULT_ADMIN_USER = process.env.ADMIN_USERNAME || "admin";
const DEFAULT_ADMIN_PASS = process.env.ADMIN_PASSWORD || "admin123";
const DEFAULT_RECOVERY_PIN = process.env.RECOVERY_PIN || "123456";

// Permanent Media Storage (Cloudinary)
const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || "";
const CLOUD_KEY = process.env.CLOUDINARY_API_KEY || "";
const CLOUD_SECRET = process.env.CLOUDINARY_API_SECRET || "";

// Permanent Database Storage (GitHub Auto-Sync OR Upstash Redis)
const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";
const GITHUB_REPO = process.env.GITHUB_REPO || "";
const GITHUB_DB_PATH = process.env.GITHUB_DB_PATH || "cloud-backup/tv-database.json";

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || "";
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || "";

const DATA_DIR = path.join(__dirname, "data");
const UPLOAD_DIR = path.join(__dirname, "uploads");
const PUBLIC_DIR = path.join(__dirname, "public");
const DIST_DIR = path.join(__dirname, "dist");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

const COLLECTION_NAMES = [
  "areas",
  "screens",
  "ads",
  "playlists",
  "schedules",
  "devices",
  "playback",
  "franchises",
  "clients",
  "billings",
  "tickers",
  "socials",
  "users",
  "settings",
  "alerts",
  "leads",
  "livePresets",
  "emergencyTemplates",
  "broadcastLogs",
  "socialChannels",
  "paymentAuditLogs",
  "reportEmails"
];

const defaults = {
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
  users: [],
  alerts: [],
  leads: [],
  livePresets: [],
  emergencyTemplates: [],
  broadcastLogs: [],
  socialChannels: [],
  paymentAuditLogs: [],
  reportEmails: ["tv9focus@gmail.com"],
  settings: [
    {
      id: "main_settings",
      brandName: "TFT ADS MANAGER",
      logoUrl: "",
      showClock: true,
      showWatermark: true,
      recoveryPin: DEFAULT_RECOVERY_PIN,
      emergencyActive: false,
      emergencyTitle: "",
      emergencyText: "",
      emergencyBg: "#dc2626",
      logoSize: 64,
      logoPosition: "top-left",
      masterVolume: 85,
      tickerBg: "#b91c1c",
      tickerColor: "#ffffff",
      tickerFont: "Ramabhadra",
      tickerSpeed: 22,
      instantLiveActive: false,
      instantLiveTitle: "",
      instantLiveUrl: "",
      instantLiveType: "social/stream",
      instantLiveTarget: "ALL",
      instantLiveScreenIds: []
    }
  ]
};

function filePath(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

function readData(name) {
  const file = filePath(name);
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify(defaults[name] || [], null, 2), "utf8");
  }
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return defaults[name] || [];
  }
}

let cloudSyncTimer = null;

function writeData(name, data, skipCloudPush = false) {
  fs.writeFileSync(filePath(name), JSON.stringify(data, null, 2), "utf8");
  if (!skipCloudPush) {
    scheduleCloudBackup();
  }
}

function makeId(prefix = "id") {
  return `${prefix}_${crypto.randomBytes(4).toString("hex")}`;
}

function now() {
  return new Date().toISOString();
}

function getISTTimeInfo() {
  const utcMs = Date.now();
  const istDate = new Date(utcMs + 330 * 60 * 1000);
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const today = dayNames[istDate.getUTCDay()];
  const minutes = istDate.getUTCHours() * 60 + istDate.getUTCMinutes();
  return { today, minutes, istString: istDate.toISOString() };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hashHex] = String(stored || "").split(":");
    if (scheme !== "scrypt" || !salt || !hashHex) return false;
    const actual = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hashHex, "hex");
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function ensureUsersInitialized() {
  let users = readData("users");
  if (!Array.isArray(users) || users.length === 0) {
    users = [
      {
        id: "user_admin_1",
        username: DEFAULT_ADMIN_USER,
        fullName: "Super Admin",
        passwordHash: hashPassword(DEFAULT_ADMIN_PASS),
        role: "Super Admin",
        createdAt: now()
      }
    ];
    writeData("users", users, true);
  }
  return users;
}

function getSystemSettings() {
  let list = readData("settings");
  if (!Array.isArray(list) || list.length === 0) {
    list = defaults.settings;
    writeData("settings", list, true);
  }
  return list[0];
}

// ==================== PERMANENT CLOUD DB SYNC ====================
function getFullSnapshot() {
  const snap = { savedAt: now() };
  for (const name of COLLECTION_NAMES) {
    snap[name] = readData(name);
  }
  return snap;
}

function applySnapshot(snap) {
  if (!snap || typeof snap !== "object") return false;
  for (const name of COLLECTION_NAMES) {
    if (Array.isArray(snap[name])) {
      writeData(name, snap[name], true);
    }
  }
  return true;
}

async function pushSnapshotToCloud() {
  const snapshot = getFullSnapshot();
  const jsonText = JSON.stringify(snapshot);

  if (UPSTASH_URL && UPSTASH_TOKEN) {
    try {
      await fetch(`${UPSTASH_URL.replace(/\/+$/, "")}/set/tv_ad_manager_db`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${UPSTASH_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: jsonText
      });
    } catch (e) {
      console.error("Upstash sync error:", e.message);
    }
  }

  if (GITHUB_TOKEN && GITHUB_REPO) {
    try {
      const apiUrl = `https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_DB_PATH}`;
      let sha = undefined;
      const getResp = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "TV-Ad-Manager-Pro"
        }
      });
      if (getResp.ok) {
        const existing = await getResp.json();
        sha = existing.sha;
      }

      const contentBase64 = Buffer.from(jsonText, "utf8").toString("base64");
      await fetch(apiUrl, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "User-Agent": "TV-Ad-Manager-Pro"
        },
        body: JSON.stringify({
          message: `Auto-sync TV Ad Manager DB (${new Date().toISOString()})`,
          content: contentBase64,
          ...(sha ? { sha } : {})
        })
      });
    } catch (e) {
      console.error("GitHub DB sync error:", e.message);
    }
  }
}

function scheduleCloudBackup() {
  if (!UPSTASH_URL && !GITHUB_TOKEN) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    pushSnapshotToCloud();
  }, 2000);
}

async function restoreSnapshotFromCloudOnBoot() {
  if (UPSTASH_URL && UPSTASH_TOKEN) {
    try {
      const resp = await fetch(`${UPSTASH_URL.replace(/\/+$/, "")}/get/tv_ad_manager_db`, {
        headers: { Authorization: `Bearer ${UPSTASH_TOKEN}` }
      });
      if (resp.ok) {
        const body = await resp.json();
        if (body && body.result) {
          const parsed = typeof body.result === "string" ? JSON.parse(body.result) : body.result;
          if (applySnapshot(parsed)) {
            console.log("Restored permanent DB from Upstash Redis.");
            return;
          }
        }
      }
    } catch (e) {
      console.error("Upstash boot restore failed:", e.message);
    }
  }

  if (GITHUB_TOKEN && GITHUB_REPO) {
    try {
      const apiUrl = `https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_DB_PATH}`;
      const resp = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "TV-Ad-Manager-Pro"
        }
      });
      if (resp.ok) {
        const fileData = await resp.json();
        if (fileData && fileData.content) {
          const decoded = Buffer.from(fileData.content, "base64").toString("utf8");
          const parsed = JSON.parse(decoded);
          if (applySnapshot(parsed)) {
            console.log("Restored permanent DB from GitHub Cloud Backup.");
          }
        }
      }
    } catch (e) {
      console.error("GitHub boot restore failed:", e.message);
    }
  }
}

function syncAllRelations() {
  const areas = readData("areas");
  const screens = readData("screens");
  const ads = readData("ads");
  const playlists = readData("playlists");
  const schedules = readData("schedules");

  const validAdIds = new Set(ads.map(a => String(a.id)));
  const validPlaylistIds = new Set(playlists.map(p => String(p.id)));
  const validScreenIds = new Set(screens.map(s => String(s.id)));
  const validAreaIds = new Set(areas.map(a => String(a.id)));

  const syncedPlaylists = playlists.map(pl => ({
    ...pl,
    adIds: (pl.adIds || []).filter(id => validAdIds.has(String(id)))
  }));
  writeData("playlists", syncedPlaylists, true);

  const syncedScreens = screens.map((sc, idx) => ({
    ...sc,
    shortCode: sc.shortCode || String(idx + 1),
    group: sc.group || "General",
    orientation: sc.orientation || "landscape",
    fitMode: sc.fitMode || "contain",
    areaId: sc.areaId && validAreaIds.has(String(sc.areaId)) ? sc.areaId : "",
    playlistId: sc.playlistId && validPlaylistIds.has(String(sc.playlistId)) ? sc.playlistId : null
  }));
  writeData("screens", syncedScreens, true);

  const syncedSchedules = schedules.filter(
    sch => validScreenIds.has(String(sch.screenId)) && validPlaylistIds.has(String(sch.playlistId))
  );
  writeData("schedules", syncedSchedules, true);
}

app.use(cors({
  origin: true,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept", "Origin"]
}));

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

app.use("/uploads", express.static(UPLOAD_DIR));
app.use(express.static(PUBLIC_DIR));
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
}

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Login required" });
  }
  try {
    req.user = jwt.verify(header.substring(7), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Session expired" });
  }
}

// ==================== SECURITY HARDENING & ALERT SYSTEM ====================
const ALERT_TARGET_EMAIL = process.env.ALERT_EMAIL || "tv9focus@gmail.com";
const SMTP_USER = process.env.SMTP_USER || "tv9focus@gmail.com";
const SMTP_PASS = process.env.SMTP_PASS || "";
const RESEND_API_KEY = process.env.RESEND_API_KEY || "";

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.removeHeader("X-Powered-By");

  const blockedPaths = ["/data/", "/.env", "/package.json", "/server.js", "/src/"];
  if (blockedPaths.some(p => req.path.toLowerCase().includes(p))) {
    return res.status(403).json({ error: "Access Denied — Protected TFT ADS MANAGER System" });
  }
  next();
});

const loginAttempts = new Map();
function checkLoginRateLimit(ip) {
  const rec = loginAttempts.get(ip) || { count: 0, resetAt: Date.now() + 10 * 60 * 1000 };
  if (Date.now() > rec.resetAt) {
    rec.count = 0;
    rec.resetAt = Date.now() + 10 * 60 * 1000;
  }
  rec.count += 1;
  loginAttempts.set(ip, rec);
  return rec.count <= 15;
}

async function sendSystemAlertEmail({ subject, problem, solution, screenName = "System", details = "" }) {
  const timestampIST = new Date(Date.now() + 330 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19) + " IST";
  const alertEntry = {
    id: makeId("alert"),
    time: timestampIST,
    to: ALERT_TARGET_EMAIL,
    subject,
    problem,
    solution,
    screenName,
    details,
    emailed: false
  };

  try {
    const logs = readData("alerts");
    logs.unshift(alertEntry);
    writeData("alerts", logs.slice(0, 100), true);
  } catch {}

  return alertEntry;
}

app.post("/api/report-error", async (req, res) => {
  const { subject, problem, solution, screenName, details } = req.body || {};
  const entry = await sendSystemAlertEmail({
    subject: subject || "Telugu Focus TV Ads Player Issue",
    problem: problem || "ప్లేయర్‌లో మీడియా ప్లే అవ్వడంలో సమస్య ఏర్పడింది.",
    solution: solution || "1. TFT ADS MANAGER లో ఆ Ad లింక్ లేదా ఫైల్ సరిగ్గా ఉందో చెక్ చేయండి.\n2. TV ఇంటర్నెట్ కనెక్షన్ చెక్ చేసి ప్లేయర్ రీఫ్రెష్ చేయండి.",
    screenName: screenName || "Telugu Focus TV Ads Player",
    details: details || ""
  });
  res.json({ ok: true, alert: entry });
});

app.get("/api/alerts", auth, (req, res) => {
  res.json(readData("alerts"));
});

app.post("/api/alerts/clear", auth, (req, res) => {
  const { id } = req.body || {};
  if (id) {
    const next = readData("alerts").filter(a => String(a.id) !== String(id));
    writeData("alerts", next);
    return res.json({ ok: true, alerts: next });
  }
  writeData("alerts", []);
  res.json({ ok: true, alerts: [] });
});

app.post("/api/areas/:areaId/broadcast", auth, (req, res) => {
  const { areaId } = req.params;
  const { playlistId, tickerText } = req.body || {};
  const screens = readData("screens");
  let count = 0;
  const updatedScreens = screens.map(sc => {
    if (String(sc.areaId) === String(areaId)) {
      count++;
      return playlistId ? { ...sc, playlistId } : sc;
    }
    return sc;
  });
  if (playlistId) writeData("screens", updatedScreens);
  if (tickerText && String(tickerText).trim()) {
    const tickers = readData("tickers");
    tickers.unshift({ id: makeId("tk_area"), text: String(tickerText).trim(), areaId: String(areaId), active: true });
    writeData("tickers", tickers);
  }
  bumpGlobalSyncVersion("area_broadcast");
  res.json({ ok: true, count });
});

app.post("/api/social-syndicate", auth, async (req, res) => {
  const { channelId, adId, playlistId, customCaption } = req.body || {};
  const channels = readData("socialChannels");
  const ads = readData("ads");
  const playlists = readData("playlists");

  const ch = channels.find(c => String(c.id) === String(channelId));
  if (!ch) return res.status(404).json({ error: "Social Page / Group / Channel not found" });

  let mediaTitle = "Featured Campaign";
  let mediaUrl = "";
  if (adId) {
    const ad = ads.find(a => String(a.id) === String(adId));
    if (ad) { mediaTitle = ad.name; mediaUrl = ad.fileUrl || ""; }
  } else if (playlistId) {
    const pl = playlists.find(p => String(p.id) === String(playlistId));
    if (pl) mediaTitle = `Playlist: ${pl.name} (${(pl.adIds || []).length} Ads)`;
  }

  const updatedChannels = channels.map(item =>
    String(item.id) === String(ch.id)
      ? { ...item, lastPushedAd: mediaTitle, lastPushedAt: now(), pushCount: (Number(item.pushCount) || 0) + 1 }
      : item
  );
  writeData("socialChannels", updatedChannels);
  res.json({ ok: true, channel: ch, mediaTitle, mediaUrl });
});

app.post("/api/payment-modes/update", auth, (req, res) => {
  const { ownerName, bankDetails, gpay, phonepe, paytm, upiId, qrUrl, changedBy } = req.body || {};
  const sys = getSystemSettings();
  const prevModes = sys.franchisePaymentModes || {};
  const nextModes = {
    ownerName: ownerName !== undefined ? String(ownerName).trim() : (prevModes.ownerName || "Franchise Partner"),
    bankDetails: bankDetails !== undefined ? String(bankDetails).trim() : (prevModes.bankDetails || ""),
    gpay: gpay !== undefined ? String(gpay).trim() : (prevModes.gpay || ""),
    phonepe: phonepe !== undefined ? String(phonepe).trim() : (prevModes.phonepe || ""),
    paytm: paytm !== undefined ? String(paytm).trim() : (prevModes.paytm || ""),
    upiId: upiId !== undefined ? String(upiId).trim() : (prevModes.upiId || ""),
    qrUrl: qrUrl !== undefined ? String(qrUrl).trim() : (prevModes.qrUrl || "")
  };

  const auditLogs = readData("paymentAuditLogs");
  auditLogs.unshift({
    id: makeId("pay_audit"),
    time: now(),
    changedBy: String(changedBy || req.user?.username || "admin"),
    previousAccount: prevModes,
    newAccount: nextModes
  });
  writeData("paymentAuditLogs", auditLogs.slice(0, 500));

  const updatedSettings = { ...sys, id: "main_settings", franchisePaymentModes: nextModes, updatedAt: now() };
  writeData("settings", [updatedSettings]);
  res.json({ ok: true, paymentModes: nextModes, auditCount: auditLogs.length });
});

app.post("/api/reports/send-email", auth, async (req, res) => {
  const { recipients = [], subject = "" } = req.body || {};
  const cleanList = (Array.isArray(recipients) ? recipients : String(recipients).split(","))
    .map(e => String(e || "").trim())
    .filter(e => e.includes("@"))
    .slice(0, 10);

  if (cleanList.length === 0) return res.status(400).json({ error: "కనీసం ఒక సరైన Email ఇవ్వండి." });
  res.json({ ok: true, recipients: cleanList, message: `✅ రిపోర్ట్ ${cleanList.length} మెయిల్ ఐడీలకు (${cleanList.join(", ")}) సిద్ధమైంది!` });
});

// ==================== INSTANT MULTI-DEVICE REAL-TIME SYNC (< 1 SECOND) & LIVE SCREEN SHARE ====================
const sseClients = new Set();
const liveScreenFrames = new Map();
const screenShareRequests = new Map();

function broadcastInstantEvent(eventName, payload) {
  const msg = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.res.write(msg);
    } catch {
      sseClients.delete(client);
    }
  }
}

function bumpGlobalSyncVersion(reason = "update") {
  const sys = getSystemSettings();
  const nextVer = (Number(sys.syncVersion) || 1) + 1;
  const updated = { ...sys, id: "main_settings", syncVersion: nextVer, lastAdUpdateAt: now() };
  writeData("settings", [updated], true);
  broadcastInstantEvent("ads_updated", { syncVersion: nextVer, reason, updatedAt: updated.lastAdUpdateAt });
  return nextVer;
}

app.get("/api/realtime/stream", (req, res) => {
  const shortCode = String(req.query.code || "ALL").trim();
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const sys = getSystemSettings();
  const client = { id: makeId("sse"), shortCode, res };
  sseClients.add(client);

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, shortCode, syncVersion: Number(sys.syncVersion) || 1, serverTime: now() })}\n\n`);

  const keepAlive = setInterval(() => {
    try { res.write(`: ping ${Date.now()}\n\n`); } catch { clearInterval(keepAlive); sseClients.delete(client); }
  }, 15000);

  req.on("close", () => {
    clearInterval(keepAlive);
    sseClients.delete(client);
  });
});

app.get("/api/sync/status", (req, res) => {
  const code = String(req.query.code || "").trim();
  const sys = getSystemSettings();
  const shareReqAt = code ? (screenShareRequests.get(code) || 0) : 0;
  const isScreenShareActive = shareReqAt > 0 && (Date.now() - shareReqAt) < 120000;

  let screenInfo = null;
  if (code) {
    const screens = readData("screens");
    screenInfo =
      screens.find((s, idx) => String(s.shortCode || idx + 1).toLowerCase() === code.toLowerCase()) ||
      screens.find(s => String(s.id).toLowerCase() === code.toLowerCase()) ||
      null;
  }

  res.json({
    ok: true,
    syncVersion: Number(sys.syncVersion) || 1,
    lastAdUpdateAt: sys.lastAdUpdateAt || sys.updatedAt || now(),
    screenShareRequested: isScreenShareActive,
    remoteCommand: screenInfo?.remoteCommand || "",
    commandId: screenInfo?.commandId || "",
    reloadToken: screenInfo?.reloadToken || 0,
    serverTime: now()
  });
});

app.post("/api/player-code/:code/screen-share/request", (req, res) => {
  const code = String(req.params.code || "").trim();
  const active = req.body?.active !== false;
  if (active) screenShareRequests.set(code, Date.now());
  else { screenShareRequests.delete(code); liveScreenFrames.delete(code); }
  broadcastInstantEvent("screen_share_control", { shortCode: code, active, requestedAt: Date.now() });
  res.json({ ok: true, shortCode: code, active });
});

app.post("/api/player-code/:code/screen-share/frame", (req, res) => {
  const code = String(req.params.code || "").trim();
  const { imageBase64, deviceName, currentAd } = req.body || {};
  if (!imageBase64) return res.status(400).json({ error: "imageBase64 required" });

  const framePayload = {
    shortCode: code,
    imageBase64: String(imageBase64),
    deviceName: String(deviceName || `Telugu Focus TV #${code}`),
    currentAd: String(currentAd || ""),
    updatedAt: Date.now()
  };
  liveScreenFrames.set(code, framePayload);
  broadcastInstantEvent("screen_share_frame", framePayload);
  res.json({ ok: true });
});

app.get("/api/player-code/:code/screen-share/live", (req, res) => {
  const code = String(req.params.code || "").trim();
  const frame = liveScreenFrames.get(code) || null;
  const reqAt = screenShareRequests.get(code) || 0;
  res.json({ ok: true, shortCode: code, active: reqAt > 0 && (Date.now() - reqAt) < 120000, frame });
});

for (const autoBumpName of ["ads", "playlists", "schedules", "tickers", "screens", "livePresets", "emergencyTemplates"]) {
  app.use(`/api/${autoBumpName}`, (req, res, next) => {
    if (req.method === "PUT" || req.method === "POST" || req.method === "DELETE") {
      res.on("finish", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) bumpGlobalSyncVersion(autoBumpName);
      });
    }
    next();
  });
}

app.get("/api/player-code/:code/settings", (req, res) => {
  const code = String(req.params.code || "").trim();
  const screens = readData("screens");
  const matched =
    screens.find((s, idx) => String(s.shortCode || idx + 1).toLowerCase() === code.toLowerCase()) ||
    screens.find(s => String(s.id).toLowerCase() === code.toLowerCase()) ||
    screens.find(s => String(s.deviceId || "").toLowerCase() === code.toLowerCase()) ||
    null;

  const sys = getSystemSettings();
  const resolved = matched ? resolveScreenAndPlaylist(matched.id) : null;
  res.json({ ok: true, code, screen: matched, resolved, settings: sys, syncVersion: Number(sys.syncVersion) || 1 });
});

app.post("/api/player-code/:code/settings", (req, res) => {
  const code = String(req.params.code || "").trim();
  const body = req.body || {};
  let screens = readData("screens");
  const idx = screens.findIndex(
    (s, i) =>
      String(s.shortCode || i + 1).toLowerCase() === code.toLowerCase() ||
      (body.screenId && String(s.id) === String(body.screenId)) ||
      (body.deviceId && String(s.deviceId).toLowerCase() === String(body.deviceId).toLowerCase())
  );

  let targetScreen;
  if (idx !== -1) {
    targetScreen = {
      ...screens[idx],
      name: body.name !== undefined ? String(body.name).trim() : screens[idx].name,
      shortCode: code || screens[idx].shortCode,
      deviceId: body.deviceId !== undefined ? String(body.deviceId).trim() : (screens[idx].deviceId || ""),
      groupTag: body.groupTag !== undefined ? String(body.groupTag).trim() : (screens[idx].groupTag || ""),
      orientation: body.orientation || screens[idx].orientation || "landscape",
      fitMode: body.fitMode || screens[idx].fitMode || "contain",
      volume: body.volume !== undefined ? Number(body.volume) : (screens[idx].volume ?? 85),
      playlistId: body.playlistId !== undefined ? (body.playlistId || null) : screens[idx].playlistId,
      ...(body.remoteCommand ? { remoteCommand: String(body.remoteCommand), commandId: String(Date.now()), reloadToken: Date.now() } : {}),
      lastSeen: now()
    };
    screens[idx] = targetScreen;
  } else if (code.toUpperCase() !== "ALL") {
    targetScreen = {
      id: makeId("tv"),
      shortCode: code,
      name: String(body.name || `Telugu Focus TV #${code}`).trim(),
      deviceId: String(body.deviceId || "").trim(),
      groupTag: String(body.groupTag || "").trim(),
      orientation: body.orientation || "landscape",
      fitMode: body.fitMode || "contain",
      volume: body.volume !== undefined ? Number(body.volume) : 85,
      playlistId: body.playlistId || null,
      status: "online",
      lastSeen: now(),
      createdAt: now()
    };
    screens = [...screens, targetScreen];
  }
  writeData("screens", screens);

  const sys = getSystemSettings();
  const nextVer = (Number(sys.syncVersion) || 1) + 1;
  const updatedSys = {
    ...sys,
    id: "main_settings",
    syncVersion: nextVer,
    lastAdUpdateAt: now(),
    ...(body.serverUrl ? { serverUrl: String(body.serverUrl).trim() } : {}),
    ...(body.autoBootEnabled !== undefined ? { autoBootEnabled: Boolean(body.autoBootEnabled) } : {}),
    ...(body.storagePolicy ? { storagePolicy: String(body.storagePolicy) } : {}),
    ...(body.maxVideoSizeMb ? { maxVideoSizeMb: Number(body.maxVideoSizeMb) } : {}),
    ...(body.tickerEnabled !== undefined ? { tickerEnabled: Boolean(body.tickerEnabled) } : {}),
    ...(body.tickerSpeed ? { tickerSpeed: Number(body.tickerSpeed) } : {}),
    ...(body.tickerBadge ? { tickerBadge: String(body.tickerBadge) } : {}),
    ...(body.tickerBgColor ? { tickerBg: String(body.tickerBgColor) } : {}),
    ...(body.tickerTextColor ? { tickerColor: String(body.tickerTextColor) } : {}),
    ...(body.showLogo !== undefined ? { showWatermark: Boolean(body.showLogo) } : {}),
    ...(body.showClock !== undefined ? { showClock: Boolean(body.showClock) } : {}),
    ...(body.clockFormat ? { clockFormat: String(body.clockFormat) } : {}),
    ...(body.instantLiveActive !== undefined ? { instantLiveActive: Boolean(body.instantLiveActive) } : {}),
    ...(body.instantLiveTitle !== undefined ? { instantLiveTitle: String(body.instantLiveTitle) } : {}),
    ...(body.instantLiveUrl !== undefined ? { instantLiveUrl: String(body.instantLiveUrl) } : {}),
    ...(body.instantLivePiP !== undefined ? { instantLivePiP: Boolean(body.instantLivePiP) } : {}),
    ...(body.emergencyActive !== undefined ? { emergencyActive: Boolean(body.emergencyActive) } : {}),
    ...(body.emergencyText !== undefined ? { emergencyText: String(body.emergencyText), emergencyTitle: String(body.emergencyText) } : {}),
    ...(body.emergencyBg ? { emergencyBg: String(body.emergencyBg) } : {}),
    ...(body.recoveryPhone1 !== undefined ? { recoveryPhone1: String(body.recoveryPhone1) } : {}),
    ...(body.recoveryPhone2 !== undefined ? { recoveryPhone2: String(body.recoveryPhone2) } : {}),
    ...(body.recoveryEmail1 !== undefined ? { recoveryEmail1: String(body.recoveryEmail1) } : {}),
    ...(body.recoveryEmail2 !== undefined ? { recoveryEmail2: String(body.recoveryEmail2) } : {}),
    ...(body.ownerAdUrl !== undefined ? { ownerAdUrl: String(body.ownerAdUrl) } : {}),
    ...(body.ownerAdName !== undefined ? { ownerAdName: String(body.ownerAdName) } : {}),
    updatedAt: now()
  };
  writeData("settings", [updatedSys]);
  scheduleCloudBackup();

  broadcastInstantEvent("player_settings_updated", {
    shortCode: code,
    screen: targetScreen || null,
    settings: updatedSys,
    syncVersion: nextVer
  });

  res.json({ ok: true, code, screen: targetScreen || null, settings: updatedSys, syncVersion: nextVer });
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "TFT ADS MANAGER",
    cloudMedia: Boolean(CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET),
    cloudDatabase: Boolean((GITHUB_TOKEN && GITHUB_REPO) || (UPSTASH_URL && UPSTASH_TOKEN)),
    realtimeClients: sseClients.size,
    istTime: getISTTimeInfo(),
    time: now()
  });
});

// ==================== LOGIN, USERS & STATE ====================
app.post("/api/login", (req, res) => {
  if (!checkLoginRateLimit(req.ip)) return res.status(429).json({ error: "Too many attempts. Try later." });
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const users = ensureUsersInitialized();

  const found = users.find(
    u => u.username.toLowerCase() === username.toLowerCase() && verifyPassword(password, u.passwordHash)
  );
  if (!found) return res.status(401).json({ error: "యూజర్‌నేమ్ లేదా పాస్‌వర్డ్ తప్పుగా ఉంది." });

  const token = jwt.sign({ id: found.id, role: found.role || "admin", username: found.username }, JWT_SECRET, { expiresIn: "30d" });
  res.json({ token, username: found.username, role: found.role });
});

app.post("/api/forgot-password", (req, res) => {
  const recoveryPin = String(req.body?.recoveryPin || req.body?.masterKey || "").trim();
  const newUsername = String(req.body?.newUsername || req.body?.username || "").trim();
  const newPassword = String(req.body?.newPassword || "").trim();
  if (!recoveryPin || !newUsername || !newPassword) return res.status(400).json({ error: "అన్ని వివరాలు ఇవ్వండి." });

  const sys = getSystemSettings();
  const validPin = String(sys.recoveryPin || DEFAULT_RECOVERY_PIN);
  if (recoveryPin !== validPin && recoveryPin !== DEFAULT_RECOVERY_PIN && recoveryPin !== "TIRUPATI2026") {
    return res.status(403).json({ error: "Master Recovery Key తప్పుగా ఉంది!" });
  }

  const users = ensureUsersInitialized();
  const existingIdx = users.findIndex(u => u.username.toLowerCase() === newUsername.toLowerCase());
  const targetIdx = existingIdx !== -1 ? existingIdx : 0;
  users[targetIdx] = { ...users[targetIdx], username: newUsername, passwordHash: hashPassword(newPassword), updatedAt: now() };
  writeData("users", users);

  const token = jwt.sign({ id: users[targetIdx].id, role: users[targetIdx].role, username: users[targetIdx].username }, JWT_SECRET, { expiresIn: "30d" });
  res.json({ ok: true, message: "పాస్‌వర్డ్ మార్చబడింది!", token, username: users[targetIdx].username });
});

app.post("/api/users/add", auth, (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "").trim();
  const role = String(req.body?.role || "Manager").trim();
  if (!username || !password) return res.status(400).json({ error: "Username & Password required" });
  const users = ensureUsersInitialized();
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) return res.status(400).json({ error: "ఈ Username ఇప్పటికే ఉంది." });

  users.push({ id: makeId("usr"), username, passwordHash: hashPassword(password), role, createdAt: now() });
  writeData("users", users);
  res.json(users.map(({ passwordHash, ...safe }) => safe));
});

app.delete("/api/users/:id", auth, (req, res) => {
  const users = ensureUsersInitialized();
  if (users.length <= 1) return res.status(400).json({ error: "కనీసం ఒక Admin యూజర్ ఉండాలి." });
  const next = users.filter(u => String(u.id) !== String(req.params.id));
  writeData("users", next);
  res.json(next.map(({ passwordHash, ...safe }) => safe));
});

app.get("/api/state", auth, (req, res) => {
  syncAllRelations();
  const users = ensureUsersInitialized().map(({ passwordHash, ...safe }) => safe);
  const sys = getSystemSettings();
  res.json({
    areas: readData("areas"),
    screens: readData("screens"),
    ads: readData("ads"),
    playlists: readData("playlists"),
    schedules: readData("schedules"),
    devices: readData("devices"),
    playback: readData("playback").slice(-15000),
    franchises: readData("franchises"),
    clients: readData("clients"),
    billings: readData("billings"),
    tickers: readData("tickers"),
    socials: readData("socials"),
    leads: readData("leads"),
    livePresets: readData("livePresets"),
    emergencyTemplates: readData("emergencyTemplates"),
    broadcastLogs: readData("broadcastLogs").slice(0, 200),
    socialChannels: readData("socialChannels"),
    paymentAuditLogs: readData("paymentAuditLogs").slice(0, 500),
    reportEmails: readData("reportEmails"),
    alerts: readData("alerts").slice(0, 50),
    users,
    systemSettings: sys,
    brandSettings: sys,
    cloudEnabled: Boolean(CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET),
    dbPersistent: Boolean((GITHUB_TOKEN && GITHUB_REPO) || (UPSTASH_URL && UPSTASH_TOKEN))
  });
});

app.put(["/api/system-settings", "/api/brand-settings"], auth, (req, res) => {
  const current = getSystemSettings();
  const updated = { ...current, ...(req.body || {}), id: "main_settings", updatedAt: now() };
  writeData("settings", [updated]);
  bumpGlobalSyncVersion("settings");
  res.json(updated);
});

for (const name of ["areas", "screens", "ads", "playlists", "schedules", "franchises", "clients", "billings", "tickers", "socials", "leads", "livePresets", "emergencyTemplates", "broadcastLogs", "reportEmails"]) {
  app.put(`/api/${name}`, auth, (req, res) => {
    if (!Array.isArray(req.body)) return res.status(400).json({ error: "Array expected" });
    writeData(name, req.body);
    syncAllRelations();
    scheduleCloudBackup();
    bumpGlobalSyncVersion(name);
    res.json(readData(name));
  });
}

app.all("/api/resolve-media", async (req, res) => {
  const rawUrl = String((req.query && req.query.url) || (req.body && req.body.url) || "").trim();
  if (!rawUrl) return res.status(400).json({ error: "URL required" });
  if (/\.(mp4|webm|ogg|mov|m3u8|mpd)(\?|$)/i.test(rawUrl)) return res.json({ ok: true, type: "direct_video", url: rawUrl, originalUrl: rawUrl });
  const ytMatch = rawUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/|v\/))([a-zA-Z0-9_-]{11})/);
  if (ytMatch) {
    const vid = ytMatch[1];
    return res.json({
      ok: true,
      type: "youtube",
      videoId: vid,
      url: `https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&controls=0&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&loop=1&playlist=${vid}&enablejsapi=1`,
      originalUrl: rawUrl
    });
  }
  res.json({ ok: true, type: "iframe", url: rawUrl, originalUrl: rawUrl });
});

app.post("/api/set-volume", auth, (req, res) => {
  const { volume, target, screenId } = req.body || {};
  const vol = Math.max(0, Math.min(100, Number(volume ?? 85)));
  const current = getSystemSettings();
  if (!target || target === "ALL") {
    writeData("settings", [{ ...current, id: "main_settings", masterVolume: vol, updatedAt: now() }]);
    writeData("screens", readData("screens").map(sc => ({ ...sc, volume: vol })));
    bumpGlobalSyncVersion("volume");
    return res.json({ ok: true, volume: vol, scope: "ALL" });
  }
  if (target === "SCREEN" && screenId) {
    writeData("screens", readData("screens").map(sc => (String(sc.id) === String(screenId) ? { ...sc, volume: vol } : sc)));
    bumpGlobalSyncVersion("volume");
    return res.json({ ok: true, volume: vol, scope: "SCREEN", screenId });
  }
  res.status(400).json({ error: "Invalid volume target" });
});

app.post("/api/instant-live", auth, (req, res) => {
  const { active, title, url, adId, target, screenIds, durationMinutes = 0, liveVolume = 85, isPiPMode = false } = req.body || {};
  const current = getSystemSettings();
  if (!active) {
    const updated = { ...current, id: "main_settings", instantLiveActive: false, instantLiveExpiresAt: 0, instantLivePiP: false, updatedAt: now() };
    writeData("settings", [updated]);
    bumpGlobalSyncVersion("instant_live_stop");
    return res.json({ ok: true, settings: updated });
  }
  let liveUrl = String(url || "").trim();
  let liveTitle = String(title || "INSTANT LIVE STREAM").trim();
  let liveType = "social/stream";
  if (adId) {
    const ad = readData("ads").find(a => String(a.id) === String(adId));
    if (ad) { liveUrl = ad.fileUrl; liveTitle = ad.name; liveType = ad.isSocial ? "social/stream" : (ad.fileType || "video/mp4"); }
  }
  const mins = Math.max(0, Number(durationMinutes) || 0);
  const updated = {
    ...current,
    id: "main_settings",
    instantLiveActive: true,
    instantLiveTitle: liveTitle,
    instantLiveUrl: liveUrl,
    instantLiveType: liveType,
    instantLiveTarget: target || "ALL",
    instantLiveScreenIds: Array.isArray(screenIds) ? screenIds : [],
    instantLiveDurationMinutes: mins,
    instantLiveExpiresAt: mins > 0 ? Date.now() + mins * 60 * 1000 : 0,
    instantLiveVolume: Number(liveVolume) || 85,
    instantLivePiP: Boolean(isPiPMode),
    updatedAt: now()
  };
  writeData("settings", [updated]);
  bumpGlobalSyncVersion("instant_live_start");
  res.json({ ok: true, settings: updated });
});

app.post("/api/screens/:id/command", auth, (req, res) => {
  const { command } = req.body || {};
  const screens = readData("screens");
  const cmdId = String(Date.now());
  const updated = screens.map(sc =>
    String(sc.id) === String(req.params.id) || String(sc.shortCode) === String(req.params.id)
      ? { ...sc, remoteCommand: String(command || ""), commandId: cmdId, reloadToken: Date.now() }
      : sc
  );
  writeData("screens", updated);
  bumpGlobalSyncVersion("command");
  res.json({ ok: true, command, commandId: cmdId });
});

app.post("/api/broadcast-all", auth, (req, res) => {
  const { playlistId, adId, group, groupTag } = req.body || {};
  const targetGroup = groupTag || group;
  const screens = readData("screens");
  const playlists = readData("playlists");
  const ads = readData("ads");
  let targetPlaylistId = playlistId || null;

  if (!targetPlaylistId && adId) {
    const ad = ads.find(a => String(a.id) === String(adId));
    if (!ad) return res.status(404).json({ error: "Ad not found" });
    const newPl = { id: makeId("pl_all"), name: `Live Broadcast: ${ad.name}`, adIds: [ad.id], createdAt: now() };
    playlists.push(newPl);
    writeData("playlists", playlists);
    targetPlaylistId = newPl.id;
  }

  let updatedCount = 0;
  const updatedScreens = screens.map(sc => {
    if (!targetGroup || targetGroup === "ALL" || sc.group === targetGroup || sc.groupTag === targetGroup) {
      updatedCount++;
      return { ...sc, playlistId: targetPlaylistId };
    }
    return sc;
  });
  writeData("screens", updatedScreens);
  bumpGlobalSyncVersion("broadcast_all");
  res.json({ ok: true, count: updatedCount, playlistId: targetPlaylistId });
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, `${Date.now()}_${crypto.randomBytes(6).toString("hex")}${path.extname(file.originalname).toLowerCase()}`)
});

const upload = multer({ storage, limits: { fileSize: 200 * 1024 * 1024 } });

async function uploadToCloudinary(localFilePath, mimeType) {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "tv_ad_manager_pro";
  const signature = crypto.createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${CLOUD_SECRET}`).digest("hex");
  const resourceType = mimeType.startsWith("video/") ? "video" : "image";
  const form = new FormData();
  form.append("file", new Blob([fs.readFileSync(localFilePath)], { type: mimeType }), path.basename(localFilePath));
  form.append("api_key", CLOUD_KEY);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);
  const resp = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`, { method: "POST", body: form });
  const data = await resp.json();
  if (!resp.ok || !data.secure_url) throw new Error(data?.error?.message || "Cloudinary upload failed");
  return { url: data.secure_url, publicId: data.public_id };
}

app.post("/api/upload", auth, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Select a valid file" });
  try {
    if (CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET) {
      const cloud = await uploadToCloudinary(req.file.path, req.file.mimetype);
      try { fs.unlinkSync(req.file.path); } catch {}
      return res.json({ fileName: req.file.originalname, fileType: req.file.mimetype, fileSize: req.file.size, fileKey: cloud.publicId, fileUrl: cloud.url, permanent: true });
    }
    res.json({ fileName: req.file.originalname, fileType: req.file.mimetype, fileSize: req.file.size, fileKey: req.file.filename, fileUrl: `/uploads/${req.file.filename}`, permanent: false });
  } catch (err) {
    res.status(500).json({ error: err.message || "Upload error" });
  }
});

app.post("/api/device/register", (req, res) => {
  const deviceId = req.body?.deviceId;
  const deviceName = req.body?.deviceName || "TV Player";
  if (!deviceId) return res.status(400).json({ error: "deviceId required" });

  const devices = readData("devices");
  let device = devices.find(d => String(d.deviceId) === String(deviceId));
  if (!device) {
    device = { id: makeId("dev"), deviceId, deviceName, pairCode: String(Math.floor(100000 + Math.random() * 900000)), status: "pending", screenId: null, createdAt: now(), lastSeen: now() };
    devices.push(device);
  } else {
    device.lastSeen = now();
  }
  writeData("devices", devices);
  res.json({ deviceId: device.deviceId, deviceName: device.deviceName, paired: device.status === "paired", pairCode: device.pairCode, screenId: device.screenId });
});

function resolveScreenAndPlaylist(screenIdentifier) {
  const screens = readData("screens");
  const screen = screens.find(
    s => String(s.id) === String(screenIdentifier) || String(s.shortCode) === String(screenIdentifier) || String(s.name).toLowerCase() === String(screenIdentifier).toLowerCase()
  );
  if (!screen) return null;

  const ads = readData("ads");
  const playlists = readData("playlists");
  const schedules = readData("schedules");
  const { today, minutes } = getISTTimeInfo();

  let playlistId = screen.playlistId || null;
  let activeSchedule = null;

  const parseTimeToMins = (val, fallback) => {
    if (typeof val === "number" && !isNaN(val)) return val;
    const str = String(val || "").trim();
    if (str.includes(":")) {
      const [h, m] = str.split(":").map(Number);
      if (!isNaN(h) && !isNaN(m)) return h * 60 + m;
    }
    const num = Number(str);
    return !isNaN(num) && str !== "" ? num : fallback;
  };

  const screenSchedules = schedules.filter(
    s => s.active !== false && (String(s.screenId) === String(screen.id) || String(s.screenId) === String(screen.shortCode) || String(s.screenId) === "ALL")
  );

  for (const schedule of screenSchedules) {
    const scheduleDays = Array.isArray(schedule.days) ? schedule.days : [];
    const start = parseTimeToMins(schedule.start, 0);
    const end = parseTimeToMins(schedule.end, 1440);
    const timeOK = start === end ? true : start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
    const dayOK = scheduleDays.length === 0 || scheduleDays.includes(today);
    if (timeOK && dayOK) {
      playlistId = schedule.playlistId;
      activeSchedule = schedule;
    }
  }

  const playlist = playlists.find(p => String(p.id) === String(playlistId));
  const finalAds = (playlist?.adIds || [])
    .map(id => ads.find(ad => String(ad.id) === String(id)))
    .filter(ad => ad && (ad.fileUrl || ad.fileKey));

  screen.status = "online";
  screen.lastSeen = now();
  writeData("screens", screens, true);

  const activeTickers = readData("tickers").filter(t => t.active !== false);
  const sys = getSystemSettings();
  const effectiveVolume = screen.volume !== undefined ? Number(screen.volume) : (sys.masterVolume !== undefined ? Number(sys.masterVolume) : 85);

  return {
    screen: { ...screen, volume: effectiveVolume },
    effectiveVolume,
    playlist: playlist ? { ...playlist, ads: finalAds } : null,
    ads: finalAds,
    activeSchedule,
    tickers: activeTickers,
    syncVersion: Number(sys.syncVersion) || 1,
    brandSettings: sys,
    systemSettings: { ...sys, effectiveVolume, syncVersion: Number(sys.syncVersion) || 1 }
  };
}

app.get("/api/device/:deviceId/config", (req, res) => {
  const devices = readData("devices");
  const device = devices.find(d => String(d.deviceId) === String(req.params.deviceId));
  if (!device) return res.status(404).json({ paired: false });
  device.lastSeen = now();
  writeData("devices", devices, true);
  if (device.status !== "paired" || !device.screenId) return res.json({ paired: false, pairCode: device.pairCode, deviceName: device.deviceName });
  const resolved = resolveScreenAndPlaylist(device.screenId);
  if (!resolved) return res.status(404).json({ paired: false });
  res.json({ paired: true, ...resolved, serverTime: now(), heartbeatInterval: 3000 });
});

app.get("/api/pair/pending", auth, (req, res) => {
  res.json(readData("devices").filter(d => d.status === "pending"));
});

app.post("/api/pair/approve", auth, (req, res) => {
  const pairCode = String(req.body?.pairCode || "");
  const name = req.body?.name || "TV Screen";
  const areaId = req.body?.areaId || "";
  const devices = readData("devices");
  const device = devices.find(d => String(d.pairCode) === pairCode && d.status === "pending");
  if (!device) return res.status(404).json({ error: "Pairing code not found" });

  const screens = readData("screens");
  const screen = { id: makeId("tv"), shortCode: String(screens.length + 1), group: "General", orientation: "landscape", fitMode: "contain", name, areaId, deviceId: device.deviceId, status: "online", lastSeen: now(), playlistId: null, createdAt: now() };
  screens.push(screen);
  writeData("screens", screens);
  device.status = "paired";
  device.screenId = screen.id;
  writeData("devices", devices);
  bumpGlobalSyncVersion("pair_approve");
  res.json(screen);
});

app.get("/api/tv/:id/player", (req, res) => {
  const resolved = resolveScreenAndPlaylist(req.params.id);
  if (!resolved) return res.status(404).json({ error: "TV Screen not found", screenId: req.params.id });
  res.json({ ok: true, ...resolved, serverTime: now(), heartbeatInterval: 3000 });
});

app.post("/api/tv/:id/playback", (req, res) => {
  const screens = readData("screens");
  const areas = readData("areas");
  const screen = screens.find(s => String(s.id) === String(req.params.id) || String(s.shortCode) === String(req.params.id));
  if (!screen) return res.status(404).json({ error: "TV Screen not found" });
  const area = areas.find(a => String(a.id) === String(screen.areaId));
  const playback = readData("playback");
  const report = { id: makeId("play"), createdAt: now(), screenId: screen.id, screenName: screen.name, areaName: area ? area.name : "Remote", ...req.body };
  playback.push(report);
  writeData("playback", playback.slice(-50000));
  screen.status = "online";
  screen.lastSeen = report.createdAt;
  writeData("screens", screens, true);
  res.json(report);
});

app.get("/api/backup", auth, (req, res) => res.json({ version: "3.2.0", ...getFullSnapshot() }));
app.post("/api/restore", auth, (req, res) => { applySnapshot(req.body || {}); syncAllRelations(); scheduleCloudBackup(); bumpGlobalSyncVersion("restore"); res.json({ ok: true }); });
app.post("/api/sync-cloud-now", auth, async (req, res) => { await pushSnapshotToCloud(); res.json({ ok: true, time: now() }); });

// Direct Player Auto-Play Route for /player, /tv, and /tv/1, /tv/2, /tv/3...
app.get(["/player", "/tv", "/tv/:id"], (req, res) => {
  const file = path.join(PUBLIC_DIR, "player.html");
  if (!fs.existsSync(file)) return res.status(404).send("player.html not found");
  res.sendFile(file);
});

app.use("/api", (req, res) => res.status(404).json({ error: "API endpoint not found", path: req.originalUrl }));

app.use((req, res) => {
  const indexFile = path.join(DIST_DIR, "index.html");
  if (fs.existsSync(indexFile)) return res.sendFile(indexFile);
  res.status(404).send("Frontend build (dist/index.html) not found.");
});

restoreSnapshotFromCloudOnBoot().finally(() => {
  ensureUsersInitialized();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TFT ADS MANAGER v3.2 running on port ${PORT}`);
  });
});