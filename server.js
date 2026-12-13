// === UNIVERSAL 19-CATEGORY <5 SECOND REAL-TIME SYNC ENGINE ===
const { Redis } = require("@upstash/redis");

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

const MASTER_KEY = "tft_ads_pro_19_categories_master";

// మొత్తం 19 కేటగిరీల పూర్తి డేటా స్ట్రక్చర్
function default19Categories() {
  return {
    version: Date.now(),
    updatedAt: new Date().toISOString(),
    cat1_dashboard: { activeMode: "normal" },
    cat2_liveEmergency: { active: false, title: "", message: "", mediaUrl: "", screens: ["ALL"] },
    cat2b_outdoorLed: [],
    cat3_zones: [{ id: "all", name: "All Zones", active: true }],
    cat4_screens: [],
    cat5_ads: [],
    cat6_playlists: [],
    cat7_schedules: [],
    cat8_tickers: [],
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
    deletedAdIds: [],
  };
}

async function get19State() {
  const raw = await redis.get(MASTER_KEY);
  const base = default19Categories();
  if (!raw) return base;
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  return { ...base, ...parsed };
}

async function save19State(merged) {
  merged.version = Date.now();
  merged.updatedAt = new Date().toISOString();
  await redis.set(MASTER_KEY, JSON.stringify(merged));
  return merged;
}

// A. మేనేజర్ లో 19 కేటగిరీల పూర్తి డేటా లోడ్ చేయడం
app.get("/api/19state", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const state = await get19State();
    res.json({ ok: true, state });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// B. 19 కేటగిరీలలో ఏది సేవ్/అప్‌డేట్ చేసినా వెంటనే Upstash Redis లో రాసి version మార్చడం
app.post("/api/19state/sync", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store");
    const current = await get19State();
    const { patch, fullState, action } = req.body || {};

    let next = fullState && typeof fullState === "object"
      ? { ...current, ...fullState }
      : { ...current, ...(patch || {}) };

    // "Clear Cache (All Devices)" లేదా "Save & Reload All Devices Now" నొక్కినప్పుడు
    if (action === "CLEAR_CACHE") {
      next.cat19_playerSettings = {
        ...(next.cat19_playerSettings || {}),
        lastCacheClearAt: Date.now(),
      };
    } else if (action === "FORCE_RELOAD") {
      next.cat19_playerSettings = {
        ...(next.cat19_playerSettings || {}),
        forceReloadAt: Date.now(),
      };
    }

    const saved = await save19State(next);
    res.json({ ok: true, version: saved.version, state: saved });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// C. Telugu Focus TV Ads Player (Web & APK) కోసం <5s రియల్-టైమ్ సింక్ ఎండ్‌పాయింట్
app.get("/api/player/sync", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const clientV = Number(req.query.v || 0);
    const screenId = String(req.query.screenId || "ALL");
    const state = await get19State();

    // మార్పు లేకపోతే అత్యంత వేగంగా చిన్న రెస్పాన్స్ పంపుతుంది
    if (clientV && clientV === state.version) {
      return res.json({ ok: true, changed: false, version: state.version });
    }

    // 5. Ads + 6. Playlists + 7. Schedules ఆధారంగా యాక్టివ్ ప్లేలిస్ట్
    const adsList = state.cat5_ads || state.ads || [];
    const activeAds = adsList.filter(
      (a) => a.enabled !== false && (!a.screens || a.screens.includes("ALL") || a.screens.includes(screenId))
    );

    res.json({
      ok: true,
      changed: true,
      version: state.version,
      updatedAt: state.updatedAt,
      liveEmergency: state.cat2_liveEmergency || state.liveEmergency || { active: false },
      outdoorLed: state.cat2b_outdoorLed || [],
      zones: state.cat3_zones || [],
      screens: state.cat4_screens || state.screens || [],
      ads: activeAds,
      playlists: state.cat6_playlists || [],
      schedules: state.cat7_schedules || [],
      tickers: state.cat8_tickers || state.tickers || [],
      brandLayout: state.cat10_brandLayout || {},
      playerSettings: state.cat19_playerSettings || {},
      deletedAdIds: state.deletedAdIds || [],
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});