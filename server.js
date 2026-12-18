'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const TOKEN_SECRET = process.env.JWT_SECRET || crypto.randomBytes(24).toString('hex');
const MASTER_KEY = process.env.MASTER_RECOVERY_KEY || '';
const ENV_ADMIN_USER = (process.env.ADMIN_USER || 'admin').trim();
const ENV_ADMIN_PASS = (process.env.ADMIN_PASSWORD || '').trim();

function hashPassword(pw) {
  return crypto.createHash('sha256').update(String(pw || '')).digest('hex');
}

function defaultState() {
  const initialUsers = [];
  if (ENV_ADMIN_PASS) {
    initialUsers.push({
      id: 'usr_admin_1',
      username: ENV_ADMIN_USER,
      passwordHash: hashPassword(ENV_ADMIN_PASS),
      role: 'Super Admin',
      fullName: 'Primary Admin',
      status: 'Active',
      lastLogin: new Date().toISOString()
    });
  }
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    areas: [],
    screens: [],
    pendingPairs: [],
    ads: [],
    playlists: [],
    schedules: [],
    tickers: [],
    playback: [],
    franchises: [],
    clients: [],
    billings: [],
    leads: [],
    alerts: [],
    users: initialUsers,
    brandSettings: {
      brandName: 'TELUGU FOCUS TV ADS CONTROLLER',
      logoUrl: '',
      logoSize: 72,
      logoPosition: 'custom',
      logoX: 4,
      logoY: 4,
      showWatermark: false,
      showClock: true,
      showTicker: true,
      showLiveBadge: true,
      showLowerThird: false,
      lowerThirdText: 'TELUGU FOCUS TV • LIVE BROADCAST',
      tickerBg: '#b91c1c',
      tickerColor: '#ffffff',
      tickerSpeed: 22,
      tickerFontSize: 24,
      masterVolume: 2,
      instantLiveActive: false,
      instantLiveTitle: '',
      instantLiveUrl: '',
      instantLiveTarget: 'ALL',
      instantLiveScreenIds: [],
      instantLiveTickerText: '',
      featuredAdId: null,
      emergencyActive: false,
      emergencyTitle: '',
      emergencyBg: '#991b1b',
      stickers: [],
      categorySettings: {}
    },
    apkRemoteControl: {
      fastLiveSync: true,
      heartbeatSeconds: 120,
      defaultVolume: 2,
      autoStartOnBoot: true
    },
    cloudEnabled: Boolean(process.env.CDN_PUBLIC_URL),
    dbPersistent: true
  };
}

let state = defaultState();
if (fs.existsSync(STATE_FILE)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    state = { ...defaultState(), ...parsed };
  } catch (err) {
    console.error('Failed to load existing state.json, starting fresh:', err.message);
  }
}

function saveStateAndBroadcast(reason = 'STATE_UPDATED') {
  state.version = Number(state.version || 1) + 1;
  state.updatedAt = new Date().toISOString();
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  broadcastWs({ type: reason, version: state.version, updatedAt: state.updatedAt });
}

const APK_EXPORT_DIR = path.join(__dirname, '..', 'apk');
const LOCAL_DL_DIR = path.join(__dirname, 'downloads');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));
if (fs.existsSync(APK_EXPORT_DIR)) app.use('/downloads', express.static(APK_EXPORT_DIR));
if (fs.existsSync(LOCAL_DL_DIR)) app.use('/downloads', express.static(LOCAL_DL_DIR));
app.use(express.static(__dirname));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const clean = (file.originalname || 'media').replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${clean}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 1024 * 1024 * 1024 } });

function createToken(username) {
  const payload = Buffer.from(JSON.stringify({ username, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function authMiddleware(req, res, next) {
  // If no admin users configured yet, allow initial setup calls via /api/forgot-password or open access notice
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.user = decoded;
  return next();
}

// ---------- AUTH ENDPOINTS ----------
app.post('/api/login', (req, res) => {
  const { username = '', password = '' } = req.body || {};
  const u = state.users.find((x) => x.username.toLowerCase() === String(username).trim().toLowerCase());
  if (!u) {
    return res.status(401).json({ error: 'Account not found. Create/reset password using Forgot/Create Password.' });
  }
  if (u.passwordHash !== hashPassword(password)) {
    return res.status(401).json({ error: 'Invalid password' });
  }
  u.lastLogin = new Date().toISOString();
  saveStateAndBroadcast('USER_LOGIN');
  return res.json({ token: createToken(u.username), username: u.username, role: u.role || 'Admin' });
});

app.post('/api/forgot-password', (req, res) => {
  const { username = 'admin', masterKey = '', newPassword = '' } = req.body || {};
  if (!newPassword || String(newPassword).length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters.' });
  }
  if (MASTER_KEY && masterKey !== MASTER_KEY) {
    return res.status(403).json({ error: 'Invalid Master Recovery Key' });
  }
  if (!MASTER_KEY && state.users.length > 0 && masterKey !== 'RESET-INIT') {
    return res.status(403).json({ error: 'Set MASTER_RECOVERY_KEY on server env or enter recovery key.' });
  }
  const cleanUser = String(username).trim() || 'admin';
  const existing = state.users.find((x) => x.username.toLowerCase() === cleanUser.toLowerCase());
  if (existing) {
    existing.passwordHash = hashPassword(newPassword);
  } else {
    state.users.push({
      id: `usr_${Date.now()}`,
      username: cleanUser,
      passwordHash: hashPassword(newPassword),
      role: 'Super Admin',
      fullName: cleanUser,
      status: 'Active',
      lastLogin: new Date().toISOString()
    });
  }
  saveStateAndBroadcast('PASSWORD_UPDATED');
  return res.json({ ok: true, message: 'Password saved successfully' });
});

// ---------- CONTROLLER STATE & CRUD ENDPOINTS ----------
app.get('/api/state', authMiddleware, (_req, res) => {
  const safeUsers = state.users.map(({ passwordHash, ...rest }) => rest);
  res.json({ ...state, users: safeUsers });
});

['areas', 'screens', 'ads', 'playlists', 'schedules', 'tickers', 'franchises', 'clients', 'billings', 'leads'].forEach((key) => {
  app.put(`/api/${key}`, authMiddleware, (req, res) => {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: `Expected array for ${key}` });
    }
    state[key] = req.body;
    saveStateAndBroadcast(`${key.toUpperCase()}_UPDATED`);
    return res.json({ ok: true, count: state[key].length, version: state.version });
  });
});

app.get('/api/pair/pending', authMiddleware, (_req, res) => {
  res.json(state.pendingPairs || []);
});

app.post('/api/pair/approve', authMiddleware, (req, res) => {
  const { shortCode, pairCode, name, areaId, areaName, city, state: regionState } = req.body || {};
  const code = String(shortCode || pairCode || '').trim();
  const pendingIdx = (state.pendingPairs || []).findIndex((p) => p.shortCode === code || p.pairCode === code);
  const pending = pendingIdx >= 0 ? state.pendingPairs.splice(pendingIdx, 1)[0] : null;
  const screenId = pending?.deviceId || `scr_${Date.now()}`;
  const existingIdx = state.screens.findIndex((s) => s.id === screenId || s.shortCode === code);
  const screenObj = {
    id: screenId,
    name: name || pending?.deviceName || `TV Screen ${code}`,
    shortCode: code,
    deviceType: pending?.deviceType || 'Android TV',
    areaId: areaId || '',
    areaName: areaName || '',
    city: city || '',
    state: regionState || '',
    status: 'online',
    screenPower: 'on',
    volume: state.brandSettings?.masterVolume ?? 2,
    lastSeen: new Date().toISOString()
  };
  if (existingIdx >= 0) state.screens[existingIdx] = { ...state.screens[existingIdx], ...screenObj };
  else state.screens.push(screenObj);
  saveStateAndBroadcast('PAIR_APPROVED');
  res.json({ ok: true, screen: screenObj });
});

app.post('/api/screens/:id/command', authMiddleware, (req, res) => {
  const screenId = req.params.id;
  const cmd = String(req.body?.type || req.body?.command || 'REFRESH_ADS').trim();
  const pin = req.body?.pin ? String(req.body.pin) : undefined;
  const nowIso = new Date().toISOString();
  const expMs = Date.now() + 15 * 60_000;
  const cmdInfo = {
    id: `cmd_${Date.now()}`,
    type: cmd,
    ...(pin ? { pin } : {}),
    timestamp: nowIso,
    expiresAt: expMs,
    ackStatus: 'PENDING'
  };
  state.alerts.unshift({
    id: cmdInfo.id,
    title: `Command: ${cmd}`,
    message: `Target: ${screenId}`,
    severity: 'Info',
    status: 'Resolved',
    createdAt: nowIso
  });
  state.alerts = state.alerts.slice(0, 150);

  const applyToScreen = (s) => {
    const next = { ...s, pendingCommand: cmd, lastCommand: cmdInfo };
    if (cmd === 'SCREEN_OFF') next.screenPower = 'off';
    if (cmd === 'SCREEN_ON') next.screenPower = 'on';
    if (cmd === 'SET_PIN' && pin !== undefined) next.lockPin = pin;
    return next;
  };
  if (screenId === 'ALL') {
    state.screens = state.screens.map(applyToScreen);
  } else {
    state.screens = state.screens.map((s) => (s.id === screenId || s.shortCode === screenId ? applyToScreen(s) : s));
  }
  saveStateAndBroadcast('COMMAND_SENT');
  res.json({ ok: true, command: cmdInfo });
});

app.post('/api/set-volume', authMiddleware, (req, res) => {
  const vol = Math.max(0, Math.min(100, Number(req.body?.volume ?? 2)));
  const screenId = req.body?.screenId || 'ALL';
  if (screenId === 'ALL') {
    state.brandSettings.masterVolume = vol;
    state.screens = state.screens.map((s) => ({ ...s, volume: vol }));
  } else {
    state.screens = state.screens.map((s) => (s.id === screenId || s.shortCode === screenId ? { ...s, volume: vol } : s));
  }
  saveStateAndBroadcast('VOLUME_UPDATED');
  res.json({ ok: true, volume: vol });
});

app.post('/api/instant-live', authMiddleware, (req, res) => {
  const {
    active = true,
    title = '',
    streamUrl = '',
    url = '',
    target = 'ALL',
    screenIds = [],
    ticker = ''
  } = req.body || {};
  state.brandSettings.instantLiveActive = Boolean(active);
  if (title) state.brandSettings.instantLiveTitle = title;
  if (streamUrl || url) state.brandSettings.instantLiveUrl = streamUrl || url;
  if (!active && !streamUrl && !url) state.brandSettings.instantLiveUrl = '';
  state.brandSettings.instantLiveTarget = target || 'ALL';
  state.brandSettings.instantLiveScreenIds = Array.isArray(screenIds) ? screenIds : [];
  if (ticker !== undefined) state.brandSettings.instantLiveTickerText = ticker || '';
  saveStateAndBroadcast('INSTANT_LIVE_UPDATED');
  res.json({ ok: true });
});

app.post('/api/broadcast-all', authMiddleware, (req, res) => {
  const { playlistId, adId, groupTag } = req.body || {};
  const matchesGroup = (s) => !groupTag || groupTag === 'ALL' || (s.groupTag || '').toLowerCase() === String(groupTag).toLowerCase();
  if (playlistId) {
    state.screens = state.screens.map((s) => (matchesGroup(s) ? { ...s, playlistId } : s));
  } else if (adId) {
    state.brandSettings.featuredAdId = adId;
  }
  saveStateAndBroadcast('BROADCAST_ALL');
  res.json({ ok: true });
});

app.post('/api/broadcast-dth-led', authMiddleware, (req, res) => {
  const { title = 'LED Live', url = '', ticker = '', target = 'LED_WALLS', screenIds = [] } = req.body || {};
  state.brandSettings.instantLiveActive = true;
  state.brandSettings.instantLiveTitle = title;
  state.brandSettings.instantLiveUrl = url;
  state.brandSettings.instantLiveTarget = target || 'LED_WALLS';
  state.brandSettings.instantLiveScreenIds = Array.isArray(screenIds) ? screenIds : [];
  state.brandSettings.instantLiveTickerText = ticker || '';
  if (ticker) {
    state.tickers.unshift({ id: `tk_${Date.now()}`, text: ticker, type: 'Breaking', bg: '#b91c1c', color: '#ffffff', active: true });
  }
  saveStateAndBroadcast('DTH_LED_UPDATED');
  res.json({ ok: true });
});

app.post('/api/apk-remote-control', authMiddleware, (req, res) => {
  state.apkRemoteControl = { ...(state.apkRemoteControl || {}), ...(req.body || {}) };
  saveStateAndBroadcast('REMOTE_CONTROL_UPDATED');
  res.json({ ok: true });
});

app.put('/api/system-settings', authMiddleware, (req, res) => {
  state.brandSettings = { ...(state.brandSettings || {}), ...(req.body || {}) };
  saveStateAndBroadcast('SYSTEM_SETTINGS_UPDATED');
  res.json({ ok: true, brandSettings: state.brandSettings });
});

app.post('/api/users', authMiddleware, (req, res) => {
  const u = req.body || {};
  if (!u.username) return res.status(400).json({ error: 'username required' });
  const id = u.id || `usr_${Date.now()}`;
  const idx = state.users.findIndex((x) => x.id === id || x.username.toLowerCase() === u.username.toLowerCase());
  const next = {
    id,
    username: u.username,
    fullName: u.fullName || u.username,
    role: u.role || 'Operator',
    mobile: u.mobile || '',
    status: u.status || 'Active',
    passwordHash: u.password ? hashPassword(u.password) : (idx >= 0 ? state.users[idx].passwordHash : hashPassword('change_me'))
  };
  if (idx >= 0) state.users[idx] = { ...state.users[idx], ...next };
  else state.users.push(next);
  saveStateAndBroadcast('USERS_UPDATED');
  res.json({ ok: true });
});

app.delete('/api/users/:id', authMiddleware, (req, res) => {
  state.users = state.users.filter((u) => u.id !== req.params.id);
  saveStateAndBroadcast('USERS_UPDATED');
  res.json({ ok: true });
});

app.get('/api/alerts', authMiddleware, (_req, res) => {
  res.json(state.alerts || []);
});

app.post('/api/report-error', (req, res) => {
  const err = req.body || {};
  state.alerts.unshift({
    id: `alt_${Date.now()}`,
    title: err.title || 'Player Error',
    message: err.message || err.error || 'Unknown error',
    severity: err.severity || 'Warning',
    status: 'Open',
    createdAt: new Date().toISOString()
  });
  state.alerts = state.alerts.slice(0, 200);
  saveStateAndBroadcast('ALERT_REPORTED');
  res.json({ ok: true });
});

app.get('/api/backup', authMiddleware, (_req, res) => {
  res.json({ exportedAt: new Date().toISOString(), version: state.version, state });
});

app.post('/api/upload', authMiddleware, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const cdnBase = (process.env.CDN_PUBLIC_URL || '').trim().replace(/\/$/, '');
  const relPath = `/uploads/${req.file.filename}`;
  const fileUrl = cdnBase ? `${cdnBase}${relPath}` : relPath;
  res.json({
    ok: true,
    fileUrl,
    url: fileUrl,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size
  });
});

app.get('/api/cloud/metrics', authMiddleware, (_req, res) => {
  let totalUploadBytes = 0;
  try {
    for (const f of fs.readdirSync(UPLOAD_DIR)) {
      totalUploadBytes += fs.statSync(path.join(UPLOAD_DIR, f)).size;
    }
  } catch {}
  res.json({
    serverProvider: process.env.RAILWAY_ENVIRONMENT ? 'Railway Cloud' : 'Node.js Host',
    serverStatus: 'Running',
    r2Connected: Boolean(process.env.CDN_PUBLIC_URL),
    r2Bucket: process.env.R2_BUCKET || 'telugu-focus-tv-ads',
    usedStorageGb: Number((totalUploadBytes / (1024 ** 3)).toFixed(3)),
    totalStorageGb: 100,
    objectCount: state.ads.length,
    uptimeLabel: `${Math.floor(process.uptime() / 60)}m`
  });
});

// ---------- TV PLAYER SYNC ENDPOINTS (<3s Sync + Delta ETag) ----------
app.post('/api/device/register', (req, res) => {
  const { deviceId, deviceName = 'TV Screen', shortCode, pairCode, deviceType = 'Android TV' } = req.body || {};
  const id = String(deviceId || `dev_${Date.now()}`);
  const code = String(pairCode || shortCode || Math.floor(100000 + Math.random() * 900000));
  const existingScreen = state.screens.find((s) => s.id === id || s.shortCode === code);
  if (existingScreen) {
    existingScreen.status = 'online';
    existingScreen.lastSeen = new Date().toISOString();
    saveStateAndBroadcast('DEVICE_HEARTBEAT');
    return res.json({ paired: true, screenId: existingScreen.id, shortCode: existingScreen.shortCode, pairCode: existingScreen.shortCode, screenName: existingScreen.name });
  }
  const idx = state.pendingPairs.findIndex((p) => p.deviceId === id || p.shortCode === code);
  const nowIso = new Date().toISOString();
  const entry = { deviceId: id, deviceName, shortCode: code, pairCode: code, deviceType, requestedAt: nowIso, createdAt: nowIso };
  if (idx >= 0) state.pendingPairs[idx] = entry;
  else state.pendingPairs.push(entry);
  saveStateAndBroadcast('PAIR_REQUESTED');
  return res.json({ paired: false, screenId: id, shortCode: code, pairCode: code });
});

function isAdActiveToday(ad) {
  if (ad.active === false) return false;
  if (ad.approvalStatus && !['approved', ''].includes(String(ad.approvalStatus).trim().toLowerCase())) {
    return false;
  }
  const exp = String(ad.expiryDate || '').trim();
  if (exp) {
    const parsed = Date.parse(exp);
    if (!Number.isNaN(parsed)) {
      const endOfDay = parsed + 24 * 60 * 60 * 1000 - 1;
      if (Date.now() > endOfDay) return false;
    }
  }
  return true;
}

function isTimeWindowActive(sch) {
  if (!sch || sch.active === false) return false;
  const start = String(sch.startTime || sch.start || '').trim();
  const end = String(sch.endTime || sch.end || '').trim();
  if (!start || !end) return true;
  const toMin = (s) => {
    const p = s.split(':').map((n) => parseInt(n, 10));
    if (p.length < 2 || Number.isNaN(p[0]) || Number.isNaN(p[1])) return -1;
    return p[0] * 60 + p[1];
  };
  const sMin = toMin(start);
  const eMin = toMin(end);
  if (sMin < 0 || eMin < 0) return true;
  const now = new Date();
  const cur = now.getHours() * 60 + now.getMinutes();
  return eMin >= sMin ? (cur >= sMin && cur <= eMin) : (cur >= sMin || cur <= eMin);
}

app.get('/api/tv/:screenId/player', (req, res) => {
  const screenId = req.params.screenId;
  const screen = state.screens.find((s) => s.id === screenId || s.shortCode === screenId);
  if (screen) {
    screen.status = 'online';
    screen.lastSeen = new Date().toISOString();
  }
  const etag = `"v${state.version}-${screenId}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'no-cache');
  if (req.headers['if-none-match'] === etag || req.query.sinceVersion === `v${state.version}`) {
    return res.status(304).end();
  }

  let ads = (state.ads || []).filter(isAdActiveToday);
  const activeSch = (state.schedules || []).find((sc) => {
    if (!isTimeWindowActive(sc)) return false;
    if (screen && sc.screenId && sc.screenId !== 'ALL' && sc.screenId !== screen.id) {
      return false;
    }
    if (Array.isArray(sc.targetScreenIds) && sc.targetScreenIds.length > 0 && screen) {
      if (!sc.targetScreenIds.includes(screen.id)) return false;
    }
    return Boolean(sc.playlistId);
  });
  const effectivePlId = activeSch?.playlistId || screen?.playlistId;
  if (effectivePlId) {
    const pl = (state.playlists || []).find((p) => p.id === effectivePlId);
    if (pl && Array.isArray(pl.adIds) && pl.adIds.length > 0) {
      const map = new Map(ads.map((a) => [a.id, a]));
      const ordered = pl.adIds.map((id) => map.get(id)).filter(Boolean);
      if (ordered.length > 0) ads = ordered;
    }
  } else if (screen) {
    const targeted = ads.filter((a) => {
      if (!a.screenId && !a.tvTitle) return true;
      return a.screenId === screen.id || (a.tvTitle && screen.name && a.tvTitle.toLowerCase() === screen.name.toLowerCase());
    });
    if (targeted.length > 0) ads = targeted;
  }

  const featuredId = state.brandSettings?.featuredAdId;
  if (featuredId) {
    const fIdx = ads.findIndex((a) => a.id === featuredId);
    if (fIdx > 0) {
      ads = [ads[fIdx], ...ads.filter((_, i) => i !== fIdx)];
    }
  }

  const tickers = (state.tickers || []).filter((t) => {
    if (t.active === false) return false;
    if (Array.isArray(t.targetScreenIds) && t.targetScreenIds.length > 0 && screen) {
      return t.targetScreenIds.includes(screen.id);
    }
    return true;
  });
  const rawLastCmd = screen?.lastCommand || (screen?.pendingCommand ? {
    id: `cmd_${state.version}`,
    type: screen.pendingCommand,
    timestamp: state.updatedAt,
    expiresAt: Date.now() + 15 * 60_000,
    ackStatus: 'PENDING'
  } : null);
  const pendingCmd = rawLastCmd && rawLastCmd.ackStatus !== 'ACKED' ? {
    ...rawLastCmd,
    expiresAt: typeof rawLastCmd.expiresAt === 'number' ? rawLastCmd.expiresAt : (Date.now() + 15 * 60_000)
  } : null;

  return res.json({
    version: `v${state.version}`,
    syncVersion: `v${state.version}`,
    updatedAt: state.updatedAt,
    screen: screen || { id: screenId, name: screenId, volume: state.brandSettings?.masterVolume ?? 2 },
    effectiveVolume: screen?.volume ?? state.brandSettings?.masterVolume ?? 2,
    ads,
    playlists: state.playlists || [],
    tickers,
    brandSettings: state.brandSettings,
    schedules: state.schedules || [],
    lastCommand: pendingCmd,
    pendingCommand: pendingCmd?.type || screen?.pendingCommand || null
  });
});

app.post('/api/tv/:screenId/playback', (req, res) => {
  const screenId = req.params.screenId;
  const screen = state.screens.find((s) => s.id === screenId || s.shortCode === screenId);
  const body = req.body || {};
  const log = {
    id: body.id || `pb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    screenId,
    screenName: body.screenName || screen?.name || screenId,
    areaName: body.areaName || screen?.areaName || '',
    adId: body.adId || '',
    adName: body.adName || 'Ad',
    duration: Number(body.duration || 0),
    status: body.status || 'Played',
    errorReason: body.errorReason || null,
    timestamp: body.timestamp || new Date().toISOString()
  };
  if (!state.playback.some((x) => x.id === log.id)) {
    state.playback.unshift(log);
    state.playback = state.playback.slice(0, 5000);
    saveStateAndBroadcast('PLAYBACK_LOGGED');
  }
  res.json({ ok: true, id: log.id });
});

app.delete('/api/playback/:id', authMiddleware, (req, res) => {
  const before = (state.playback || []).length;
  state.playback = (state.playback || []).filter((x) => x.id !== req.params.id);
  if (state.playback.length !== before) saveStateAndBroadcast('PLAYBACK_DELETED');
  res.json({ ok: true, remaining: state.playback.length });
});

app.delete('/api/playback', authMiddleware, (_req, res) => {
  state.playback = [];
  saveStateAndBroadcast('PLAYBACK_CLEARED');
  res.json({ ok: true });
});

app.post('/api/tv/:screenId/command-ack', (req, res) => {
  const screenId = req.params.screenId;
  state.screens = state.screens.map((s) => (
    s.id === screenId || s.shortCode === screenId
      ? {
          ...s,
          pendingCommand: null,
          lastAck: req.body?.command || req.body?.type,
          lastCommand: s.lastCommand ? { ...s.lastCommand, ackStatus: 'ACKED', ackedAt: new Date().toISOString() } : null
        }
      : s
  ));
  saveStateAndBroadcast('COMMAND_ACKED');
  res.json({ ok: true });
});

app.post('/api/tv/:screenId/health', (req, res) => {
  const screenId = req.params.screenId;
  state.screens = state.screens.map((s) => (s.id === screenId ? { ...s, status: 'online', lastSeen: new Date().toISOString(), health: req.body } : s));
  res.json({ ok: true });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const pathname = (request.url || '/ws').split('?')[0];
  if (['/ws', '/ws/player', '/ws/manager'].includes(pathname)) {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

function broadcastWs(msg) {
  const raw = JSON.stringify(msg);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(raw);
    }
  });
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'CONNECTED', version: state.version, updatedAt: state.updatedAt }));
});

server.listen(PORT, () => {
  console.log(`TELUGU FOCUS TV ADS CONTROLLER Web & API running on http://localhost:${PORT}`);
});
