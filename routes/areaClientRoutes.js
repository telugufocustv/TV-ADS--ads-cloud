import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createAreaClientRouter({ DATA_DIR, UPLOAD_DIR, broadcastSyncEvent, scheduleCloudBackup }) {
  const router = express.Router();

  const AREA_UPLOAD_DIR = path.join(UPLOAD_DIR, "area_ads");
  const ORIG_DIR = path.join(AREA_UPLOAD_DIR, "original");
  const OPT_DIR = path.join(AREA_UPLOAD_DIR, "optimized");
  [DATA_DIR, ORIG_DIR, OPT_DIR].forEach(dir => fs.mkdirSync(dir, { recursive: true }));

  function makeUid(prefix) {
    return `${prefix}_${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  }

  function readJson(fileName) {
    const filePath = path.join(DATA_DIR, fileName);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, "[]", "utf8");
      return [];
    }
    try {
      const raw = fs.readFileSync(filePath, "utf8").trim();
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeJson(fileName, data) {
    const filePath = path.join(DATA_DIR, fileName);
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmpPath, filePath);
    if (scheduleCloudBackup) scheduleCloudBackup();
  }

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, ORIG_DIR),
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}_${crypto.randomBytes(5).toString("hex")}${path.extname(file.originalname)}`);
    }
  });

  const allowedExt = /\.(mp4|mov|mkv|avi|webm|mpeg|mpg|3gp|jpg|jpeg|png|webp|gif)$/i;
  const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
      if (!allowedExt.test(file.originalname)) {
        return cb(new Error("Unsupported video or image format!"));
      }
      cb(null, true);
    }
  });

  function calculatePayment(total, paid) {
    const t = Math.max(0, parseFloat(total) || 0);
    const p = Math.min(t, Math.max(0, parseFloat(paid) || 0));
    const pending = Number((t - p).toFixed(2));
    let status = "Pending";
    if (t > 0 && pending === 0) status = "Paid";
    else if (p > 0 && pending > 0) status = "Partially Paid";
    return { total_amount: t, paid_amount: p, pending_amount: pending, payment_status: status };
  }

  function syncAreaTvPlayer(tvId, action) {
    if (broadcastSyncEvent) {
      broadcastSyncEvent({
        eventId: makeUid("evt"),
        category: "area_client_ads",
        revision: Date.now(),
        scope: "DEVICES",
        targetScreenIds: [String(tvId)],
        command: "REFRESH",
        payload: { tv_id: tvId, action },
        timestamp: new Date().toISOString()
      });
    }
  }

  // 1. GET ALL TVs with Area, Ad Stats & Payments
  router.get("/tvs", (req, res) => {
    const areas = readJson("areas.json");
    const devices = readJson("devices.json");
    const ads = readJson("ads.json");
    const payments = readJson("payments.json");
    const today = new Date().toISOString().split("T")[0];

    let adsChanged = false;
    ads.forEach(ad => {
      if (ad.module === "AREA_CLIENT" && ad.expiry_date && ad.expiry_date < today && !ad.is_expired) {
        ad.is_expired = true;
        adsChanged = true;
      }
    });
    if (adsChanged) writeJson("ads.json", ads);

    const areaTvs = devices.filter(d => d.module === "AREA_CLIENT");
    const result = areaTvs.map(tv => {
      const area = areas.find(a => a.id === tv.area_id) || {};
      const tvAds = ads.filter(a => a.module === "AREA_CLIENT" && a.tv_id === tv.id);
      const tvAdIds = tvAds.map(a => a.id);
      const tvPayments = payments.filter(p => tvAdIds.includes(p.ad_id));

      return {
        ...tv,
        area_name: area.area_name || tv.area_name || "",
        city: area.city || tv.city || "",
        state: area.state || tv.state || "",
        total_ads: tvAds.length,
        active_ads: tvAds.filter(a => a.is_enabled && !a.is_expired).length,
        disabled_ads: tvAds.filter(a => !a.is_enabled && !a.is_expired).length,
        expired_ads: tvAds.filter(a => a.is_expired).length,
        total_payment: tvPayments.reduce((s, p) => s + (Number(p.total_amount) || 0), 0),
        paid_amount: tvPayments.reduce((s, p) => s + (Number(p.paid_amount) || 0), 0),
        pending_amount: tvPayments.reduce((s, p) => s + (Number(p.pending_amount) || 0), 0)
      };
    });

    res.json({ success: true, data: result });
  });

  // 2. CREATE NEW AREA & TV
  router.post("/tvs", (req, res) => {
    const { tv_title, tv_device_id, area_name, city, state } = req.body || {};
    if (!tv_title || !tv_device_id || !area_name) {
      return res.status(400).json({ success: false, message: "TV Title, Device ID & Area Name are required." });
    }

    const areas = readJson("areas.json");
    const devices = readJson("devices.json");

    let area = areas.find(
      a => a.area_name?.toLowerCase() === area_name.trim().toLowerCase() &&
           a.city?.toLowerCase() === (city || "").trim().toLowerCase()
    );
    if (!area) {
      area = {
        id: makeUid("AREA"),
        name: area_name.trim(),
        area_name: area_name.trim(),
        city: (city || "").trim(),
        state: (state || "").trim(),
        created_at: new Date().toISOString()
      };
      areas.push(area);
      writeJson("areas.json", areas);
    }

    const newTv = {
      id: makeUid("TV"),
      module: "AREA_CLIENT",
      tv_device_id: tv_device_id.trim(),
      tv_title: tv_title.trim(),
      area_id: area.id,
      area_name: area.area_name,
      city: area.city,
      state: area.state,
      storage_limit_mb: 5120,
      sync_status: "ONLINE",
      last_sync_at: new Date().toISOString(),
      playlist_version: 1,
      created_at: new Date().toISOString()
    };

    devices.push(newTv);
    writeJson("devices.json", devices);
    res.json({ success: true, data: newTv });
  });

  // 3. GET ALL ADS FOR A SPECIFIC TV
  router.get("/tvs/:tvId/ads", (req, res) => {
    const ads = readJson("ads.json").filter(a => a.module === "AREA_CLIENT" && a.tv_id === req.params.tvId);
    const clients = readJson("clients.json");
    const payments = readJson("payments.json");
    const schedules = readJson("schedules.json");

    const enriched = ads.map(ad => {
      const client = clients.find(c => c.id === ad.client_id) || {};
      const payment = payments.find(p => p.ad_id === ad.id) || { total_amount: 0, paid_amount: 0, pending_amount: 0, payment_status: "Pending" };
      const schedule = schedules.find(s => s.ad_id === ad.id) || { schedule_type: "NONE" };

      return {
        ...ad,
        client_name: client.client_name || ad.client_name || "Unknown",
        ...payment,
        schedule_type: schedule.schedule_type,
        start_time: schedule.start_time || "",
        end_time: schedule.end_time || "",
        start_date: schedule.start_date || "",
        end_date: schedule.end_date || "",
        specific_days: schedule.specific_days || ""
      };
    });

    res.json({ success: true, data: enriched });
  });

  // 4. UPLOAD & SAVE ADVERTISEMENT
  router.post("/ads/upload", upload.single("media_file"), async (req, res) => {
    try {
      const {
        tv_id, ad_title, client_name, social_url, audio_volume,
        total_amount, paid_amount, add_date, expiry_date,
        duration_seconds, schedule_type, start_date, end_date, start_time, end_time, specific_days
      } = req.body || {};

      const clients = readJson("clients.json");
      let client = clients.find(c => c.client_name?.toLowerCase() === String(client_name || "").trim().toLowerCase());
      if (!client) {
        client = {
          id: makeUid("CLI"),
          name: String(client_name || "").trim(),
          client_name: String(client_name || "").trim(),
          created_at: new Date().toISOString()
        };
        clients.push(client);
        writeJson("clients.json", clients);
      }

      const durSec = parseInt(duration_seconds, 10) || 15;
      const vol = Math.min(100, Math.max(0, parseInt(audio_volume, 10) ?? 100));
      const isSocial = !req.file && Boolean(social_url);
      const adType = isSocial ? "SOCIAL_URL" : (req.file.mimetype.startsWith("video/") ? "VIDEO" : "IMAGE");

      let fileMeta = {
        original_file_name: social_url || "",
        original_file_url: social_url || "",
        optimized_file_url: social_url || "",
        fileUrl: social_url || "",
        fileType: isSocial ? "social/stream" : req.file.mimetype,
        original_size_bytes: 0,
        optimized_size_bytes: 0,
        compression_percent: 0,
        mime_type: isSocial ? "text/url" : req.file.mimetype
      };

      if (req.file) {
        const relOrigUrl = `/uploads/area_ads/original/${req.file.filename}`;
        fileMeta = {
          original_file_name: req.file.originalname,
          original_file_url: relOrigUrl,
          optimized_file_url: relOrigUrl,
          fileUrl: relOrigUrl,
          fileType: req.file.mimetype,
          original_size_bytes: req.file.size,
          optimized_size_bytes: req.file.size,
          compression_percent: 0,
          mime_type: req.file.mimetype
        };
      }

      const adId = makeUid("AD");
      const newAd = {
        id: adId,
        module: "AREA_CLIENT",
        tv_id,
        client_id: client.id,
        client_name: client.client_name,
        name: String(ad_title || "").trim(),
        ad_title: String(ad_title || "").trim(),
        ad_type: adType,
        isSocial,
        social_url: social_url || null,
        audio_volume: vol,
        duration: durSec,
        duration_seconds: durSec,
        add_date: add_date || new Date().toISOString().split("T")[0],
        upload_date: new Date().toISOString(),
        expiry_date,
        is_enabled: true,
        is_expired: false,
        replacement_history: [],
        ...fileMeta
      };

      const ads = readJson("ads.json");
      ads.unshift(newAd);
      writeJson("ads.json", ads);

      const pay = calculatePayment(total_amount, paid_amount);
      const payments = readJson("payments.json");
      payments.push({ id: makeUid("PAY"), ad_id: adId, tv_id, ...pay, updated_at: new Date().toISOString() });
      writeJson("payments.json", payments);

      const schedules = readJson("schedules.json");
      schedules.push({
        id: makeUid("SCH"),
        ad_id: adId,
        schedule_type: schedule_type || "NONE",
        start_date: start_date || null,
        end_date: end_date || null,
        start_time: start_time || null,
        end_time: end_time || null,
        specific_days: specific_days || null
      });
      writeJson("schedules.json", schedules);

      const devices = readJson("devices.json");
      const tvIdx = devices.findIndex(d => d.id === tv_id);
      if (tvIdx !== -1) {
        devices[tvIdx].playlist_version = (devices[tvIdx].playlist_version || 1) + 1;
        devices[tvIdx].last_sync_at = new Date().toISOString();
        writeJson("devices.json", devices);
      }

      const audit = readJson("audit.json");
      audit.unshift({ id: makeUid("AUD"), action: "CREATE", ad_id: adId, tv_id, ad_title, timestamp: new Date().toISOString() });
      writeJson("audit.json", audit);

      syncAreaTvPlayer(tv_id, "AD_ADDED");
      res.json({ success: true, data: newAd });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 5. EDIT ADVERTISEMENT DETAILS
  router.put("/ads/:adId", (req, res) => {
    const ads = readJson("ads.json");
    const idx = ads.findIndex(a => a.id === req.params.adId);
    if (idx === -1) return res.status(404).json({ success: false, message: "Ad not found" });

    const { ad_title, audio_volume, duration_seconds, expiry_date, total_amount, paid_amount } = req.body || {};
    ads[idx] = {
      ...ads[idx],
      name: ad_title ?? ads[idx].name,
      ad_title: ad_title ?? ads[idx].ad_title,
      audio_volume: audio_volume !== undefined ? Number(audio_volume) : ads[idx].audio_volume,
      duration: duration_seconds !== undefined ? Number(duration_seconds) : ads[idx].duration,
      duration_seconds: duration_seconds !== undefined ? Number(duration_seconds) : ads[idx].duration_seconds,
      expiry_date: expiry_date ?? ads[idx].expiry_date,
      is_expired: expiry_date ? expiry_date < new Date().toISOString().split("T")[0] : ads[idx].is_expired
    };
    writeJson("ads.json", ads);

    if (total_amount !== undefined) {
      const payments = readJson("payments.json");
      const pIdx = payments.findIndex(p => p.ad_id === req.params.adId);
      const pay = calculatePayment(total_amount, paid_amount);
      if (pIdx !== -1) {
        payments[pIdx] = { ...payments[pIdx], ...pay, updated_at: new Date().toISOString() };
        writeJson("payments.json", payments);
      }
    }

    syncAreaTvPlayer(ads[idx].tv_id, "AD_EDITED");
    res.json({ success: true, data: ads[idx] });
  });

  // 6. REPLACE ADVERTISEMENT FILE
  router.post("/ads/:adId/replace", upload.single("media_file"), async (req, res) => {
    try {
      const ads = readJson("ads.json");
      const idx = ads.findIndex(a => a.id === req.params.adId);
      if (idx === -1) return res.status(404).json({ success: false, message: "Ad not found" });

      const existing = ads[idx];
      const durSec = parseInt(req.body?.duration_seconds, 10) || existing.duration_seconds;

      if (req.file) {
        const relOrigUrl = `/uploads/area_ads/original/${req.file.filename}`;
        const historyEntry = {
          old_file_name: existing.original_file_name,
          new_file_name: req.file.originalname,
          replaced_at: new Date().toISOString()
        };

        ads[idx] = {
          ...existing,
          name: req.body?.ad_title || existing.ad_title,
          ad_title: req.body?.ad_title || existing.ad_title,
          audio_volume: req.body?.audio_volume !== undefined ? Number(req.body.audio_volume) : existing.audio_volume,
          duration: durSec,
          duration_seconds: durSec,
          original_file_name: req.file.originalname,
          original_file_url: relOrigUrl,
          optimized_file_url: relOrigUrl,
          fileUrl: relOrigUrl,
          fileType: req.file.mimetype,
          original_size_bytes: req.file.size,
          optimized_size_bytes: req.file.size,
          compression_percent: 0,
          mime_type: req.file.mimetype,
          replacement_history: [historyEntry, ...(existing.replacement_history || [])]
        };
        writeJson("ads.json", ads);
      }

      syncAreaTvPlayer(existing.tv_id, "AD_REPLACED");
      res.json({ success: true, data: ads[idx] });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 7. BULK ENABLE / DISABLE / DELETE
  router.post("/ads/bulk-action", (req, res) => {
    const { ad_ids, action, tv_id } = req.body || {};
    if (!Array.isArray(ad_ids) || !ad_ids.length) return res.status(400).json({ success: false, message: "No ads selected" });

    let ads = readJson("ads.json");
    if (action === "ENABLE" || action === "DISABLE") {
      const enabled = action === "ENABLE";
      ads = ads.map(ad => ad_ids.includes(ad.id) ? { ...ad, is_enabled: enabled } : ad);
    } else if (action === "DELETE") {
      ads = ads.filter(ad => !ad_ids.includes(ad.id));
    }
    writeJson("ads.json", ads);

    syncAreaTvPlayer(tv_id, `BULK_${action}`);
    res.json({ success: true });
  });

  // 8. SERVER STORAGE REPORT PER TV
  router.get("/tvs/:tvId/server-report", (req, res) => {
    const devices = readJson("devices.json");
    const tv = devices.find(d => d.id === req.params.tvId);
    if (!tv) return res.status(404).json({ success: false, message: "TV not found" });

    const tvAds = readJson("ads.json").filter(a => a.module === "AREA_CLIENT" && a.tv_id === tv.id);
    const origBytes = tvAds.reduce((s, a) => s + (Number(a.original_size_bytes) || 0), 0);
    const optBytes = tvAds.reduce((s, a) => s + (Number(a.optimized_size_bytes) || 0), 0);

    const origMB = (origBytes / (1024 * 1024)).toFixed(2);
    const optMB = (optBytes / (1024 * 1024)).toFixed(2);
    const savingsMB = Math.max(0, origMB - optMB).toFixed(2);
    const remainingMB = Math.max(0, (tv.storage_limit_mb || 5120) - optMB).toFixed(2);

    res.json({
      success: true,
      report: {
        tv,
        total_original_storage_mb: origMB,
        optimized_storage_mb: optMB,
        total_storage_used_mb: optMB,
        remaining_storage_mb: remainingMB,
        compression_savings_mb: savingsMB,
        total_ads: tvAds.length,
        active_ads: tvAds.filter(a => a.is_enabled && !a.is_expired).length,
        disabled_ads: tvAds.filter(a => !a.is_enabled && !a.is_expired).length,
        expired_ads: tvAds.filter(a => a.is_expired).length,
        last_sync_time: tv.last_sync_at,
        tv_player_sync_status: tv.sync_status || "ONLINE"
      }
    });
  });

  // 9. PLAYER SYNC ENDPOINT FOR AREA TV
  router.get("/player/:tvDeviceId/playlist", (req, res) => {
    const devices = readJson("devices.json");
    const tv = devices.find(d => d.tv_device_id === req.params.tvDeviceId || d.id === req.params.tvDeviceId);
    if (!tv) return res.status(404).json({ success: false, message: "TV Device not registered" });

    const today = new Date().toISOString().split("T")[0];
    const ads = readJson("ads.json").filter(
      a => a.module === "AREA_CLIENT" && a.tv_id === tv.id && a.is_enabled && (!a.expiry_date || a.expiry_date >= today)
    );

    res.json({
      success: true,
      tv_id: tv.id,
      tv_title: tv.tv_title,
      playlist_version: tv.playlist_version || 1,
      ads: ads.map(a => ({
        id: a.id,
        title: a.ad_title,
        type: a.ad_type,
        url: a.optimized_file_url || a.original_file_url,
        volume: a.audio_volume,
        duration: a.duration_seconds
      }))
    });
  });

  return router;
}
