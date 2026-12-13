const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "30mb" }));
app.use(express.urlencoded({ extended: true, limit: "30mb" }));

// CORS & No-Cache
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const publicDir = fs.existsSync(path.join(__dirname, "public"))
  ? path.join(__dirname, "public")
  : __dirname;
app.use(express.static(publicDir, { index: false }));

// Upstash Redis Safe Connection
let redisClient = null;
try {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    const { Redis } = require("@upstash/redis");
    redisClient = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
} catch (err) {
  console.warn("Redis init warning:", err.message);
}

const MASTER_KEY = "tft_ads_pro_19_categories_master";
let memoryState = null;

function createDefault19State() {
  return {
    version: Date.now(),
    updatedAt: new Date().toISOString(),
    // 1. Dashboard & 2. Live Center & Emergency
    cat1_dashboard: { mode: "auto" },
    cat2_liveEmergency: { active: false, title: "", message: "", mediaUrl: "", screens: ["ALL"] },
    // 2B. Outdoor LED & DTH/JioTV
    cat2b_outdoorLed: [],
    // 3. Areas & Zones
    cat3_zones: [{ id: "zone_all", name: "All Zones", active: true }],
    // 4. TV Screens & LED Walls
    screens: [
      { id: "tv1", code: "1", name: "Redappa", area: "Remote", status: "online" },
      { id: "tv2", code: "2", name: "Seenu", area: "Remote", status: "offline" },
    ],
    cat4_screens: [],
    // 5. Advertisements & Media
    ads: [],
    cat5_ads: [],
    deletedAdIds: [],
    // 6. Playlists
    playlists: [],
    cat6_playlists: [],
    // 7. Time Schedules
    schedules: [],
    cat7_schedules: [],
    // 8. Flash News & Tickers
    tickers: [],
    cat8_tickers: [],
    // 9. Social Media Syndicate
    cat9_socialSyndicate: [],
    // 10. Brand & Layout
    brandLayout: {
      fontFamily: "Ramabhadra",
      fontWeight: "bold",
      appFontSize: 15,
      tickerFontSize: 24,
      logoUrl: "",
      logoSize: 120,
      logoPosition: "top-left",
      showClock: true,
      showWatermark: true,
      themeColor: "#1d4ed8",
    },
    cat10_brandLayout: {},
    // 11. Franchise & Owners
    cat11_franchises: [],
    // 12. Clients (CRM)
    clients: [],
    cat12_clients: [],
    // 13. Billing & Invoices
    invoices: [],
    cat13_billing: [],
    // 14. Marketing Leads
    cat14_marketingLeads: [],
    // 15. AI Ad & Script Tools
    cat15_aiScripts: [],
    // 16. Playback Reports (Real Proof of Play)
    proofOfPlay: [],
    cat16_reports: [],
    // 17. System Alerts & Logs
    cat17_alertsLogs: [],
    // 18. Users, Password & Backup
    users: [{ username: "admin", role: "superadmin" }],
    cat18_usersBackup: [],
    // 19. Telugu Focus TV Ads Player Settings
    playerSettings: {
      volume: 5,
      syncIntervalSec: 2,
      autoStartBoot: true,
      offlineCache: true,
      kioskLock: false,
      lastCacheClearAt: 0,
      forceReloadAt: 0,
    },
    cat19_playerSettings: {},
  };
}

function toSmoothPlayableUrl(rawUrl, resourceType) {
  if (!rawUrl || resourceType === "image") return rawUrl;
  if (rawUrl.includes("res.cloudinary.com") && rawUrl.includes("/video/upload/")) {
    const clean = rawUrl.replace(/\.[^/.]+$/, ".mp4");
    if (!clean.includes("vc_h264")) {
      return clean.replace("/video/upload/", "/video/upload/f_mp4,vc_h264,ac_aac,q_auto:good/");
    }
    return clean;
  }
  return rawUrl;
}

async function readMasterState() {
  const base = createDefault19State();
  try {
    const raw = redisClient ? await redisClient.get(MASTER_KEY) : memoryState;
    if (!raw) return base;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;

    // పాత & కొత్త కీలను సమన్వయం చేయడం (19 కేటగిరీలలో ఏదీ మిస్ అవ్వకుండా)
    const rawAds = parsed.ads || parsed.cat5_ads || [];
    const smoothAds = rawAds.map((a) => ({
      ...a,
      mediaUrl: toSmoothPlayableUrl(a.mediaUrl, a.resourceType),
    }));

    const mergedScreens =
      Array.isArray(parsed.screens) && parsed.screens.length
        ? parsed.screens
        : Array.isArray(parsed.cat4_screens) && parsed.cat4_screens.length
        ? parsed.cat4_screens
        : base.screens;

    const mergedTickers = parsed.tickers || parsed.cat8_tickers || [];
    const mergedPlaylists = parsed.playlists || parsed.cat6_playlists || [];
    const mergedSchedules = parsed.schedules || parsed.cat7_schedules || [];
    const mergedBrand = { ...base.brandLayout, ...(parsed.brandLayout || {}), ...(parsed.cat10_brandLayout || {}) };
    const mergedPlayer = { ...base.playerSettings, ...(parsed.playerSettings || {}), ...(parsed.cat19_playerSettings || {}) };

    return {
      ...base,
      ...parsed,
      ads: smoothAds,
      cat5_ads: smoothAds,
      screens: mergedScreens,
      cat4_screens: mergedScreens,
      tickers: mergedTickers,
      cat8_tickers: mergedTickers,
      playlists: mergedPlaylists,
      cat6_playlists: mergedPlaylists,
      schedules: mergedSchedules,
      cat7_schedules: mergedSchedules,
      brandLayout: mergedBrand,
      cat10_brandLayout: mergedBrand,
      playerSettings: mergedPlayer,
      cat19_playerSettings: mergedPlayer,
      proofOfPlay: Array.isArray(parsed.proofOfPlay) ? parsed.proofOfPlay : [],
      deletedAdIds: Array.isArray(parsed.deletedAdIds) ? parsed.deletedAdIds : [],
    };
  } catch (err) {
    console.error("readMasterState error:", err.message);
    return memoryState || base;
  }
}

async function writeMasterState(nextState) {
  nextState.version = Date.now();
  nextState.updatedAt = new Date().toISOString();

  // సింక్ కీలను రెండు పేర్లలోనూ సమానంగా ఉంచడం
  if (Array.isArray(nextState.ads)) nextState.cat5_ads = nextState.ads;
  if (Array.isArray(nextState.screens)) nextState.cat4_screens = nextState.screens;
  if (Array.isArray(nextState.tickers)) nextState.cat8_tickers = nextState.tickers;
  if (Array.isArray(nextState.playlists)) nextState.cat6_playlists = nextState.playlists;
  if (Array.isArray(nextState.schedules)) nextState.cat7_schedules = nextState.schedules;
  if (nextState.brandLayout) nextState.cat10_brandLayout = nextState.brandLayout;
  if (nextState.playerSettings) nextState.cat19_playerSettings = nextState.playerSettings;

  memoryState = nextState;
  if (redisClient) {
    await redisClient.set(MASTER_KEY, JSON.stringify(nextState));
  }
  return nextState;
}

app.get("/health", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// 1. Direct Browser -> Cloudinary Upload Signature
app.get("/api/cloudinary/sign", (req, res) => {
  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      return res.status(500).json({ ok: false, error: "Cloudinary keys missing in Railway Variables" });
    }
    const timestamp = Math.round(Date.now() / 1000);
    const folder = "tft_ads_manager_pro";
    const signature = crypto
      .createHash("sha1")
      .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
      .digest("hex");
    res.json({ ok: true, timestamp, signature, folder, cloudName, apiKey });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 2. Save Direct Uploaded Ad (Bulk / Single)
app.post("/api/ads/save-direct", async (req, res) => {
  try {
    const { title, client, duration, mediaUrl, publicId, resourceType, fileSize, screens } = req.body || {};
    if (!mediaUrl) return res.status(400).json({ ok: false, error: "mediaUrl required" });

    const state = await readMasterState();
    const newAd = {
      id: `ad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title || "TFT Ad",
      client: client || "TFT ALL Ads",
      duration: Math.max(1, Number(duration || 15)),
      mediaUrl: toSmoothPlayableUrl(mediaUrl, resourceType),
      publicId: publicId || "",
      resourceType: resourceType || "video",
      fileSize: Number(fileSize || 0),
      screens: Array.isArray(screens) && screens.length ? screens : ["ALL"],
      enabled: true,
      createdAt: new Date().toISOString(),
    };

    state.ads = [newAd, ...(state.ads || [])];
    const updated = await writeMasterState(state);
    res.json({ ok: true, ad: newAd, version: updated.version });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 3. Edit / Change / Replace Ad
app.put("/api/ads/:id", async (req, res) => {
  try {
    const state = await readMasterState();
    const idx = (state.ads || []).findIndex((a) => a.id === req.params.id);
    if (idx === -1) return res.status(404).json({ ok: false, error: "Ad not found" });

    const existing = state.ads[idx];
    if (req.body.mediaUrl) {
      existing.mediaUrl = toSmoothPlayableUrl(req.body.mediaUrl, req.body.resourceType || existing.resourceType);
    }
    if (req.body.title !== undefined) existing.title = req.body.title;
    if (req.body.client !== undefined) existing.client = req.body.client;
    if (req.body.duration !== undefined) existing.duration = Math.max(1, Number(req.body.duration));
    if (req.body.enabled !== undefined) existing.enabled = req.body.enabled === true || req.body.enabled === "true";
    if (req.body.screens !== undefined) existing.screens = req.body.screens;

    state.ads[idx] = existing;
    const updated = await writeMasterState(state);
    res.json({ ok: true, ad: existing, version: updated.version });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 4. Delete Ad (Manager + APK USB Auto-Delete)
app.delete("/api/ads/:id", async (req, res) => {
  try {
    const state = await readMasterState();
    state.ads = (state.ads || []).filter((a) => a.id !== req.params.id);
    state.deletedAdIds = Array.from(new Set([req.params.id, ...(state.deletedAdIds || [])])).slice(0, 300);
    state.proofOfPlay = (state.proofOfPlay || []).filter((l) => l.adId !== req.params.id);

    const updated = await writeMasterState(state);
    res.json({ ok: true, version: updated.version });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 5. 19 Categories Full Read & Sync (<5s)
app.get(["/api/state", "/api/19state"], async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const state = await readMasterState();
    res.json({ ok: true, state });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post(["/api/state", "/api/state/update", "/api/19state/sync"], async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    const current = await readMasterState();
    const body = req.body || {};

    let next = { ...current };
    if (body.fullState && typeof body.fullState === "object") {
      next = { ...next, ...body.fullState };
    } else if (body.patch && typeof body.patch === "object") {
      next = { ...next, ...body.patch };
    } else if (body.categoryKey) {
      next[body.categoryKey] = body.data;
    } else if (typeof body === "object" && Object.keys(body).length > 0 && !body.action) {
      next = { ...next, ...body };
    }

    if (body.action === "CLEAR_CACHE") {
      next.playerSettings = { ...(next.playerSettings || {}), lastCacheClearAt: Date.now() };
    } else if (body.action === "FORCE_RELOAD") {
      next.playerSettings = { ...(next.playerSettings || {}), forceReloadAt: Date.now() };
    }

    const saved = await writeMasterState(next);
    res.json({ ok: true, version: saved.version, state: saved });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 6. Real-Time <5s Player Sync (Web & Android APK)
app.get("/api/player/sync", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const clientV = Number(req.query.v || 0);
    const screenId = String(req.query.screenId || "ALL");
    const state = await readMasterState();

    // స్క్రీన్ ఆన్‌లైన్ స్టేటస్ నమోదు
    const scr = (state.screens || []).find((s) => s.id === screenId || s.code === screenId);
    if (scr) {
      scr.status = "online";
      scr.lastSeen = Date.now();
    }

    if (clientV && clientV === state.version) {
      return res.json({ ok: true, changed: false, version: state.version });
    }

    const activeAds = (state.ads || [])
      .filter((a) => a.enabled !== false && (!a.screens || a.screens.includes("ALL") || a.screens.includes(screenId)))
      .map((a) => ({
        ...a,
        mediaUrl: toSmoothPlayableUrl(a.mediaUrl, a.resourceType),
      }));

    res.json({
      ok: true,
      changed: true,
      version: state.version,
      updatedAt: state.updatedAt,
      ads: activeAds,
      deletedAdIds: state.deletedAdIds || [],
      playlists: state.playlists || [],
      schedules: state.schedules || [],
      tickers: state.tickers || [],
      liveEmergency: state.cat2_liveEmergency || { active: false },
      brandLayout: state.brandLayout || {},
      playerSettings: state.playerSettings || {},
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 7. Real Proof-of-Play Reports
app.post("/api/reports/log", async (req, res) => {
  try {
    const { adId, adTitle, screenId, screenName } = req.body || {};
    if (!adId) return res.status(400).json({ ok: false });
    const state = await readMasterState();
    state.proofOfPlay.unshift({
      adId,
      adTitle: adTitle || "Ad",
      screenId: screenId || "tv1",
      screenName: screenName || screenId || "TV Screen",
      playedAt: new Date().toISOString(),
    });
    if (state.proofOfPlay.length > 5000) state.proofOfPlay.length = 5000;
    await writeMasterState(state);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/reports", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    const state = await readMasterState();
    const logs = state.proofOfPlay || [];
    const byAd = {};
    logs.forEach((l) => {
      if (!byAd[l.adId]) byAd[l.adId] = { adId: l.adId, title: l.adTitle, totalPlays: 0, screens: {}, lastPlayed: l.playedAt };
      byAd[l.adId].totalPlays += 1;
      byAd[l.adId].screens[l.screenName] = (byAd[l.adId].screens[l.screenName] || 0) + 1;
      if (l.playedAt > byAd[l.adId].lastPlayed) byAd[l.adId].lastPlayed = l.playedAt;
    });
    res.json({ ok: true, adSummary: Object.values(byAd) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 8. Telugu Focus TV Ads Player (/player, /tv1, /tv2)
app.get(["/player", "/tv1", "/tv2", "/screen/:id"], (req, res) => {
  const screenId = req.params.id || (req.path === "/tv2" ? "tv2" : req.query.screenId || "tv1");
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
    let playlist = [], idx = 0, ver = 0, timer = null, lastReloadAt = 0;

    async function sync() {
      try {
        const res = await fetch('/api/player/sync?screenId=' + encodeURIComponent(SCREEN_ID) + '&t=' + Date.now(), { cache: 'no-store' });
        const d = await res.json();
        if (!d.ok) return;

        // 19. Force Reload All Devices Now బటన్ నొక్కినప్పుడు
        if (d.playerSettings && d.playerSettings.forceReloadAt && d.playerSettings.forceReloadAt !== lastReloadAt) {
          if (lastReloadAt !== 0) return location.reload();
          lastReloadAt = d.playerSettings.forceReloadAt;
        }

        // 2. Live Center & Emergency అలర్ట్
        const emDiv = document.getElementById('emergency');
        if (d.liveEmergency && d.liveEmergency.active) {
          emDiv.style.display = 'flex';
          document.getElementById('emTitle').textContent = d.liveEmergency.title || 'EMERGENCY ALERT';
          document.getElementById('emMsg').textContent = d.liveEmergency.message || '';
        } else {
          emDiv.style.display = 'none';
        }

        // 8. Flash News & Tickers
        const tk = document.getElementById('ticker');
        if (d.tickers && d.tickers.length) {
          tk.style.display = 'block';
          document.getElementById('tickerText').textContent = d.tickers.map(x => x.text || x).join('   ★   ');
        } else {
          tk.style.display = 'none';
        }

        if (d.version !== ver) {
          const empty = playlist.length === 0;
          ver = d.version;
          playlist = d.ads || [];
          if (idx >= playlist.length) idx = 0;
          if (empty || playlist.length === 0) nextAd();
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

      fetch('/api/reports/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adId: ad.id, adTitle: ad.title, screenId: SCREEN_ID, screenName: SCREEN_ID })
      }).catch(() => {});

      const isImg = ad.resourceType === 'image' || /\\.(jpg|jpeg|png|webp|gif)$/i.test(ad.mediaUrl);
      if (isImg) {
        stage.innerHTML = '<img src="' + ad.mediaUrl + '" />';
        timer = setTimeout(nextAd, (ad.duration || 15) * 1000);
      } else {
        stage.innerHTML = '<video id="vp" src="' + ad.mediaUrl + '" autoplay muted playsinline preload="auto"></video>';
        const v = document.getElementById('vp');
        v.onended = nextAd;
        v.onerror = () => setTimeout(nextAd, 1000);
        v.play().catch(() => setTimeout(nextAd, 1500));
        timer = setTimeout(nextAd, ((ad.duration || 15) + 4) * 1000);
      }
    }

    sync();
    setInterval(sync, 2500);
  </script>
</body>
</html>`);
});

app.get("*", (req, res) => {
  const indexFile = path.join(publicDir, "index.html");
  if (fs.existsSync(indexFile)) {
    return res.sendFile(indexFile);
  }
  res.status(200).send("TFT ADS MANAGER PRO Online");
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`TFT ADS MANAGER PRO running on 0.0.0.0:${PORT}`);
});