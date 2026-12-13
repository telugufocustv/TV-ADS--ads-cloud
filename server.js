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

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const UPLOAD_DIR = path.resolve(process.env.UPLOADS_DIR || path.join(__dirname, "uploads"));
const PUBLIC_DIR = path.join(__dirname, "public");
const DIST_DIR = path.join(__dirname, "dist");

function ensureWritableDirectory(dirPath) {
  const absolutePath = path.resolve(dirPath);
  if (fs.existsSync(absolutePath) && !fs.statSync(absolutePath).isDirectory()) {
    const backupPath = `${absolutePath}.file-backup-${Date.now()}`;
    fs.renameSync(absolutePath, backupPath);
    console.warn(`Moved conflicting file to backup: ${backupPath}`);
  }
  fs.mkdirSync(absolutePath, { recursive: true });
}

ensureWritableDirectory(DATA_DIR);
ensureWritableDirectory(UPLOAD_DIR);

// మొత్తం 19 కేటగిరీలకు సంబంధించిన అన్ని కలెక్షన్లు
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
    bumpSyncRevision();
    scheduleCloudBackup();
  }
}

function bumpSyncRevision() {
  try {
    const file = filePath("settings");
    let list = [];
    if (fs.existsSync(file)) {
      list = JSON.parse(fs.readFileSync(file, "utf8"));
    }
    if (!Array.isArray(list) || list.length === 0) list = defaults.settings;
    list[0].syncRevision = Date.now();
    list[0].updatedAt = now();
    fs.writeFileSync(file, JSON.stringify(list, null, 2), "utf8");
  } catch {}
}

function makeId(prefix = "id") {
  return `${prefix}_${crypto.randomBytes(4).toString("hex")}`;
}

function now() {
  return new Date().toISOString();
}

// ఏ వీడియో URL నైనా బ్రౌజర్ & Android TV లో 0:00 వద్ద స్ట్రక్ అవ్వని H.264 MP4 URL గా మార్చడం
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
  }, 1000);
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

  // అన్ని వీడియో URLs స్ట్రక్ అవ్వని H.264 MP4 గా మార్చడం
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

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// API రెస్పాన్స్‌లకు No-Cache హెడర్ (5 సెకన్ల లోపు రియల్-టైమ్ సింక్ కోసం)
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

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

app.delete("/api/alerts/:id", auth, (req, res) => {
  const next = readData("alerts").filter(a => String(a.id) !== String(req.params.id));
  writeData("alerts", next);
  res.json(next);
});

app.delete("/api/alerts", auth, (req, res) => {
  writeData("alerts", []);
  res.json([]);
});

app.put("/api/playback", auth, (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ error: "Array expected" });
  writeData("playback", req.body);
  res.json(readData("playback"));
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "TFT ADS MANAGER",
    cloudMedia: Boolean(CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET),
    cloudDatabase: Boolean((GITHUB_TOKEN && GITHUB_REPO) || (UPSTASH_URL && UPSTASH_TOKEN)),
    istTime: getISTTimeInfo(),
    time: now()
  });
});

// ==================== DIRECT CLOUDINARY SIGNATURE & BULK SAVE ====================
app.get("/api/cloudinary/sign", (req, res) => {
  if (!CLOUD_NAME || !CLOUD_KEY || !CLOUD_SECRET) {
    return res.status(500).json({ ok: false, error: "Cloudinary env keys missing" });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "tv_ad_manager_pro";
  const signature = crypto.createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${CLOUD_SECRET}`).digest("hex");
  res.json({
    ok: true,
    timestamp,
    signature,
    folder,
    cloudName: CLOUD_NAME,
    apiKey: CLOUD_KEY
  });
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
  syncAllRelations();
  res.json({ ok: true, ad: newAd, ads: readData("ads") });
});

// ==================== LOGIN, CUSTOM CREDENTIALS & FORGOT PASSWORD ====================
app.post("/api/login", (req, res) => {
  if (!checkLoginRateLimit(req.ip)) return res.status(429).json({ error: "ఎక్కువ సార్లు తప్పుగా ప్రయత్నించారు. 10 నిమిషాల తర్వాత ప్రయత్నించండి." });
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
    return res.status(403).json({ error: "Master Recovery Key తప్పుగా ఉంది! (Default: 123456 లేదా TIRUPATI2026)" });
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
    if (password && String(password).trim()) {
      users[idx].passwordHash = hashPassword(String(password).trim());
    }
    users[idx].updatedAt = now();
    writeData("users", users);
    return res.json(users.map(({ passwordHash, ...safe }) => safe));
  }

  if (!password || !String(password).trim()) {
    return res.status(400).json({ error: "కొత్త యూజర్ కోసం Password తప్పనిసరి." });
  }

  if (users.some(u => u.username.toLowerCase() === cleanUser.toLowerCase())) {
    return res.status(400).json({ error: "ఈ Username ఇప్పటికే ఉంది." });
  }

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

app.post("/api/users/add", auth, (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "").trim();
  const role = String(req.body?.role || "Manager").trim();

  if (!username || !password) return res.status(400).json({ error: "Username & Password required" });
  const users = ensureUsersInitialized();
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    return res.status(400).json({ error: "ఈ Username ఇప్పటికే ఉంది." });
  }

  users.push({
    id: makeId("usr"),
    username,
    passwordHash: hashPassword(password),
    role,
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
  if (users.length <= 1) {
    return res.status(400).json({ error: "కనీసం ఒక Admin యూజర్ తప్పనిసరిగా ఉండాలి." });
  }
  const next = users.filter(u => String(u.id) !== String(req.params.id));
  writeData("users", next);
  res.json(next.map(({ passwordHash, ...safe }) => safe));
});

// ==================== 19 CATEGORIES MASTER STATE ====================
app.get("/api/state", auth, (req, res) => {
  syncAllRelations();
  const users = ensureUsersInitialized().map(({ passwordHash, ...safe }) => safe);
  const sys = getSystemSettings();
  res.json({
    syncRevision: sys.syncRevision || Date.now(),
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
  const updated = { ...current, ...(req.body || {}), id: "main_settings", syncRevision: Date.now(), updatedAt: now() };
  writeData("settings", [updated]);
  res.json(updated);
});

// అన్ని 19 కేటగిరీలకు PUT రూట్స్ (ఏ కేటగిరీ సేవ్ చేసినా వెంటనే సింక్ అవుతుంది)
for (const name of ["areas", "screens", "ads", "playlists", "schedules", "franchises", "clients", "billings", "tickers", "socials", "leads", "outdoorleds", "audios"]) {
  app.put(`/api/${name}`, auth, (req, res) => {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: "Array expected" });
    }
    // Ads అప్‌డేట్ అయినప్పుడు డిలీట్ అయిన IDs ట్రాక్ చేయడం (APK USB ఆటో డిలీట్ కోసం)
    if (name === "ads") {
      const oldAds = readData("ads");
      const newIds = new Set(req.body.map(a => String(a.id)));
      const removedIds = oldAds.filter(a => !newIds.has(String(a.id))).map(a => String(a.id));
      if (removedIds.length > 0) {
        const prevDeleted = readData("deletedads");
        const nextDeleted = Array.from(new Set([...removedIds, ...prevDeleted])).slice(0, 300);
        writeData("deletedads", nextDeleted, true);
      }
    }
    writeData(name, req.body);
    syncAllRelations();
    scheduleCloudBackup();
    res.json(readData(name));
  });
}

// Universal Social Media & Video URL Auto-Resolver
app.all("/api/resolve-media", async (req, res) => {
  const rawUrl = String((req.query && req.query.url) || (req.body && req.body.url) || "").trim();
  if (!rawUrl) return res.status(400).json({ error: "URL required" });

  try {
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
      return res.json({
        ok: true,
        type: "direct_video",
        url: `https://drive.google.com/uc?export=download&id=${gdMatch[1]}`,
        originalUrl: rawUrl
      });
    }

    const vimeoMatch = rawUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeoMatch) {
      return res.json({
        ok: true,
        type: "iframe",
        url: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&muted=0&loop=1`,
        originalUrl: rawUrl
      });
    }

    const dmMatch = rawUrl.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([a-zA-Z0-9]+)/);
    if (dmMatch) {
      return res.json({
        ok: true,
        type: "iframe",
        url: `https://www.dailymotion.com/embed/video/${dmMatch[1]}?autoplay=1`,
        originalUrl: rawUrl
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    let html = "";
    let finalUrl = rawUrl;
    try {
      const resp = await fetch(rawUrl, {
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        }
      });
      finalUrl = resp.url || rawUrl;
      const ctype = resp.headers.get("content-type") || "";
      if (ctype.startsWith("video/") || ctype.includes("mpegurl")) {
        clearTimeout(timer);
        return res.json({ ok: true, type: "direct_video", url: finalUrl, originalUrl: rawUrl });
      }
      html = await resp.text();
    } catch {}
    clearTimeout(timer);

    if (html) {
      const metaPatterns = [
        /<meta[^>]+(?:property|name)=["'](?:og:video:secure_url|og:video:url|og:video|twitter:player:stream)["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:video:secure_url|og:video:url|og:video|twitter:player:stream)["']/i,
        /"contentUrl"\s*:\s*"([^"]+\.(?:mp4|m3u8)[^"]*)"/i,
        /"playable_url_quality_hd"\s*:\s*"([^"]+)"/i,
        /"playable_url"\s*:\s*"([^"]+)"/i,
        /"video_url"\s*:\s*"([^"]+)"/i,
        /(https?:\/\/[^"'\s<>]+\.(?:mp4|m3u8)(?:\?[^"'\s<>]*)?)/i
      ];

      for (const rx of metaPatterns) {
        const m = html.match(rx);
        if (m && m[1]) {
          let extracted = m[1].replace(/\\u0026/g, "&").replace(/\\\//g, "/").replace(/&amp;/g, "&");
          if (extracted.startsWith("//")) extracted = "https:" + extracted;
          if (/^https?:\/\//i.test(extracted)) {
            const isDirect = /\.(mp4|webm|m3u8|mov)(\?|$)/i.test(extracted) || /fbcdn|cdninstagram|scdn|moj|sharechat|twimg/i.test(extracted);
            return res.json({
              ok: true,
              type: isDirect ? "direct_video" : "iframe",
              url: extracted,
              originalUrl: rawUrl
            });
          }
        }
      }
    }

    if (/facebook\.com|fb\.watch/i.test(finalUrl)) {
      return res.json({
        ok: true,
        type: "iframe",
        url: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(finalUrl)}&show_text=false&autoplay=true&mute=0`,
        originalUrl: rawUrl
      });
    }

    const igMatch = finalUrl.match(/instagram\.com\/(?:reel|p|tv|reels)\/([a-zA-Z0-9_-]+)/);
    if (igMatch) {
      return res.json({
        ok: true,
        type: "iframe",
        url: `https://www.instagram.com/p/${igMatch[1]}/embed/captioned/`,
        originalUrl: rawUrl
      });
    }

    return res.json({ ok: true, type: "iframe", url: finalUrl, originalUrl: rawUrl });
  } catch {
    res.json({ ok: true, type: "iframe", url: rawUrl, originalUrl: rawUrl });
  }
});

// Set Audio Volume (0-100%)
app.post("/api/set-volume", auth, (req, res) => {
  const { volume, target, screenId } = req.body || {};
  const vol = Math.max(0, Math.min(100, Number(volume ?? 5)));
  const current = getSystemSettings();

  if (!target || target === "ALL") {
    const updatedSettings = { ...current, id: "main_settings", masterVolume: vol, updatedAt: now() };
    writeData("settings", [updatedSettings]);
    const screens = readData("screens").map(sc => ({ ...sc, volume: vol }));
    writeData("screens", screens);
    return res.json({ ok: true, volume: vol, scope: "ALL" });
  }

  if (target === "SCREEN" && screenId) {
    const screens = readData("screens").map(sc =>
      String(sc.id) === String(screenId) ? { ...sc, volume: vol } : sc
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

  res.status(400).json({ error: "Invalid volume target" });
});

// Outdoor LED Wall & DTH/IPTV Live Channel Broadcast
app.post("/api/broadcast-dth-led", auth, (req, res) => {
  const { title, streamUrl, channelType, target, screenIds, tickerOverride } = req.body || {};
  const cleanUrl = String(streamUrl || "").trim();
  if (!cleanUrl) return res.status(400).json({ error: "DTH / IPTV / LED Stream URL ఇవ్వండి." });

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

// Instant Live Stream / Social Link / Single Ad Override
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
    if (!ad) return res.status(404).json({ error: "Selected Ad not found" });
    liveUrl = toSmoothPlayableUrl(ad.fileUrl, ad.fileType, ad.isSocial);
    liveTitle = ad.name;
    liveType = ad.isSocial ? "social/stream" : (ad.fileType || "video/mp4");
  }

  if (!liveUrl) {
    return res.status(400).json({ error: "Live URL లేదా ఒక Ad ఎంచుకోండి." });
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

// Broadcast to ALL TVs or a specific Group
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

    const newPl = {
      id: makeId("pl_all"),
      name: `Live Broadcast: ${ad.name}`,
      adIds: [ad.id],
      createdAt: now()
    };
    playlists.push(newPl);
    writeData("playlists", playlists);
    targetPlaylistId = newPl.id;
  }

  if (!targetPlaylistId) {
    return res.status(400).json({ error: "playlistId or adId required" });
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

// ==================== PER-SCREEN CUSTOM FEATURES & REMOTE APK CONTROLS ====================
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
    syncRevision: Date.now(),
    updatedAt: now()
  };
  writeData("settings", [updatedSettings]);

  if (screenId && screenId !== "ALL") {
    const screens = readData("screens").map(sc =>
      String(sc.id) === String(screenId)
        ? { ...sc, lastCommand: { type: "RELOAD_APP", at: now(), id: makeId("cmd") } }
        : sc
    );
    writeData("screens", screens);
  } else if (screenId === "ALL") {
    const screens = readData("screens").map(sc => ({
      ...sc,
      lastCommand: { type: "RELOAD_APP", at: now(), id: makeId("cmd") }
    }));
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

app.post("/api/tv/:id/screenshot", (req, res) => {
  const { imageData, currentAdName } = req.body || {};
  if (!imageData) return res.status(400).json({ error: "imageData required" });
  const screens = readData("screens");
  const updated = screens.map(sc =>
    (String(sc.id) === String(req.params.id) || String(sc.shortCode) === String(req.params.id))
      ? { ...sc, lastScreenshot: imageData, lastScreenshotAd: currentAdName || "", lastScreenshotAt: now() }
      : sc
  );
  writeData("screens", updated, true);
  res.json({ ok: true });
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
  scheduleCloudBackup();
  res.json({ ok: true });
});

app.post("/api/screens/:id/reload", auth, (req, res) => {
  const screens = readData("screens");
  const updated = screens.map(sc =>
    String(sc.id) === String(req.params.id) ? { ...sc, reloadToken: Date.now() } : sc
  );
  writeData("screens", updated);
  res.json({ ok: true });
});

// ==================== MULTER SINGLE & BULK (UP TO 100 FILES) UPLOAD ====================
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const validExts = [".mp4",".mov",".avi",".mkv",".webm",".flv",".wmv",".m4v",".3gp",".ts",".mpeg",".mpg",".ogv",".jpg",".jpeg",".png",".gif",".webp",".bmp",".svg",".heic"];
    const ok = file.mimetype.startsWith("video/") || file.mimetype.startsWith("image/") || validExts.includes(ext);
    cb(null, ok);
  }
});

async function uploadToCloudinary(localFilePath, mimeType, originalSize = 0) {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "tv_ad_manager_pro";
  const isVideo = mimeType.startsWith("video/") || /\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v|3gp|ts|mpeg|mpg|ogv)$/i.test(localFilePath);
  const resourceType = isVideo ? "video" : "image";

  const shouldCompress = isVideo && originalSize > 18 * 1024 * 1024;
  const eagerTransform = shouldCompress ? "c_limit,w_1280,h_720,vc_h264,br_1350k,q_auto:good,f_mp4" : "";

  const paramsToSign = shouldCompress
    ? `eager=${eagerTransform}&folder=${folder}&timestamp=${timestamp}`
    : `folder=${folder}&timestamp=${timestamp}`;
  const signature = crypto.createHash("sha1").update(`${paramsToSign}${CLOUD_SECRET}`).digest("hex");

  const fileBuffer = fs.readFileSync(localFilePath);
  const blob = new Blob([fileBuffer], { type: mimeType || (isVideo ? "video/mp4" : "image/png") });

  const form = new FormData();
  form.append("file", blob, path.basename(localFilePath));
  form.append("api_key", CLOUD_KEY);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  if (shouldCompress) {
    form.append("eager", eagerTransform);
  }
  form.append("signature", signature);

  const resp = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`, {
    method: "POST",
    body: form
  });
  const data = await resp.json();
  if (!resp.ok || !data.secure_url) {
    throw new Error(data?.error?.message || "Cloudinary upload failed");
  }
  const rawOptimized = (shouldCompress && data.eager && data.eager[0] && data.eager[0].secure_url)
    ? data.eager[0].secure_url
    : data.secure_url;

  const optimizedUrl = isVideo ? toSmoothPlayableUrl(rawOptimized, "video/mp4", false) : rawOptimized;

  return {
    url: optimizedUrl,
    publicId: data.public_id,
    compressed: shouldCompress,
    optimizedBytes: (data.eager && data.eager[0] && data.eager[0].bytes) || data.bytes || originalSize
  };
}

app.post("/api/upload", auth, upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Please select a valid video or image file" });
  }

  try {
    if (CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET) {
      const cloud = await uploadToCloudinary(req.file.path, req.file.mimetype, req.file.size);
      try { fs.unlinkSync(req.file.path); } catch {}
      const isVid = req.file.mimetype.startsWith("video/") || /\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v|3gp|ts|mpeg|mpg|ogv)$/i.test(req.file.originalname);
      return res.json({
        fileName: req.file.originalname,
        fileType: isVid ? "video/mp4" : (req.file.mimetype || "image/png"),
        fileSize: cloud.optimizedBytes || req.file.size,
        originalSize: req.file.size,
        compressed: cloud.compressed,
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
    res.status(500).json({ error: err.message || "Upload error" });
  }
});

// Bulk Upload up to 100 files endpoint
app.post("/api/upload-bulk", auth, upload.array("files", 100), async (req, res) => {
  const uploadedFiles = req.files || [];
  if (!uploadedFiles.length) return res.status(400).json({ error: "No files uploaded" });

  const results = [];
  for (const file of uploadedFiles) {
    try {
      if (CLOUD_NAME && CLOUD_KEY && CLOUD_SECRET) {
        const cloud = await uploadToCloudinary(file.path, file.mimetype, file.size);
        try { fs.unlinkSync(file.path); } catch {}
        const isVid = file.mimetype.startsWith("video/") || /\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v|3gp|ts|mpeg|mpg|ogv)$/i.test(file.originalname);
        results.push({
          fileName: file.originalname,
          fileType: isVid ? "video/mp4" : (file.mimetype || "image/png"),
          fileSize: cloud.optimizedBytes || file.size,
          fileKey: cloud.publicId,
          fileUrl: cloud.url,
          permanent: true
        });
      } else {
        results.push({
          fileName: file.originalname,
          fileType: file.mimetype,
          fileSize: file.size,
          fileKey: file.filename,
          fileUrl: `/uploads/${file.filename}`,
          permanent: false
        });
      }
    } catch (e) {
      console.error("Bulk item error:", file.originalname, e.message);
    }
  }
  res.json({ ok: true, count: results.length, files: results });
});

app.delete("/api/upload/:key", auth, (req, res) => {
  const safe = path.basename(req.params.key);
  const file = path.join(UPLOAD_DIR, safe);
  if (fs.existsSync(file)) fs.unlinkSync(file);
  res.json({ ok: true });
});

// ==================== DEVICE REGISTRATION & REAL-TIME PLAYER RESOLUTION (<5s SYNC) ====================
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
  } else {
    device.lastSeen = now();
  }

  writeData("devices", devices, true);
  res.json({
    deviceId: device.deviceId,
    deviceName: device.deviceName,
    paired: device.status === "paired",
    pairCode: device.pairCode,
    screenId: device.screenId
  });
});

function resolveScreenAndPlaylist(screenIdentifier) {
  const screens = readData("screens");
  let screen = screens.find(
    s =>
      String(s.id) === String(screenIdentifier) ||
      String(s.shortCode) === String(screenIdentifier) ||
      String(s.name).toLowerCase() === String(screenIdentifier).toLowerCase()
  );

  // ఒకవేళ /tv1 లేదా డిఫాల్ట్ స్క్రీన్ కోడ్ దొరకకపోతే మొదటి స్క్రీన్‌ను తీసుకోవడం
  if (!screen && screens.length > 0) {
    screen = screens[0];
  }
  if (!screen) {
    screen = {
      id: String(screenIdentifier || "tv1"),
      shortCode: "1",
      name: String(screenIdentifier || "TV 1"),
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
    const timeOK = start === end
      ? true
      : start < end
      ? minutes >= start && minutes < end
      : minutes >= start || minutes < end;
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

  // ఒకవేళ ప్లేలిస్ట్ అసైన్ చేయకపోతే, అప్‌లోడ్ చేసిన యాక్టివ్ యాడ్స్ అన్నీ ఆటోమేటిక్‌గా ప్లే అయ్యేలా Fallback
  if (playerAds.length === 0 && ads.length > 0) {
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
      (targetMode === "SELECTED" && targetIds.includes(String(screen.id))) ||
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
    syncRevision: sys.syncRevision || Date.now(),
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
      categoryFeatures: sys.categoryFeatures || {},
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
  res.json({
    paired: true,
    ...resolved,
    serverTime: now(),
    heartbeatInterval: 2000
  });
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

// TV Player Endpoints (/api/tv/:id/player మరియు /api/player/sync రెండూ సపోర్ట్)
app.get(["/api/tv/:id/player", "/api/player/sync"], (req, res) => {
  const id = req.params.id || req.query.screenId || "1";
  const resolved = resolveScreenAndPlaylist(id);
  res.json({
    ok: true,
    version: resolved.syncRevision,
    ...resolved,
    serverTime: now(),
    heartbeatInterval: 2000
  });
});

app.post("/api/tv/:id/playback", (req, res) => {
  const screens = readData("screens");
  const areas = readData("areas");
  const screen = screens.find(
    s => String(s.id) === String(req.params.id) || String(s.shortCode) === String(req.params.id)
  ) || { id: String(req.params.id), name: `TV ${req.params.id}`, areaId: "" };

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
  writeData("playback", playback.slice(-50000), true);

  if (screens.some(s => String(s.id) === String(screen.id))) {
    screen.status = "online";
    screen.lastSeen = report.createdAt;
    writeData("screens", screens, true);
  }
  res.json(report);
});

app.get("/api/backup", auth, (req, res) => {
  res.json({
    version: "3.2.0",
    ...getFullSnapshot()
  });
});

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

// Built-in Anti-Stuck TV Player (/player, /tv1, /tv2)
app.get(["/player", "/tv1", "/tv2", "/screen/:id"], (req, res) => {
  const publicPlayer = path.join(PUBLIC_DIR, "player.html");
  if (req.path === "/player" && fs.existsSync(publicPlayer)) {
    return res.sendFile(publicPlayer);
  }
  const screenId = req.params.id || (req.path === "/tv2" ? "2" : req.query.screenId || "1");
  res.set("Content-Type", "text/html; charset=utf-8");
  res.send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Telugu Focus TV Ads Player - ${screenId}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #000; color: #fff; overflow: hidden; font-family: sans-serif; }
    #stage { width: 100vw; height: 100vh; display: flex; align-items: center; justify-content: center; }
    video, img { width: 100%; height: 100%; object-fit: contain; background: #000; }
    #badge { position: fixed; top: 10px; right: 12px; background: rgba(0,0,0,0.65); padding: 4px 10px; border-radius: 6px; font-size: 12px; color: #4ade80; z-index: 50; }
    #ticker { position: fixed; bottom: 0; left: 0; width: 100%; background: #b91c1c; color: #fff; font-size: 22px; font-weight: bold; padding: 8px 0; display: none; z-index: 40; }
    #emergency { position: fixed; inset: 0; background: #7f1d1d; color: #fff; display: none; flex-direction: column; align-items: center; justify-content: center; z-index: 100; text-align: center; padding: 24px; }
  </style>
</head>
<body>
  <div id="badge">● LIVE SYNC (${screenId})</div>
  <div id="emergency"><h1 id="emTitle" style="font-size:42px;margin-bottom:16px;"></h1><p id="emMsg" style="font-size:26px;"></p></div>
  <div id="stage"><h2 style="color:#94a3b8;">Loading Ads...</h2></div>
  <div id="ticker"><marquee id="tickerText"></marquee></div>
  <script>
    const SCREEN_ID = "${screenId}";
    let playlist = [], idx = 0, lastSig = "", timer = null, lastCmdId = "";

    async function sync() {
      try {
        const res = await fetch('/api/tv/' + encodeURIComponent(SCREEN_ID) + '/player?t=' + Date.now(), { cache: 'no-store' });
        const d = await res.json();
        if (!d.ok) return;

        if (d.screen && d.screen.lastCommand && d.screen.lastCommand.id !== lastCmdId) {
          if (lastCmdId && d.screen.lastCommand.type === "RELOAD_APP") return location.reload();
          lastCmdId = d.screen.lastCommand.id;
        }

        const em = d.systemSettings || {};
        const emDiv = document.getElementById('emergency');
        if (em.emergencyActive) {
          emDiv.style.display = 'flex';
          document.getElementById('emTitle').textContent = em.emergencyTitle || 'EMERGENCY';
          document.getElementById('emMsg').textContent = em.emergencyText || '';
        } else {
          emDiv.style.display = 'none';
        }

        const tk = document.getElementById('ticker');
        if (d.tickers && d.tickers.length) {
          tk.style.display = 'block';
          document.getElementById('tickerText').textContent = d.tickers.map(x => x.text || x).join('   ★   ');
        } else {
          tk.style.display = 'none';
        }

        const nextAds = d.ads || [];
        const sig = JSON.stringify(nextAds.map(a => a.id + ':' + a.fileUrl));
        if (sig !== lastSig) {
          const wasEmpty = playlist.length === 0;
          lastSig = sig;
          playlist = nextAds;
          if (idx >= playlist.length) idx = 0;
          if (wasEmpty || playlist.length === 0) nextAd();
        }
      } catch (e) {}
    }

    function nextAd() {
      clearTimeout(timer);
      const stage = document.getElementById('stage');
      if (!playlist.length) {
        stage.innerHTML = '<h2 style="color:#94a3b8;">No Active Ads Scheduled</h2>';
        return;
      }
      if (idx >= playlist.length) idx = 0;
      const ad = playlist[idx];
      idx = (idx + 1) % playlist.length;

      fetch('/api/tv/' + encodeURIComponent(SCREEN_ID) + '/playback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adId: ad.id, adName: ad.name, duration: ad.duration || 15 })
      }).catch(() => {});

      const url = ad.fileUrl || '';
      const isImg = (ad.fileType || '').startsWith('image/') || /\\.(jpg|jpeg|png|webp|gif)$/i.test(url);
      if (isImg) {
        stage.innerHTML = '<img src="' + url + '" />';
        timer = setTimeout(nextAd, (Number(ad.duration) || 15) * 1000);
      } else {
        stage.innerHTML = '<video id="vp" src="' + url + '" autoplay muted playsinline preload="auto"></video>';
        const v = document.getElementById('vp');
        v.onended = nextAd;
        v.onerror = () => setTimeout(nextAd, 1000);
        v.play().catch(() => setTimeout(nextAd, 1500));
        timer = setTimeout(nextAd, ((Number(ad.duration) || 15) + 4) * 1000);
      }
    }

    sync();
    setInterval(sync, 2000);
  </script>
</body>
</html>`);
});

app.use("/api", (req, res) => {
  res.status(404).json({ error: "API endpoint not found", path: req.originalUrl });
});

app.use((req, res) => {
  const indexFile = path.join(DIST_DIR, "index.html");
  if (fs.existsSync(indexFile)) {
    return res.sendFile(indexFile);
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
    console.log(`TFT ADS MANAGER v3.2 running on 0.0.0.0:${PORT}`);
  });
});