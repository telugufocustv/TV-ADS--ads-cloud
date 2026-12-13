const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));

// CORS & No-Cache headers
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// Static frontend files (public లేదా root ఫోల్డర్)
const publicDir = fs.existsSync(path.join(__dirname, "public"))
  ? path.join(__dirname, "public")
  : __dirname;
app.use(express.static(publicDir, { index: false }));

// Safe Redis & Cloudinary Setup (ప్యాకేజీ లేకపోయినా సర్వర్ క్రాష్ అవ్వకుండా)
let redisClient = null;
try {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    const { Redis } = require("@upstash/redis");
    redisClient = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
  }
} catch (e) {
  console.warn("Upstash Redis init warning:", e.message);
}

const MASTER_KEY = "tft_ads_pro_19_categories_master";
let memoryFallbackState = null;

function getDefault19Categories() {
  return {
    version: Date.now(),
    updatedAt: new Date().toISOString(),
    ads: [],
    cat5_ads: [],
    deletedAdIds: [],
    screens: [
      { id: "tv1", code: "1", name: "Redappa", area: "Remote", status: "online" },
      { id: "tv2", code: "2", name: "Seenu", area: "Remote", status: "offline" },
    ],
    cat4_screens: [],
    cat2_liveEmergency: { active: false, title: "", message: "", mediaUrl: "", screens: ["ALL"] },
    cat2b_outdoorLed: [],
    cat3_zones: [{ id: "all", name: "All Zones", active: true }],
    cat6_playlists: [],
    cat7_schedules: [],
    cat8_tickers: [],
    tickers: [],
    cat9_socialSyndicate: [],
    cat10_brandLayout: {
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
    cat11_franchises: [],
    cat12_clients: [],
    cat13_billing: [],
    cat14_marketingLeads: [],
    cat15_aiScripts: [],
    cat16_reports: [],
    proofOfPlay: [],
    cat17_alertsLogs: [],
    cat18_usersBackup: [],
    cat19_playerSettings: {
      volume: 5,
      syncIntervalSec: 2,
      autoStartBoot: true,
      offlineCache: true,
      kioskLock: false,
      lastCacheClearAt: 0,
      forceReloadAt: 0,
    },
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
  const base = getDefault19Categories();
  try {
    let raw = null;
    if (redisClient) {
      raw = await redisClient.get(MASTER_KEY);
    } else {
      raw = memoryFallbackState;
    }
    if (!raw) return base;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const mergedAds = (parsed.ads || parsed.cat5_ads || []).map((a) => ({
      ...a,
      mediaUrl: toSmoothPlayableUrl(a.mediaUrl, a.resourceType),
    }));
    return {
      ...base,
      ...parsed,
      ads: mergedAds,
      cat5_ads: mergedAds,
      proofOfPlay: Array.isArray(parsed.proofOfPlay) ? parsed.proofOfPlay : [],
      deletedAdIds: Array.isArray(parsed.deletedAdIds) ? parsed.deletedAdIds : [],
    };
  } catch (err) {
    console.error("readMasterState error:", err.message);
    return memoryFallbackState || base;
  }
}

async function writeMasterState(nextState) {
  nextState.version = Date.now();
  nextState.updatedAt = new Date().toISOString();
  if (Array.isArray(nextState.ads)) nextState.cat5_ads = nextState.ads;
  memoryFallbackState = nextState;
  if (redisClient) {
    await redisClient.set(MASTER_KEY, JSON.stringify(nextState));
  }
  return nextState;
}

// Health check for Railway
app.get("/health", (req, res) => {
  res.status(200).json({ ok: true, status: "running", time: new Date().toISOString() });
});

// 1. Direct Browser -> Cloudinary Upload Signature (No extra package needed)
app.get("/api/cloudinary/sign", (req, res) => {
  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      return res.status(500).json({ ok: false, error: "Cloudinary env variables missing in Railway" });
    }
    const timestamp = Math.round(Date.now() / 1000);
    const folder = "tft_ads_manager_pro";
    const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(toSign).digest("hex");

    res.json({ ok: true, timestamp, signature, folder, cloudName, apiKey });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 2. Save Direct Uploaded Ad
app.post("/api/ads/save-direct", async (req, res) => {
  try {
    const { title, client, duration, mediaUrl, publicId, resourceType, fileSize, screens } = req.body || {};
    if (!mediaUrl) return res.status(400).json({ ok: false, error: "mediaUrl required" });

    const state = await readMasterState();
    const smoothUrl = toSmoothPlayableUrl(mediaUrl, resourceType);

    const newAd = {
      id: `ad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: title || "TFT Ad",
      client: client || "TFT ALL Ads",
      duration: Math.max(1, Number(duration || 15)),
      mediaUrl: smoothUrl,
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

// 3. Edit / Replace Existing Ad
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

// 5. 19 Categories State Read & Sync (<5s)
app.get(["/api/state", "/api/19state"], async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const state = await readMasterState();
    res.json({ ok: true, state });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post(["/api/state/update", "/api/19state/sync"], async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    const current = await readMasterState();
    const { categoryKey, data, patch, fullState, action } = req.body || {};

    let next = { ...current };
    if (fullState && typeof fullState === "object") {
      next = { ...next, ...fullState };
    } else if (patch && typeof patch === "object") {
      next = { ...next, ...patch };
    } else if (categoryKey) {
      next[categoryKey] = data;
    }

    if (action === "CLEAR_CACHE") {
      next.cat19_playerSettings = { ...(next.cat19_playerSettings || {}), lastCacheClearAt: Date.now() };
    } else if (action === "FORCE_RELOAD") {
      next.cat19_playerSettings = { ...(next.cat19_playerSettings || {}), forceReloadAt: Date.now() };
    }

    const saved = await writeMasterState(next);
    res.json({ ok: true, version: saved.version, state: saved });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 6. Player Sync API (<5s for Web Player & Android APK)
app.get("/api/player/sync", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const clientV = Number(req.query.v || 0);
    const screenId = String(req.query.screenId || "ALL");
    const state = await readMasterState();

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
      tickers: state.cat8_tickers || state.tickers || [],
      liveEmergency: state.cat2_liveEmergency || { active: false },
      brandLayout: state.cat10_brandLayout || {},
      playerSettings: state.cat19_playerSettings || {},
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

// 8. Built-in Telugu Focus TV Ads Player (/player, /tv1, /tv2)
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
  </style>
</head>
<body>
  <div id="badge">● LIVE (${screenId})</div>
  <div id="stage"><h2 style="color:#94a3b8;">Loading Ads...</h2></div>
  <div id="ticker"><marquee id="tickerText"></marquee></div>
  <script>
    const SCREEN_ID = "${screenId}";
    let playlist = [], idx = 0, ver = 0, timer = null;

    async function sync() {
      try {
        const res = await fetch('/api/player/sync?screenId=' + encodeURIComponent(SCREEN_ID) + '&t=' + Date.now(), { cache: 'no-store' });
        const d = await res.json();
        if (!d.ok) return;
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

// Serve Main Dashboard HTML
app.get("*", (req, res) => {
  const indexFile = path.join(publicDir, "index.html");
  if (fs.existsSync(indexFile)) {
    return res.sendFile(indexFile);
  }
  res.status(200).send("TFT ADS MANAGER PRO Server is Online");
});

// Railway Port & Host Binding (502 Bad Gateway నివారిస్తుంది)
const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`TFT ADS MANAGER PRO running on 0.0.0.0:${PORT}`);
});
