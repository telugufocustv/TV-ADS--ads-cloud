import { useState } from "react";

export default function Ads({ data, reload, api, mediaUrl, Modal, Field }) {
  const ads = data.ads || [];
  const screens = data.screens || [];

  const [open, setOpen] = useState(false);
  const [editAd, setEditAd] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: "",
    clientName: "",
    duration: 15,
    file: null,
    videoUrl: "",
    startDate: "",
    startTime: "00:00",
    endDate: "",
    endTime: "23:59",
    afterEveryNAds: 0,
    randomInjection: false
  });

  function openNew() {
    setEditAd(null);
    setForm({
      name: "",
      clientName: "",
      duration: 15,
      file: null,
      videoUrl: "",
      startDate: "",
      startTime: "00:00",
      endDate: "",
      endTime: "23:59",
      afterEveryNAds: 0,
      randomInjection: false
    });
    setOpen(true);
  }

  function openEditModal(ad) {
    setEditAd(ad);
    setForm({
      name: ad.name || "",
      clientName: ad.clientName || "",
      duration: ad.duration || 15,
      file: null,
      videoUrl: ad.isSocial ? (ad.fileUrl || "") : "",
      startDate: ad.startDate || "",
      startTime: ad.startTime || "00:00",
      endDate: ad.endDate || "",
      endTime: ad.endTime || "23:59",
      afterEveryNAds: Number(ad.afterEveryNAds) || 0,
      randomInjection: Boolean(ad.randomInjection)
    });
    setOpen(true);
  }

  function getAdValidityBadge(ad) {
    const istIso = new Date(Date.now() + 330 * 60 * 1000).toISOString();
    const dNow = istIso.slice(0, 10);
    const tNow = istIso.slice(11, 16);

    if (ad.endDate && String(ad.endDate).trim() !== "") {
      if (dNow > String(ad.endDate).trim() || (dNow === String(ad.endDate).trim() && ad.endTime && tNow >= String(ad.endTime).trim())) {
        return { label: "⛔ Expired (Stopped)", bg: "#fee2e2", color: "#b91c1c" };
      }
    }
    if (ad.startDate && String(ad.startDate).trim() !== "") {
      if (dNow < String(ad.startDate).trim() || (dNow === String(ad.startDate).trim() && ad.startTime && tNow < String(ad.startTime).trim())) {
        return { label: "⏳ Scheduled Future", bg: "#fef3c7", color: "#92400e" };
      }
    }
    return { label: "🟢 Active", bg: "#dcfce7", color: "#15803d" };
  }

  async function saveAdvertisement() {
    if (!form.name.trim()) return alert("Ad Name ఇవ్వండి.");
    const cleanLink = String(form.videoUrl || "").trim();
    if (!editAd && !form.file && !cleanLink) {
      return alert("ఒక Video/Image File ఎంచుకోండి లేదా Social Media / Video URL ఇవ్వండి.");
    }

    setBusy(true);
    try {
      let uploadedData = {};
      if (form.file) {
        const formData = new FormData();
        formData.append("file", form.file);
        uploadedData = await api("/upload", { method: "POST", body: formData });
      } else if (cleanLink) {
        uploadedData = {
          fileUrl: cleanLink,
          fileType: "social/stream",
          isSocial: true,
          platform: "Auto Video URL",
          permanent: true
        };
      }

      const scheduleMeta = {
        name: form.name.trim(),
        clientName: form.clientName.trim(),
        duration: Number(form.duration) || 10,
        startDate: form.startDate || "",
        startTime: form.startTime || "00:00",
        endDate: form.endDate || "",
        endTime: form.endTime || "23:59",
        afterEveryNAds: Math.max(0, Number(form.afterEveryNAds) || 0),
        randomInjection: Boolean(form.randomInjection)
      };

      const next = editAd
        ? ads.map(item =>
            item.id === editAd.id
              ? { ...item, ...scheduleMeta, ...uploadedData, updatedAt: new Date().toISOString() }
              : item
          )
        : [
            ...ads,
            {
              id: `ad_${Date.now()}`,
              ...scheduleMeta,
              ...uploadedData,
              createdAt: new Date().toISOString()
            },
          ];

      await api("/ads", { method: "PUT", body: JSON.stringify(next) });
      setOpen(false);
      await reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function broadcastAdToAllTVs(ad) {
    if (!confirm(`"${ad.name}" యాడ్‌ను అన్ని (${screens.length}) టీవీలలో ఒకేసారి లైవ్ చేయాలా?`)) return;
    const res = await api("/broadcast-all", { method: "POST", body: JSON.stringify({ adId: ad.id }) });
    alert(`విజయవంతం! ${res.count} టీవీలలో ఇప్పుడు "${ad.name}" ప్లే అవుతోంది.`);
    await reload();
  }

  async function goInstantLiveWithAd(ad) {
    await api("/instant-live", { method: "POST", body: JSON.stringify({ active: true, adId: ad.id, target: "ALL" }) });
    alert(`🔴 "${ad.name}" ఇప్పుడు అన్ని టీవీలలో Instant Live ప్రసారం అవుతోంది!`);
    await reload();
  }

  async function deleteAdvertisement(ad) {
    if (!confirm(`"${ad.name}" యాడ్‌ను డిలీట్ చేయాలా?`)) return;
    await api("/ads", { method: "PUT", body: JSON.stringify(ads.filter(item => item.id !== ad.id)) });
    if (ad.fileKey && !ad.permanent && !ad.isSocial) {
      try { await api(`/upload?key=${encodeURIComponent(ad.fileKey)}`, { method: "DELETE" }); } catch {}
    }
    await reload();
  }

  const filteredAds = ads.filter(ad => {
    if (typeFilter === "SOCIAL" && !ad.isSocial) return false;
    if (typeFilter === "VIDEO" && (ad.isSocial || !ad.fileType?.startsWith("video/"))) return false;
    if (typeFilter === "IMAGE" && (ad.isSocial || ad.fileType?.startsWith("video/"))) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        String(ad.name || "").toLowerCase().includes(q) ||
        String(ad.clientName || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h2 style={{ margin: 0 }}>🎞 Advertisements Media Library ({filteredAds.length} / {ads.length})</h2>
          <small style={{ color: "#64748b" }}>Validity Date/Time Auto-Stop + Every N Ads Rotation / Random Injection</small>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="Search ad / client..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
          />
          <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <option value="ALL">All Types ({ads.length})</option>
            <option value="VIDEO">🎬 Videos</option>
            <option value="IMAGE">🖼 Images / Banners</option>
            <option value="SOCIAL">📱 Social / Live Links</option>
          </select>
          <button onClick={openNew} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>
            + Upload / Add Ad
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(285px, 1fr))", gap: "15px" }}>
        {filteredAds.map(ad => {
          const vBadge = getAdValidityBadge(ad);
          return (
            <div key={ad.id} style={{ border: "1px solid #e2e8f0", padding: "12px", borderRadius: "10px", background: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: "6px", marginBottom: "4px" }}>
                <h3 style={{ margin: 0, fontSize: "15px", color: "#0f172a" }}>{ad.name}</h3>
                <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "10px", fontWeight: "bold", background: vBadge.bg, color: vBadge.color, whiteSpace: "nowrap" }}>
                  {vBadge.label}
                </span>
              </div>

              {ad.clientName && <div style={{ fontSize: "11px", color: "#2563eb", marginBottom: "6px" }}>Client: {ad.clientName}</div>}

              <div style={{ width: "100%", height: "140px", background: "#000", borderRadius: "6px", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: "12px" }}>
                {ad.isSocial ? (
                  <div style={{ textAlign: "center", padding: "10px" }}>
                    <div style={{ fontSize: "24px" }}>📱</div>
                    <div>{ad.platform || "Social Media"}</div>
                  </div>
                ) : ad.fileType?.startsWith("video/") ? (
                  <video
                    key={`${ad.id}-${ad.fileUrl}`}
                    src={mediaUrl(ad.fileUrl)}
                    style={{ maxWidth: "100%", maxHeight: "100%" }}
                    controls
                    preload="auto"
                    playsInline
                    onError={(event) => {
                      const video = event.currentTarget;
                      video.dataset.playbackError = "true";
                    }}
                  />
                ) : (
                  <img src={mediaUrl(ad.fileUrl)} alt={ad.name} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
                )}
              </div>

              <div style={{ fontSize: "11px", color: "#64748b", marginTop: "8px", lineHeight: 1.45 }}>
                <div>⏱ Duration: <b>{ad.duration || 10}s</b> • {ad.isSocial ? ad.platform : ad.permanent ? "☁️ Cloud" : "Local"}</div>
                {Number(ad.afterEveryNAds) > 0 && (
                  <div style={{ color: "#7c3aed", fontWeight: "bold" }}>
                    🔁 Every {ad.afterEveryNAds} Ads {ad.randomInjection ? "(Random Mode)" : "(Fixed Interval)"}
                  </div>
                )}
                {(ad.startDate || ad.endDate) && (
                  <div style={{ color: "#0f172a" }}>
                    📅 {ad.startDate || "Now"} ({ad.startTime || "00:00"}) → {ad.endDate || "No End"} ({ad.endTime || "23:59"})
                  </div>
                )}
              </div>

              <div style={{ display: "flex", gap: "5px", marginTop: "10px", flexWrap: "wrap" }}>
                {!ad.isSocial && ad.fileType?.startsWith("video/") && ad.fileUrl && (
                  <button
                    onClick={() => window.open(mediaUrl(ad.fileUrl), "_blank", "noopener,noreferrer")}
                    style={{ padding: "6px 8px", background: "#0f766e", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}
                    title="Open video directly to verify playback"
                  >
                    ▶ Watch & Play
                  </button>
                )}
                <button onClick={() => openEditModal(ad)} style={{ flex: 1, padding: "6px 8px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                  ✏️ Edit
                </button>
                <button onClick={() => broadcastAdToAllTVs(ad)} title="Play on ALL TVs" style={{ padding: "6px 8px", background: "#10b981", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                  📡 All TVs
                </button>
                <button onClick={() => goInstantLiveWithAd(ad)} title="Instant Live Now" style={{ padding: "6px 8px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                  🔴 Live
                </button>
                <button onClick={() => deleteAdvertisement(ad)} style={{ padding: "6px 9px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                  🗑
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {open && (
        <Modal title={editAd ? "Edit Ad / Validity / Rotation" : "Upload / Add Advertisement"} close={() => !busy && setOpen(false)}>
          <Field label="Ad Title" value={form.name} set={v => setForm({ ...form, name: v })} />
          <Field label="Advertiser / Client Name (Optional)" value={form.clientName} set={v => setForm({ ...form, clientName: v })} />
          <Field label="Display Duration (seconds)" type="number" value={form.duration} set={v => setForm({ ...form, duration: v })} />

          {/* Validity Date & Exact Time Window (Auto-Stop after End Date & Time) */}
          <div style={{ marginBottom: "12px", background: "#fff7ed", padding: "10px", borderRadius: "8px", border: "1px solid #fed7aa" }}>
            <div style={{ fontSize: "12px", fontWeight: "bold", color: "#9a3412", marginBottom: "6px" }}>
              📅 Ad Validity Date & Time (ఆ తేది, టైమ్ దాటితే ఆటోమెటిక్‌గా ఆగిపోతుంది):
            </div>
            <div style={{ display: "flex", gap: "8px", marginBottom: "8px" }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: "11px", fontWeight: "600" }}>Start Date</label>
                <input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: "11px", fontWeight: "600" }}>Start Time (IST)</label>
                <input type="time" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: "11px", fontWeight: "600" }}>End Date (Stop Date)</label>
                <input type="date" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: "block", fontSize: "11px", fontWeight: "600" }}>End Time (Stop Time)</label>
                <input type="time" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
              </div>
            </div>
          </div>

          {/* Spot / Interval / Random Injection Controls */}
          <div style={{ marginBottom: "12px", background: "#f5f3ff", padding: "10px", borderRadius: "8px", border: "1px solid #ddd6fe" }}>
            <div style={{ fontSize: "12px", fontWeight: "bold", color: "#5b21b6", marginBottom: "6px" }}>
              🔁 Every N Ads Rotation & Random Play:
            </div>
            <Field
              label="Play after every N ads (0 = Normal Playlist Order, 3 = After every 3 ads)"
              type="number"
              value={form.afterEveryNAds}
              set={v => setForm({ ...form, afterEveryNAds: v })}
            />
            <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", fontWeight: "600", color: "#4c1d95", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={form.randomInjection}
                onChange={e => setForm({ ...form, randomInjection: e.target.checked })}
              />
              <span>🎲 Randomize Injection (ర్యాండంగా ప్లే అవ్వాలి)</span>
            </label>
          </div>

          <div style={{ marginBottom: "15px", background: "#f8fafc", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
            <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px" }}>
              Option A: Upload Video / Image File
            </label>
            <input type="file" accept="video/*,image/*" onChange={e => setForm({ ...form, file: e.target.files?.[0] || null, videoUrl: "" })} />

            <div style={{ textAlign: "center", margin: "8px 0", fontSize: "12px", color: "#64748b", fontWeight: "bold" }}>— లేదా (OR) —</div>

            <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px" }}>
              Option B: Paste Any Social Media Link / Video URL (Auto-Play)
            </label>
            <input
              type="text"
              value={form.videoUrl || ""}
              onChange={e => setForm({ ...form, videoUrl: e.target.value, file: null })}
              placeholder="YouTube, Instagram, Facebook, ShareChat, Moj, Google Drive, .mp4, .m3u8..."
              style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
            />
          </div>

          <button className="btn" disabled={busy} onClick={saveAdvertisement} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}>
            {busy ? "Saving..." : editAd ? "Save Changes" : "Upload & Save"}
          </button>
        </Modal>
      )}
    </div>
  );
}
