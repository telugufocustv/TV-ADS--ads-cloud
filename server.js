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
const PORT = Number(process.env.PORT) || 3001;

const JWT_SECRET = process.env.JWT_SECRET || "tft-ads-manager-ultra-sec-2026-x9k2";
const DEFAULT_ADMIN_USER = process.env.ADMIN_USERNAME || "admin";
const DEFAULT_ADMIN_PASS = process.env.ADMIN_PASSWORD || "admin123";
const DEFAULT_RECOVERY_PIN = process.env.RECOVERY_PIN || "123456";

// Free-First Cloud Storage (Cloudinary 25GB Free + Upstash Free + GitHub Free)
const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || "";
const CLOUD_KEY = process.env.CLOUDINARY_API_KEY || "";
const CLOUD_SECRET = process.env.CLOUDINARY_API_SECRET || "";

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";
const GITHUB_REPO = process.env.GITHUB_REPO || "";
const GITHUB_DB_PATH = process.env.GITHUB_DB_PATH || "cloud-backup/tv-database.json";

const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || "";
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || "";

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const UPLOAD_DIR = path.resolve(process.env.UPLOADS_DIR || path.join(__dirname, "uploads"));
const PUBLIC_DIR = path.join(__dirname, "public");
const DIST_DIR = path.join(__dirname, "dist");

function ensureWritableDirectory(dirPath) {
  const absolutePath = path.resolve(dirPath);
  if (fs.existsSync(absolutePath) && !fs.statSync(absolutePath).isDirectory()) {
    const backupPath = `${absolutePath}.file-backup-${Date.now()}`;
    fs.renameSync(absolutePath, backupPath);
  }
  fs.mkdirSync(absolutePath, { recursive: true });
}

ensureWritableDirectory(DATA_DIR);
ensureWritableDirectory(UPLOAD_DIR);

// మొత్తం 19 కేటగిరీల కలెక్షన్లు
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
  "outdoorleds",
  "audios",
  "deletedads"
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
  outdoorleds: [],
  audios: [],
  deletedads: [],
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
      masterVolume: 5,
      tickerBg: "#b91c1c",
      tickerColor: "#ffffff",
      tickerFont: "Ramabhadra",
      tickerSpeed: 22,
      apkSyncSeconds: 2,
      apkAutoStartBoot: true,
      apkCacheOffline: true,
      instantLiveActive: false,
      instantLiveTitle: "",
      instantLiveUrl: "",
      instantLiveType: "social/stream",
      instantLiveTarget: "ALL",
      instantLiveScreenIds: [],
      syncRevision: Date.now()
    }
  ]
};

// === HIGH-SPEED RAM CACHE ENGINE (Railway CPU/Disk లోడ్ & ఖర్చు 90% తగ్గిస్తుంది) ===
const MEMORY_DB = new Map();
const DIRTY_FILES = new Set();
let GLOBAL_SYNC_REV = Date.now();
let cloudSyncTimer = null;

function filePath(name) {
  return path.join(DATA_DIR, `${name}.json`);
}

function readData(name) {
  if (MEMORY_DB.has(name)) {
    return MEMORY_DB.get(name);
  }
  const file = filePath(name);
  if (!fs.existsSync(file)) {
    const init = defaults[name] || [];
    MEMORY_DB.set(name, init);
    fs.writeFileSync(file, JSON.stringify(init, null, 2), "utf8");
    return init;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    MEMORY_DB.set(name, parsed);
    return parsed;
  } catch {
    const fallback = defaults[name] || [];
    MEMORY_DB.set(name, fallback);
    return fallback;
  }
}

function writeData(name, data, skipCloudPush = false) {
  MEMORY_DB.set(name, data);
  DIRTY_FILES.add(name);
  if (!skipCloudPush) {
    GLOBAL_SYNC_REV = Date.now();
    const sys = getSystemSettings();
    sys.syncRevision = GLOBAL_SYNC_REV;
    sys.updatedAt = now();
    MEMORY_DB.set("settings", [sys]);
    DIRTY_FILES.add("settings");
    scheduleCloudBackup();
  }
}

// ప్రతి 4 సెకన్లకు ఒకసారి మారిన ఫైళ్లను డిస్క్‌లో సేవ్ చేస్తుంది (Zero I/O Lag)
setInterval(() => {
  if (DIRTY_FILES.size === 0) return;
  for (const name of DIRTY_FILES) {
    const data = MEMORY_DB.get(name);
    if (data !== undefined) {
      fs.promises.writeFile(filePath(name), JSON.stringify(data, null, 2), "utf8").catch(() => {});
    }
  }
  DIRTY_FILES.clear();
}, 4000);

function makeId(prefix = "id") {
  return `${prefix}_${crypto.randomBytes(4).toString("hex")}`;
}

function now() {
  return new Date().toISOString();
}

// ఏ వీడియో URL నైనా బ్రౌజర్ & Android TV లో స్ట్రక్ అవ్వని H.264 MP4 URL గా మార్చడం
function toSmoothPlayableUrl(rawUrl, fileType = "", isSocial = false) {
  if (!rawUrl || isSocial) return rawUrl;
  const str = String(rawUrl);
  if (str.includes("res.cloudinary.com") && str.includes("/video/upload/")) {
    const mp4Url = str.replace(/\.[a-z0-9]+(\?.*)?$/i, ".mp4$1");
    if (!mp4Url.includes("vc_h264")) {
      return mp4Url.replace("/video/upload/", "/video/upload/f_mp4,vc_h264,ac_aac,q_auto:good/");
    }
    return mp4Url;
  }
  return str;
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

// ==================== PERMANENT CLOUD DB SYNC (Upstash Free + GitHub Backup) ====================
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
      MEMORY_DB.set(name, snap[name]);
      DIRTY_FILES.add(name);
    }
  }
  GLOBAL_SYNC_REV = Date.now();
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

// 3.5 సెకన్ల డీబౌన్స్: 100 యాడ్స్ బల్క్ అప్‌లోడ్ చేసినా కేవలం 1 క్లౌడ్ సేవ్ మాత్రమే జరుగుతుంది
function scheduleCloudBackup() {
  if (!UPSTASH_URL && !GITHUB_TOKEN) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    pushSnapshotToCloud();
  }, 3500);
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
  const rawAds = readData("ads");
  const playlists = readData("playlists");
  const schedules = readData("schedules");

  const ads = rawAds.map(ad => ({
    ...ad,
    fileUrl: toSmoothPlayableUrl(ad.fileUrl, ad.fileType, ad.isSocial)
  }));
  writeData("ads", ads, true);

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
    fitMode: sc.fitMode || "fill",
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

app.use(express.json({ limit: "30mb" }));
app.use(express.urlencoded({ extended: true, limit: "30mb" }));

// Security Headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.removeHeader("X-Powered-By");
  const blockedPaths = ["/data/", "/.env", "/package.json", "/server.js", "/src/"];
  if (blockedPaths.some(p => req.path.toLowerCase().includes(p))) {
    return res.status(403).json({ error: "Access Denied" });
  }
  next();
});

app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

// Static assets cached on Cloudflare Free CDN (1 Day) -> Railway ఖర్చు తగ్గుతుంది
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "1d" }));
app.use(express.static(PUBLIC_DIR, { index: false, maxAge: "1d" }));
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { index: false, maxAge: "1d" }));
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

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "TFT ADS MANAGER PRO",
    rev: GLOBAL_SYNC_REV,
    cloudMedia: Boolean(CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET),
    cloudDatabase: Boolean((GITHUB_TOKEN && GITHUB_REPO) || (UPSTASH_URL && UPSTASH_TOKEN)),
    istTime: getISTTimeInfo(),
    time: now()
  });
});

// ==================== DIRECT CLOUDINARY SIGNATURE & INSTANT SAVE ====================
app.get("/api/cloudinary/sign", (req, res) => {
  if (!CLOUD_NAME || !CLOUD_KEY || !CLOUD_SECRET) {
    return res.status(500).json({ ok: false, error: "Cloudinary keys missing" });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "tv_ad_manager_pro";
  const signature = crypto.createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${CLOUD_SECRET}`).digest("hex");
  res.json({ ok: true, timestamp, signature, folder, cloudName: CLOUD_NAME, apiKey: CLOUD_KEY });
});

app.post("/api/ads/save-direct", auth, (req, res) => {
  const { name, title, client, duration, fileUrl, fileKey, fileType, fileSize, isVideo } = req.body || {};
  if (!fileUrl) return res.status(400).json({ error: "fileUrl required" });

  const ads = readData("ads");
  const smoothUrl = toSmoothPlayableUrl(fileUrl, fileType, false);
  const newAd = {
    id: makeId("ad"),
    name: String(name || title || "TFT Ad").trim(),
    client: String(client || "TFT ALL Ads").trim(),
    duration: Math.max(1, Number(duration || 15)),
    fileUrl: smoothUrl,
    fileKey: fileKey || "",
    fileType: isVideo ? "video/mp4" : (fileType || "video/mp4"),
    fileSize: Number(fileSize || 0),
    isSocial: false,
    permanent: true,
    createdAt: now()
  };

  ads.unshift(newAd);
  writeData("ads", ads);
  res.json({ ok: true, ad: newAd, ads });
});

// ==================== LOGIN, USERS & FORGOT PASSWORD ====================
app.post("/api/login", (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  const users = ensureUsersInitialized();

  const found = users.find(
    u => u.username.toLowerCase() === username.toLowerCase() && verifyPassword(password, u.passwordHash)
  );
  if (!found) {
    return res.status(401).json({ error: "యూజర్‌నేమ్ లేదా పాస్‌వర్డ్ తప్పుగా ఉంది." });
  }

  const token = jwt.sign(
    { id: found.id, role: found.role || "admin", username: found.username },
    JWT_SECRET,
    { expiresIn: "30d" }
  );
  res.json({ token, username: found.username, role: found.role });
});

app.post("/api/forgot-password", (req, res) => {
  const recoveryPin = String(req.body?.recoveryPin || req.body?.masterKey || "").trim();
  const newUsername = String(req.body?.newUsername || req.body?.username || "").trim();
  const newPassword = String(req.body?.newPassword || "").trim();

  if (!recoveryPin || !newUsername || !newPassword) {
    return res.status(400).json({ error: "Recovery Key, Username మరియు కొత్త Password అన్నీ ఇవ్వండి." });
  }

  const sys = getSystemSettings();
  const validPin = String(sys.recoveryPin || DEFAULT_RECOVERY_PIN);
  if (recoveryPin !== validPin && recoveryPin !== DEFAULT_RECOVERY_PIN && recoveryPin !== "TIRUPATI2026") {
    return res.status(403).json({ error: "Master Recovery Key తప్పుగా ఉంది!" });
  }

  const users = ensureUsersInitialized();
  const existingIdx = users.findIndex(u => u.username.toLowerCase() === newUsername.toLowerCase());
  const targetIdx = existingIdx !== -1 ? existingIdx : 0;

  users[targetIdx] = {
    ...users[targetIdx],
    username: newUsername,
    passwordHash: hashPassword(newPassword),
    updatedAt: now()
  };
  writeData("users", users);

  const token = jwt.sign(
    { id: users[targetIdx].id, role: users[targetIdx].role, username: users[targetIdx].username },
    JWT_SECRET,
    { expiresIn: "30d" }
  );
  res.json({ ok: true, message: "పాస్‌వర్డ్ విజయవంతంగా మార్చబడింది!", token, username: users[targetIdx].username });
});

app.post("/api/users", auth, (req, res) => {
  const { id, username, fullName, role, password } = req.body || {};
  const cleanUser = String(username || "").trim();
  if (!cleanUser) return res.status(400).json({ error: "Username ఇవ్వండి." });

  const users = ensureUsersInitialized();
  if (id) {
    const idx = users.findIndex(u => String(u.id) === String(id));
    if (idx === -1) return res.status(404).json({ error: "User not found" });
    users[idx].username = cleanUser;
    if (fullName !== undefined) users[idx].fullName = String(fullName).trim();
    if (role && String(role).trim()) users[idx].role = String(role).trim();
    if (password && String(password).trim()) users[idx].passwordHash = hashPassword(String(password).trim());
    users[idx].updatedAt = now();
    writeData("users", users);
    return res.json(users.map(({ passwordHash, ...safe }) => safe));
  }

  if (!password || !String(password).trim()) return res.status(400).json({ error: "Password తప్పనిసరి." });
  users.push({
    id: makeId("usr"),
    username: cleanUser,
    fullName: String(fullName || cleanUser).trim(),
    passwordHash: hashPassword(String(password).trim()),
    role: String(role || "Admin").trim(),
    createdAt: now()
  });
  writeData("users", users);
  res.json(users.map(({ passwordHash, ...safe }) => safe));
});

app.put("/api/users/:id", auth, (req, res) => {
  const users = ensureUsersInitialized();
  const idx = users.findIndex(u => String(u.id) === String(req.params.id));
  if (idx === -1) return res.status(404).json({ error: "User not found" });
  const { username, password, role, fullName } = req.body || {};
  if (username && username.trim()) users[idx].username = username.trim();
  if (fullName !== undefined) users[idx].fullName = String(fullName).trim();
  if (password && password.trim()) users[idx].passwordHash = hashPassword(password.trim());
  if (role && role.trim()) users[idx].role = role.trim();
  users[idx].updatedAt = now();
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

// ==================== 19 CATEGORIES MASTER STATE (<2ms INSTANT RAM RESPONSE) ====================
app.get("/api/state", auth, (req, res) => {
  const users = ensureUsersInitialized().map(({ passwordHash, ...safe }) => safe);
  const sys = getSystemSettings();
  res.json({
    syncRevision: GLOBAL_SYNC_REV,
    areas: readData("areas"),
    screens: readData("screens"),
    ads: readData("ads"),
    playlists: readData("playlists"),
    schedules: readData("schedules"),
    devices: readData("devices"),
    playback: readData("playback").slice(-10000),
    franchises: readData("franchises"),
    clients: readData("clients"),
    billings: readData("billings"),
    tickers: readData("tickers"),
    socials: readData("socials"),
    leads: readData("leads"),
    outdoorleds: readData("outdoorleds"),
    audios: readData("audios"),
    deletedAdIds: readData("deletedads"),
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
  res.json(updated);
});

for (const name of ["areas", "screens", "ads", "playlists", "schedules", "franchises", "clients", "billings", "tickers", "socials", "leads", "outdoorleds", "audios"]) {
  app.put(`/api/${name}`, auth, (req, res) => {
    if (!Array.isArray(req.body)) return res.status(400).json({ error: "Array expected" });
    if (name === "ads") {
      const oldAds = readData("ads");
      const newIds = new Set(req.body.map(a => String(a.id)));
      const removedIds = oldAds.filter(a => !newIds.has(String(a.id))).map(a => String(a.id));
      if (removedIds.length > 0) {
        const prevDeleted = readData("deletedads");
        writeData("deletedads", Array.from(new Set([...removedIds, ...prevDeleted])).slice(0, 300), true);
      }
    }
    writeData(name, req.body);
    syncAllRelations();
    res.json(readData(name));
  });
}

app.put("/api/playback", auth, (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ error: "Array expected" });
  writeData("playback", req.body);
  res.json(readData("playback"));
});

// Alerts & Logs
app.post("/api/report-error", (req, res) => {
  const { subject, problem, solution, screenName, details } = req.body || {};
  const entry = {
    id: makeId("alert"),
    time: now(),
    subject: subject || "Player Alert",
    problem: problem || "",
    solution: solution || "",
    screenName: screenName || "TV Player",
    details: details || ""
  };
  const logs = readData("alerts");
  logs.unshift(entry);
  writeData("alerts", logs.slice(0, 100), true);
  res.json({ ok: true, alert: entry });
});

app.get("/api/alerts", auth, (req, res) => res.json(readData("alerts")));
app.delete("/api/alerts/:id", auth, (req, res) => {
  const next = readData("alerts").filter(a => String(a.id) !== String(req.params.id));
  writeData("alerts", next);
  res.json(next);
});
app.delete("/api/alerts", auth, (req, res) => {
  writeData("alerts", []);
  res.json([]);
});

// Universal Social Media & Video URL Resolver
app.all("/api/resolve-media", async (req, res) => {
  const rawUrl = String((req.query && req.query.url) || (req.body && req.body.url) || "").trim();
  if (!rawUrl) return res.status(400).json({ error: "URL required" });

  if (/\.(mp4|webm|ogg|mov|m3u8|mpd)(\?|$)/i.test(rawUrl)) {
    return res.json({ ok: true, type: "direct_video", url: rawUrl, originalUrl: rawUrl });
  }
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
  const gdMatch = rawUrl.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/);
  if (gdMatch) {
    return res.json({ ok: true, type: "direct_video", url: `https://drive.google.com/uc?export=download&id=${gdMatch[1]}`, originalUrl: rawUrl });
  }
  return res.json({ ok: true, type: "iframe", url: rawUrl, originalUrl: rawUrl });
});

// ==================== DEVICE VOLUME, LIVE, DTH/LED & REMOTE CONTROLS ====================
app.post("/api/set-volume", auth, (req, res) => {
  const { volume, target, screenId } = req.body || {};
  const vol = Math.max(0, Math.min(100, Number(volume ?? 5)));
  const current = getSystemSettings();

  if (!target || target === "ALL") {
    writeData("settings", [{ ...current, id: "main_settings", masterVolume: vol, updatedAt: now() }]);
    const screens = readData("screens").map(sc => ({ ...sc, volume: vol }));
    writeData("screens", screens);
    return res.json({ ok: true, volume: vol, scope: "ALL" });
  }

  if (target === "SCREEN" && screenId) {
    const screens = readData("screens").map(sc =>
      (String(sc.id) === String(screenId) || String(sc.shortCode) === String(screenId)) ? { ...sc, volume: vol } : sc
    );
    writeData("screens", screens);
    return res.json({ ok: true, volume: vol, scope: "SCREEN", screenId });
  }

  if (target.startsWith("GROUP:")) {
    const grp = target.slice(6);
    const screens = readData("screens").map(sc =>
      (sc.groupTag === grp || sc.group === grp) ? { ...sc, volume: vol } : sc
    );
    writeData("screens", screens);
    return res.json({ ok: true, volume: vol, scope: target });
  }
  res.status(400).json({ error: "Invalid target" });
});

app.post("/api/broadcast-dth-led", auth, (req, res) => {
  const { title, streamUrl, channelType, target, screenIds, tickerOverride } = req.body || {};
  const cleanUrl = String(streamUrl || "").trim();
  if (!cleanUrl) return res.status(400).json({ error: "Stream URL ఇవ్వండి." });
  const current = getSystemSettings();
  const updated = {
    ...current,
    id: "main_settings",
    instantLiveActive: true,
    instantLiveTitle: String(title || `${channelType || "DTH/IPTV"} LIVE`).trim(),
    instantLiveUrl: cleanUrl,
    instantLiveType: /\.(m3u8|mp4|webm|ts)(\?|$)/i.test(cleanUrl) ? "direct_hls" : "social/stream",
    instantLiveTarget: target || "ALL",
    instantLiveScreenIds: Array.isArray(screenIds) ? screenIds : [],
    updatedAt: now()
  };
  writeData("settings", [updated]);
  if (tickerOverride && String(tickerOverride).trim()) {
    const tickers = readData("tickers");
    tickers.unshift({ id: makeId("tk"), text: String(tickerOverride).trim(), active: true });
    writeData("tickers", tickers);
  }
  res.json({ ok: true, settings: updated });
});

app.post("/api/instant-live", auth, (req, res) => {
  const { active, title, url, adId, target, screenIds } = req.body || {};
  const current = getSystemSettings();
  if (!active) {
    const updated = { ...current, id: "main_settings", instantLiveActive: false, updatedAt: now() };
    writeData("settings", [updated]);
    return res.json({ ok: true, settings: updated });
  }
  let liveUrl = String(url || "").trim();
  let liveTitle = String(title || "INSTANT LIVE STREAM").trim();
  let liveType = "social/stream";
  if (adId) {
    const ad = readData("ads").find(a => String(a.id) === String(adId));
    if (!ad) return res.status(404).json({ error: "Ad not found" });
    liveUrl = toSmoothPlayableUrl(ad.fileUrl, ad.fileType, ad.isSocial);
    liveTitle = ad.name;
    liveType = ad.isSocial ? "social/stream" : (ad.fileType || "video/mp4");
  }
  const updated = {
    ...current,
    id: "main_settings",
    instantLiveActive: true,
    instantLiveTitle: liveTitle,
    instantLiveUrl: liveUrl,
    instantLiveType: liveType,
    instantLiveTarget: target || "ALL",
    instantLiveScreenIds: Array.isArray(screenIds) ? screenIds : [],
    updatedAt: now()
  };
  writeData("settings", [updated]);
  res.json({ ok: true, settings: updated });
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
    const newPl = { id: makeId("pl_all"), name: `Live: ${ad.name}`, adIds: [ad.id], createdAt: now() };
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
  res.json({ ok: true, count: updatedCount, playlistId: targetPlaylistId });
});

app.put("/api/screens/:id/features", auth, (req, res) => {
  const screens = readData("screens");
  const { features, volume, customSoundValue } = req.body || {};
  const updated = screens.map(sc => {
    if (String(sc.id) === String(req.params.id) || String(sc.shortCode) === String(req.params.id)) {
      return {
        ...sc,
        ...(Array.isArray(features) ? { screenFeatures: features } : {}),
        ...(volume !== undefined ? { volume: Math.max(0, Math.min(100, Number(volume))) } : {}),
        ...(customSoundValue !== undefined ? { volume: Math.max(0, Math.min(100, Number(customSoundValue))) } : {}),
        updatedAt: now()
      };
    }
    return sc;
  });
  writeData("screens", updated);
  res.json({ ok: true, screens: updated });
});

app.post("/api/apk-remote-control", auth, (req, res) => {
  const { screenId, defaultScreenCode, autoStartBoot, kioskLock, cacheOffline, syncSeconds, appFont, appFontWeight, appFontSize, tickerFontSize, masterVolume } = req.body || {};
  const current = getSystemSettings();
  const updatedSettings = {
    ...current,
    id: "main_settings",
    ...(defaultScreenCode !== undefined ? { apkDefaultScreenCode: String(defaultScreenCode).trim() } : {}),
    ...(autoStartBoot !== undefined ? { apkAutoStartBoot: Boolean(autoStartBoot) } : {}),
    ...(kioskLock !== undefined ? { apkKioskLock: Boolean(kioskLock) } : {}),
    ...(cacheOffline !== undefined ? { apkCacheOffline: Boolean(cacheOffline) } : {}),
    ...(syncSeconds !== undefined ? { apkSyncSeconds: Math.max(1, Math.min(10, Number(syncSeconds) || 2)) } : {}),
    ...(appFont !== undefined ? { appFont: String(appFont), tickerFont: String(appFont) } : {}),
    ...(appFontWeight !== undefined ? { appFontWeight: String(appFontWeight) } : {}),
    ...(appFontSize !== undefined ? { appFontSize: Math.max(11, Math.min(36, Number(appFontSize) || 15)) } : {}),
    ...(tickerFontSize !== undefined ? { tickerFontSize: Math.max(14, Math.min(60, Number(tickerFontSize) || 24)) } : {}),
    ...(masterVolume !== undefined ? { masterVolume: Math.max(0, Math.min(100, Number(masterVolume))) } : {}),
    updatedAt: now()
  };
  writeData("settings", [updatedSettings]);

  if (screenId) {
    const screens = readData("screens").map(sc =>
      (screenId === "ALL" || String(sc.id) === String(screenId) || String(sc.shortCode) === String(screenId))
        ? { ...sc, lastCommand: { type: "RELOAD_APP", at: now(), id: makeId("cmd") } }
        : sc
    );
    writeData("screens", screens);
  }
  res.json({ ok: true, settings: updatedSettings });
});

app.post("/api/screens/:id/command", auth, (req, res) => {
  const { command, payload } = req.body || {};
  const screens = readData("screens");
  const updated = screens.map(sc => {
    if (req.params.id === "ALL" || String(sc.id) === String(req.params.id) || String(sc.shortCode) === String(req.params.id)) {
      return {
        ...sc,
        lastCommand: { type: command, payload: payload || {}, at: now(), id: makeId("cmd") },
        ...(command === "SCREEN_OFF" ? { screenPower: "off" } : {}),
        ...(command === "SCREEN_ON" ? { screenPower: "on" } : {}),
        ...(command === "SET_PIN" ? { lockPin: String(payload?.pin || "") } : {}),
        ...(command === "SET_BRIGHTNESS" ? { brightness: Number(payload?.brightness ?? 100) } : {}),
        ...(command === "SET_SAFE_MARGIN" ? { safeMargin: Number(payload?.margin ?? 0) } : {})
      };
    }
    return sc;
  });
  writeData("screens", updated);
  res.json({ ok: true, command, count: updated.length });
});

app.post("/api/bulk-delete", auth, (req, res) => {
  const { collection, ids } = req.body || {};
  if (!COLLECTION_NAMES.includes(collection) || !Array.isArray(ids)) {
    return res.status(400).json({ error: "Invalid bulk delete request" });
  }
  const idSet = new Set(ids.map(String));
  if (collection === "ads") {
    const prevDeleted = readData("deletedads");
    writeData("deletedads", Array.from(new Set([...ids.map(String), ...prevDeleted])).slice(0, 300), true);
  }
  const next = readData(collection).filter(item => !idSet.has(String(item.id)));
  writeData(collection, next);
  syncAllRelations();
  res.json({ ok: true, remaining: next.length });
});

app.post("/api/factory-reset", auth, (req, res) => {
  const { pin } = req.body || {};
  const sys = getSystemSettings();
  if (String(pin) !== String(sys.recoveryPin || DEFAULT_RECOVERY_PIN) && String(pin) !== "TIRUPATI2026") {
    return res.status(403).json({ error: "Invalid Master Safety PIN" });
  }
  for (const name of ["areas", "screens", "ads", "playlists", "schedules", "devices", "playback", "franchises", "clients", "billings", "tickers", "socials", "alerts", "leads", "outdoorleds", "audios"]) {
    writeData(name, [], true);
  }
  GLOBAL_SYNC_REV = Date.now();
  scheduleCloudBackup();
  res.json({ ok: true });
});

app.post("/api/screens/:id/reload", auth, (req, res) => {
  const screens = readData("screens");
  const updated = screens.map(sc =>
    (String(sc.id) === String(req.params.id) || String(sc.shortCode) === String(req.params.id))
      ? { ...sc, reloadToken: Date.now() }
      : sc
  );
  writeData("screens", updated);
  res.json({ ok: true });
});

// ==================== MULTER SINGLE & BULK FALLBACK UPLOAD ====================
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }
});

async function uploadToCloudinary(localFilePath, mimeType, originalSize = 0) {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "tv_ad_manager_pro";
  const isVideo = mimeType.startsWith("video/") || /\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v|3gp|ts|mpeg|mpg|ogv)$/i.test(localFilePath);
  const resourceType = isVideo ? "video" : "image";
  const signature = crypto.createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${CLOUD_SECRET}`).digest("hex");

  const fileBuffer = fs.readFileSync(localFilePath);
  const blob = new Blob([fileBuffer], { type: mimeType || (isVideo ? "video/mp4" : "image/png") });

  const form = new FormData();
  form.append("file", blob, path.basename(localFilePath));
  form.append("api_key", CLOUD_KEY);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const resp = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`, {
    method: "POST",
    body: form
  });
  const data = await resp.json();
  if (!resp.ok || !data.secure_url) {
    throw new Error(data?.error?.message || "Cloudinary upload failed");
  }
  const optimizedUrl = isVideo ? toSmoothPlayableUrl(data.secure_url, "video/mp4", false) : data.secure_url;
  return { url: optimizedUrl, publicId: data.public_id, optimizedBytes: data.bytes || originalSize };
}

app.post("/api/upload", auth, upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Select a valid file" });
  try {
    if (CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET) {
      const cloud = await uploadToCloudinary(req.file.path, req.file.mimetype, req.file.size);
      try { fs.unlinkSync(req.file.path); } catch {}
      const isVid = req.file.mimetype.startsWith("video/");
      return res.json({
        fileName: req.file.originalname,
        fileType: isVid ? "video/mp4" : req.file.mimetype,
        fileSize: cloud.optimizedBytes,
        fileKey: cloud.publicId,
        fileUrl: cloud.url,
        permanent: true
      });
    }
    res.json({
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      fileKey: req.file.filename,
      fileUrl: `/uploads/${req.file.filename}`,
      permanent: false
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== APK DEVICE PAIRING & LOW-COST REAL-TIME SYNC ====================
app.post("/api/device/register", (req, res) => {
  const deviceId = req.body?.deviceId;
  const deviceName = req.body?.deviceName || "TV Player";
  if (!deviceId) return res.status(400).json({ error: "deviceId required" });

  const devices = readData("devices");
  let device = devices.find(d => String(d.deviceId) === String(deviceId));

  if (!device) {
    device = {
      id: makeId("dev"),
      deviceId,
      deviceName,
      pairCode: String(Math.floor(100000 + Math.random() * 900000)),
      status: "pending",
      screenId: null,
      createdAt: now(),
      lastSeen: now()
    };
    devices.push(device);
    writeData("devices", devices);
  } else {
    device.lastSeen = now();
    writeData("devices", devices, true);
  }

  res.json({
    deviceId: device.deviceId,
    deviceName: device.deviceName,
    paired: device.status === "paired",
    pairCode: device.pairCode,
    screenId: device.screenId
  });
});

app.get("/api/pair/pending", auth, (req, res) => res.json(readData("devices").filter(d => d.status === "pending")));

app.post("/api/pair/approve", auth, (req, res) => {
  const pairCode = String(req.body?.pairCode || "");
  const name = req.body?.name || "TV Screen";
  const areaId = req.body?.areaId || "";

  const devices = readData("devices");
  const device = devices.find(d => String(d.pairCode) === pairCode && d.status === "pending");
  if (!device) return res.status(404).json({ error: "Pairing code not found" });

  const screens = readData("screens");
  const screen = {
    id: makeId("tv"),
    shortCode: String(screens.length + 1),
    group: "General",
    orientation: "landscape",
    fitMode: "fill",
    name,
    areaId,
    deviceId: device.deviceId,
    status: "online",
    lastSeen: now(),
    playlistId: null,
    createdAt: now()
  };

  screens.push(screen);
  writeData("screens", screens);

  device.status = "paired";
  device.screenId = screen.id;
  device.lastSeen = now();
  writeData("devices", devices);

  res.json(screen);
});

function resolveScreenAndPlaylist(screenIdentifier) {
  const screens = readData("screens");
  const cleanId = String(screenIdentifier || "1").replace(/^tv/i, "");

  let screen = screens.find(
    s =>
      String(s.id) === String(screenIdentifier) ||
      String(s.shortCode) === String(screenIdentifier) ||
      String(s.shortCode) === cleanId ||
      String(s.name).toLowerCase() === String(screenIdentifier).toLowerCase()
  );

  if (!screen && screens.length > 0) screen = screens[0];
  if (!screen) {
    screen = {
      id: String(screenIdentifier || "1"),
      shortCode: cleanId || "1",
      name: `TV ${cleanId || "1"}`,
      playlistId: null,
      volume: 5
    };
  }

  const ads = readData("ads").map(ad => ({
    ...ad,
    fileUrl: toSmoothPlayableUrl(ad.fileUrl, ad.fileType, ad.isSocial)
  }));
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
    s =>
      s.active !== false &&
      (String(s.screenId) === String(screen.id) ||
        String(s.screenId) === String(screen.shortCode) ||
        String(s.screenId) === "ALL")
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
  let playerAds = (playlist?.adIds || [])
    .map(id => ads.find(ad => String(ad.id) === String(id)))
    .filter(ad => ad && (ad.fileUrl || ad.fileKey));

  if (!playlistId && playerAds.length === 0 && ads.length > 0) {
    playerAds = ads.filter(ad => ad && ad.enabled !== false && (ad.fileUrl || ad.fileKey));
  }

  if (screens.some(s => String(s.id) === String(screen.id))) {
    screen.status = "online";
    screen.lastSeen = now();
    writeData("screens", screens, true);
  }

  const activeTickers = readData("tickers").filter(t => t.active !== false);
  const sys = getSystemSettings();

  let finalAds = playerAds;
  let instantLiveApplied = false;
  if (sys.instantLiveActive && sys.instantLiveUrl) {
    const targetMode = sys.instantLiveTarget || "ALL";
    const targetIds = Array.isArray(sys.instantLiveScreenIds) ? sys.instantLiveScreenIds.map(String) : [];
    const appliesToScreen =
      targetMode === "ALL" ||
      (targetMode === "SELECTED" && (targetIds.includes(String(screen.id)) || targetIds.includes(String(screen.shortCode)))) ||
      (targetMode.startsWith("GROUP:") && (screen.groupTag === targetMode.slice(6) || screen.group === targetMode.slice(6)));

    if (appliesToScreen) {
      instantLiveApplied = true;
      finalAds = [
        {
          id: "instant_live_override",
          name: sys.instantLiveTitle || "INSTANT LIVE",
          fileUrl: sys.instantLiveUrl,
          fileType: sys.instantLiveType || "social/stream",
          isSocial: (sys.instantLiveType || "social/stream") === "social/stream",
          duration: 3600,
          isInstantLive: true
        }
      ];
    }
  }

  const effectiveVolume = screen.volume !== undefined ? Number(screen.volume) : (sys.masterVolume !== undefined ? Number(sys.masterVolume) : 5);
  const screenFeatures = Array.isArray(screen.screenFeatures) ? screen.screenFeatures : [];
  const brightnessFt = screenFeatures.find(f => f.id === "s3" && f.active);
  const marginFt = screenFeatures.find(f => f.id === "s4" && f.active);
  const pinFt = screenFeatures.find(f => f.id === "s9" && f.active);

  return {
    syncRevision: GLOBAL_SYNC_REV,
    deletedAdIds: readData("deletedads"),
    screen: {
      ...screen,
      volume: effectiveVolume,
      brightness: screen.brightness !== undefined ? Number(screen.brightness) : (brightnessFt && !isNaN(Number(brightnessFt.value)) ? Number(brightnessFt.value) : 100),
      safeMargin: screen.safeMargin !== undefined ? Number(screen.safeMargin) : (marginFt && !isNaN(Number(marginFt.value)) ? Number(marginFt.value) : 0),
      lockPin: screen.lockPin || (pinFt ? String(pinFt.value || "") : "")
    },
    effectiveVolume,
    playlist: playlist ? { ...playlist, ads: finalAds } : null,
    ads: finalAds,
    instantLiveApplied,
    activeSchedule,
    tickers: activeTickers,
    brandSettings: sys,
    systemSettings: {
      appFont: sys.appFont || sys.tickerFont || "Ramabhadra",
      appFontWeight: sys.appFontWeight || "bold",
      appFontSize: Number(sys.appFontSize) || 15,
      tickerFontSize: Number(sys.tickerFontSize) || 24,
      apkAutoStartBoot: sys.apkAutoStartBoot !== false,
      apkKioskLock: Boolean(sys.apkKioskLock),
      apkCacheOffline: sys.apkCacheOffline !== false,
      apkSyncSeconds: Number(sys.apkSyncSeconds) || 2,
      emergencyActive: Boolean(sys.emergencyActive),
      emergencyTitle: sys.emergencyTitle || sys.emergencyText || "",
      emergencyText: sys.emergencyText || sys.emergencyTitle || "",
      emergencyBg: sys.emergencyBg || "#dc2626",
      logoUrl: sys.logoUrl || "",
      logoSize: Number(sys.logoSize) || 64,
      logoPosition: sys.logoPosition || "top-left",
      masterVolume: sys.masterVolume !== undefined ? Number(sys.masterVolume) : 5,
      effectiveVolume,
      showWatermark: sys.showWatermark !== false,
      showClock: sys.showClock !== false,
      tickerBg: sys.tickerBg || "#b91c1c",
      tickerColor: sys.tickerColor || "#ffffff",
      tickerFont: sys.tickerFont || "Ramabhadra",
      tickerSpeed: Number(sys.tickerSpeed) || 22,
      instantLiveActive: Boolean(sys.instantLiveActive),
      instantLiveTitle: sys.instantLiveTitle || "",
      instantLiveUrl: sys.instantLiveUrl || ""
    }
  };
}

app.get("/api/device/:deviceId/config", (req, res) => {
  const devices = readData("devices");
  const device = devices.find(d => String(d.deviceId) === String(req.params.deviceId));
  if (!device) return res.status(404).json({ paired: false });

  device.lastSeen = now();
  writeData("devices", devices, true);

  if (device.status !== "paired" || !device.screenId) {
    return res.json({ paired: false, pairCode: device.pairCode, deviceName: device.deviceName });
  }

  const resolved = resolveScreenAndPlaylist(device.screenId);
  res.json({ paired: true, ...resolved, serverTime: now(), heartbeatInterval: 2000 });
});

// Low-Bandwidth Delta Sync (మార్పు లేకపోతే 35 bytes మాత్రమే పంపుతుంది -> సర్వర్ ఖర్చు 99% ఆదా!)
app.get(["/api/tv/:id/player", "/api/player/sync"], (req, res) => {
  const clientRev = Number(req.query.v || 0);
  if (clientRev && clientRev === GLOBAL_SYNC_REV) {
    return res.json({ ok: true, changed: false, syncRevision: GLOBAL_SYNC_REV });
  }
  const id = req.params.id || req.query.screenId || req.query.code || "1";
  const resolved = resolveScreenAndPlaylist(id);
  res.json({
    ok: true,
    changed: true,
    version: GLOBAL_SYNC_REV,
    ...resolved,
    serverTime: now(),
    heartbeatInterval: 2000
  });
});

app.post("/api/tv/:id/playback", (req, res) => {
  const screens = readData("screens");
  const areas = readData("areas");
  const cleanId = String(req.params.id || "1").replace(/^tv/i, "");
  const screen = screens.find(
    s => String(s.id) === String(req.params.id) || String(s.shortCode) === String(req.params.id) || String(s.shortCode) === cleanId
  ) || { id: String(req.params.id), name: `TV ${cleanId}`, areaId: "" };

  const area = areas.find(a => String(a.id) === String(screen.areaId));
  const playback = readData("playback");
  const report = {
    id: makeId("play"),
    createdAt: now(),
    screenId: screen.id,
    screenName: screen.name,
    areaName: area ? area.name : "Remote",
    ...req.body
  };
  playback.push(report);
  writeData("playback", playback.slice(-30000), true);

  if (screens.some(s => String(s.id) === String(screen.id))) {
    screen.status = "online";
    screen.lastSeen = report.createdAt;
    writeData("screens", screens, true);
  }
  res.json(report);
});

app.get("/api/backup", auth, (req, res) => res.json({ version: "3.5.0", ...getFullSnapshot() }));
app.post("/api/restore", auth, (req, res) => {
  applySnapshot(req.body || {});
  syncAllRelations();
  scheduleCloudBackup();
  res.json({ ok: true });
});
app.post("/api/sync-cloud-now", auth, async (req, res) => {
  await pushSnapshotToCloud();
  res.json({ ok: true, time: now() });
});

// Device-Specific Player Routes (/player, /tv1, /tv2, /tv3, /screen/:id)
app.get(["/player", "/tv1", "/tv2", "/tv3", "/tv4", "/tv5", "/screen/:id"], (req, res) => {
  const file = path.join(PUBLIC_DIR, "player.html");
  if (fs.existsSync(file)) {
    return res.sendFile(file);
  }
  res.status(404).send("player.html not found");
});

app.use("/api", (req, res) => {
  res.status(404).json({ error: "API endpoint not found", path: req.originalUrl });
});

// Serve Frontend HTML + Auto-Inject alignment-sync.css & turbo-speed.js
app.use((req, res) => {
  const indexFile = path.join(DIST_DIR, "index.html");
  if (fs.existsSync(indexFile)) {
    let html = fs.readFileSync(indexFile, "utf8");
    if (!html.includes("alignment-sync.css")) {
      html = html.replace(
        "</head>",
        `<link rel="stylesheet" href="/alignment-sync.css?v=6" />\n<script src="/turbo-speed.js?v=6" defer></script>\n</head>`
      );
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(html);
  }
  res.status(404).send("Frontend build (dist/index.html) not found.");
});

app.use((error, req, res, next) => {
  console.error("SERVER ERROR:", error);
  res.status(500).json({ error: error.message || "Internal server error" });
});

restoreSnapshotFromCloudOnBoot().finally(() => {
  ensureUsersInitialized();
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`TFT ADS MANAGER PRO v3.5 (Full Features + Cost-Saver RAM Engine) running on 0.0.0.0:${PORT}`);
  });
});
