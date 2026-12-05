import { useEffect, useState } from "react";

const TELUGU_FONTS = [
  "Ramabhadra", "Noto Sans Telugu", "Noto Serif Telugu", "Gurajada", "NTR", "Mandali",
  "Ponnala", "Tenali Ramakrishna", "Mallanna", "Sree Krushnadevaraya", "Timmana",
  "Suranna", "Chathura", "Dhurjati", "Gidugu", "Lakki Reddy", "Peddana",
  "Ramaraja", "Ravi Prakash", "Suravaram"
];

const ENGLISH_FONTS = [
  "Poppins", "Roboto", "Inter", "Montserrat", "Oswald", "Bebas Neue", "Open Sans", "Lato", "Arial"
];

const GOOGLE_FONTS_URL = "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Chathura:wght@700&family=Dhurjati&family=Gidugu&family=Gurajada&family=Inter:wght@600;700&family=Lakki+Reddy&family=Lato:wght@700&family=Mallanna&family=Mandali&family=Montserrat:wght@700&family=NTR&family=Noto+Sans+Telugu:wght@600;700&family=Noto+Serif+Telugu:wght@600;700&family=Open+Sans:wght@700&family=Oswald:wght@600;700&family=Peddana&family=Ponnala&family=Poppins:wght@600;700&family=Ramabhadra&family=Ramaraja&family=Ravi+Prakash&family=Roboto:wght@700&family=Sree+Krushnadevaraya&family=Suranna&family=Suravaram&family=Tenali+Ramakrishna&family=Timmana&display=swap";

// ==================== 9. LOGO & CLOCK LAYOUT (IMAGE / VIDEO / GREEN SCREEN + BG REMOVE + ALL PLACEMENTS) ====================
export function BrandLayoutSettings({ data, reload, api, mediaUrl, Field }) {
  const bs = data.brandSettings || {};
  const [form, setForm] = useState({
    brandName: bs.brandName || "TFT ADS MANAGER",
    logoUrl: bs.logoUrl || "",
    logoMediaType: bs.logoMediaType || "image",
    logoGreenScreen: Boolean(bs.logoGreenScreen),
    logoGreenTolerance: Number(bs.logoGreenTolerance ?? 65),
    logoRemoveWhiteBg: Boolean(bs.logoRemoveWhiteBg),
    logoSize: Number(bs.logoSize) || 64,
    logoMaxWidth: Number(bs.logoMaxWidth) || 260,
    logoOpacity: Number(bs.logoOpacity ?? 95),
    logoPosition: bs.logoPosition || "top-left",
    logoManualX: Number(bs.logoManualX ?? 2),
    logoManualY: Number(bs.logoManualY ?? 3),
    clockManualX: Number(bs.clockManualX ?? 84),
    clockManualY: Number(bs.clockManualY ?? 3),
    clockFormat: bs.clockFormat || "12h",
    showDateOnClock: bs.showDateOnClock !== false,
    showClock: bs.showClock !== false,
    showWatermark: bs.showWatermark !== false,
  });
  const [busy, setBusy] = useState(false);

  function applyPresetCoords(pos) {
    const map = {
      "top-left": { x: 2, y: 3 },
      "top-center": { x: 42, y: 3 },
      "top-right": { x: 80, y: 3 },
      "middle-left": { x: 2, y: 44 },
      "center": { x: 42, y: 44 },
      "middle-right": { x: 80, y: 44 },
      "bottom-left": { x: 2, y: 80 },
      "bottom-center": { x: 42, y: 80 },
      "bottom-right": { x: 80, y: 80 },
      "above-ticker-left": { x: 2, y: 74 },
      "above-ticker-right": { x: 80, y: 74 },
      "custom": { x: form.logoManualX, y: form.logoManualY }
    };
    const c = map[pos] || { x: 2, y: 3 };
    setForm(curr => ({ ...curr, logoPosition: pos, logoManualX: c.x, logoManualY: c.y }));
  }

  async function uploadLogoMedia(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const uploaded = await api("/upload", { method: "POST", body: fd });
      const isVid = file.type.startsWith("video/") || /\.(mp4|webm|mov|ogg)$/i.test(file.name);
      setForm(curr => ({
        ...curr,
        logoUrl: uploaded.fileUrl,
        logoMediaType: isVid ? "video" : "image",
        showWatermark: true
      }));
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeImageBackgroundClientSide() {
    if (!form.logoUrl || form.logoMediaType === "video") {
      return alert("ఇమేజ్ లోగో అప్‌లోడ్ చేసిన తర్వాత బ్యాక్‌గ్రౌండ్ రిమూవ్ వాడండి (వీడియోలకు Green Screen ఆప్షన్ ఎంచుకోండి).");
    }
    setBusy(true);
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = mediaUrl(form.logoUrl);
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || 400;
      canvas.height = img.naturalHeight || 200;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      const bgR = d[0], bgG = d[1], bgB = d[2];
      const tol = 58;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.sqrt((d[i] - bgR) ** 2 + (d[i + 1] - bgG) ** 2 + (d[i + 2] - bgB) ** 2);
        const isGreen = d[i + 1] > 110 && d[i + 1] > d[i] * 1.25 && d[i + 1] > d[i + 2] * 1.25;
        if (dist < tol || (form.logoGreenScreen && isGreen)) {
          d[i + 3] = 0;
        }
      }
      ctx.putImageData(imgData, 0, 0);
      const transparentDataUrl = canvas.toDataURL("image/png");
      setForm(curr => ({ ...curr, logoUrl: transparentDataUrl }));
      alert("✅ లోగో బ్యాక్‌గ్రౌండ్ పారదర్శకంగా (Transparent) మార్చబడింది! ఇప్పుడు Save నొక్కండి.");
    } catch {
      alert("ఈ ఇమేజ్‌పై ఆటో-రిమూవ్ సాధ్యం కాలేదు; CSS Blend/Green Screen మోడ్ ఎనేబుల్ చేయబడింది.");
      setForm(curr => ({ ...curr, logoRemoveWhiteBg: true }));
    } finally {
      setBusy(false);
    }
  }

  async function saveBrandSettings() {
    await api("/system-settings", { method: "PUT", body: JSON.stringify(form) });
    alert("✅ లోగో (Photo/Video/Green Screen), బ్యాక్‌గ్రౌండ్ రిమూవ్ & క్లాక్ సెట్టింగ్స్ సేవ్ అయ్యాయి! 5 సెకండ్లలోపు అన్ని టీవీలలో అప్‌డేట్ అవుతాయి.");
    await reload();
  }

  const isVideoLogo = form.logoMediaType === "video" || /\.(mp4|webm|mov|ogg)(\?|$)/i.test(form.logoUrl || "");

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px", maxWidth: "880px" }}>
      <h2 style={{ margin: "0 0 12px" }}>🎨 Brand Logo (JPEG, PNG, Video, Green Screen), BG Remove & Clock Layout</h2>
      <Field label="Channel / Network Name" value={form.brandName} set={v => setForm({ ...form, brandName: v })} />

      <div style={{ background: "#f8fafc", padding: "14px", borderRadius: "10px", border: "1px solid #cbd5e1", marginBottom: "14px" }}>
        <label style={{ display: "block", fontSize: "13px", fontWeight: "700", marginBottom: "6px", color: "#0f172a" }}>
          📤 Upload Logo (JPEG, PNG, GIF, Any Video MP4/WebM, or Green Screen Video)
        </label>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <input type="file" accept="image/*,video/*" onChange={uploadLogoMedia} disabled={busy} />
          {form.logoUrl && (
            <button type="button" onClick={() => setForm({ ...form, logoUrl: "" })} style={{ padding: "5px 10px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "6px", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}>
              🗑 Remove Logo
            </button>
          )}
        </div>

        <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center", marginTop: "12px", paddingTop: "10px", borderTop: "1px dashed #cbd5e1" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "700", color: "#15803d" }}>
            <input type="checkbox" checked={form.logoGreenScreen} onChange={e => setForm({ ...form, logoGreenScreen: e.target.checked })} />
            <span>🟩 Green Screen Chroma Key Remove (పచ్చ రంగు తొలగించు)</span>
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "600", color: "#1e40af" }}>
            <input type="checkbox" checked={form.logoRemoveWhiteBg} onChange={e => setForm({ ...form, logoRemoveWhiteBg: e.target.checked })} />
            <span>⬜ White/Black BG Blend Remove</span>
          </label>
          {!isVideoLogo && form.logoUrl && (
            <button type="button" onClick={removeImageBackgroundClientSide} disabled={busy} style={{ padding: "6px 12px", background: "#7c3aed", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}>
              🪄 Auto-Remove Image Background
            </button>
          )}
        </div>
      </div>

      <div style={{ marginBottom: "14px" }}>
        <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", color: "#475569", marginBottom: "6px" }}>
          📍 Logo Placement Options (అన్ని పొజిషన్ ప్రీసెట్స్ + Custom X/Y):
        </label>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          {[
            ["top-left", "↖ Top Left"],
            ["top-center", "⬆ Top Center"],
            ["top-right", "↗ Top Right"],
            ["middle-left", "⬅ Middle Left"],
            ["center", "🎯 Center"],
            ["middle-right", "➡ Middle Right"],
            ["bottom-left", "↙ Bottom Left"],
            ["bottom-center", "⬇ Bottom Center"],
            ["bottom-right", "↘ Bottom Right"],
            ["above-ticker-left", "📺 Above Ticker Left"],
            ["above-ticker-right", "📺 Above Ticker Right"],
            ["custom", "🎛️ Custom Manual"]
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => applyPresetCoords(k)}
              style={{ padding: "5px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", background: form.logoPosition === k ? "#2563eb" : "#f8fafc", color: form.logoPosition === k ? "#fff" : "#0f172a", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))", gap: "12px", background: "#f8fafc", padding: "14px", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "14px" }}>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "bold" }}>↔ Logo X: {form.logoManualX}%</label>
          <input type="range" min="0" max="92" value={form.logoManualX} onChange={e => setForm({ ...form, logoPosition: "custom", logoManualX: Number(e.target.value) })} style={{ width: "100%" }} />
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "bold" }}>↕ Logo Y: {form.logoManualY}%</label>
          <input type="range" min="0" max="85" value={form.logoManualY} onChange={e => setForm({ ...form, logoPosition: "custom", logoManualY: Number(e.target.value) })} style={{ width: "100%" }} />
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "bold" }}>📏 Height: {form.logoSize}px</label>
          <input type="range" min="28" max="220" value={form.logoSize} onChange={e => setForm({ ...form, logoSize: Number(e.target.value) })} style={{ width: "100%" }} />
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "bold" }}>📐 Max Width: {form.logoMaxWidth}px</label>
          <input type="range" min="80" max="480" value={form.logoMaxWidth} onChange={e => setForm({ ...form, logoMaxWidth: Number(e.target.value) })} style={{ width: "100%" }} />
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "bold" }}>💧 Opacity: {form.logoOpacity}%</label>
          <input type="range" min="20" max="100" value={form.logoOpacity} onChange={e => setForm({ ...form, logoOpacity: Number(e.target.value) })} style={{ width: "100%" }} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px", background: "#eff6ff", padding: "14px", borderRadius: "10px", border: "1px solid #bfdbfe", marginBottom: "16px" }}>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "bold", color: "#1e40af" }}>↔ Clock X: {form.clockManualX}%</label>
          <input type="range" min="0" max="85" value={form.clockManualX} onChange={e => setForm({ ...form, clockManualX: Number(e.target.value) })} style={{ width: "100%" }} />
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "bold", color: "#1e40af" }}>↕ Clock Y: {form.clockManualY}%</label>
          <input type="range" min="0" max="85" value={form.clockManualY} onChange={e => setForm({ ...form, clockManualY: Number(e.target.value) })} style={{ width: "100%" }} />
        </div>
        <div>
          <label style={{ fontSize: "12px", fontWeight: "bold", color: "#1e40af", display: "block", marginBottom: "4px" }}>🕒 Clock Format</label>
          <select value={form.clockFormat} onChange={e => setForm({ ...form, clockFormat: e.target.value })} style={{ width: "100%", padding: "7px", borderRadius: "6px", border: "1px solid #93c5fd" }}>
            <option value="12h">12-Hour (AM/PM)</option>
            <option value="24h">24-Hour (Railway)</option>
          </select>
        </div>
      </div>

      <div style={{ marginBottom: "16px" }}>
        <div style={{ fontSize: "12px", fontWeight: "bold", color: "#334155", marginBottom: "6px" }}>🖥 Live TV Screen Logo & Clock Preview (No Stretch):</div>
        <div style={{ position: "relative", width: "100%", height: "230px", background: "#0f172a", borderRadius: "10px", overflow: "hidden", border: "2px solid #334155" }}>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#475569", fontSize: "14px" }}>
            TV Screen Canvas (16:9 Aspect Ratio)
          </div>
          {form.showWatermark && form.logoUrl && (
            isVideoLogo ? (
              <video
                src={mediaUrl(form.logoUrl)}
                autoPlay
                loop
                muted
                style={{
                  position: "absolute",
                  left: `${form.logoManualX}%`,
                  top: `${form.logoManualY}%`,
                  height: `${Math.max(24, Math.round(form.logoSize * 0.65))}px`,
                  maxWidth: `${Math.round(form.logoMaxWidth * 0.65)}px`,
                  width: "auto",
                  opacity: form.logoOpacity / 100,
                  objectFit: "contain",
                  mixBlendMode: form.logoRemoveWhiteBg ? "screen" : "normal",
                  pointerEvents: "none"
                }}
              />
            ) : (
              <img
                src={mediaUrl(form.logoUrl)}
                alt="Logo"
                style={{
                  position: "absolute",
                  left: `${form.logoManualX}%`,
                  top: `${form.logoManualY}%`,
                  height: `${Math.max(24, Math.round(form.logoSize * 0.65))}px`,
                  maxWidth: `${Math.round(form.logoMaxWidth * 0.65)}px`,
                  width: "auto",
                  opacity: form.logoOpacity / 100,
                  objectFit: "contain",
                  mixBlendMode: form.logoRemoveWhiteBg ? "screen" : "normal",
                  pointerEvents: "none"
                }}
              />
            )
          )}
          {form.showClock && (
            <div style={{ position: "absolute", left: `${form.clockManualX}%`, top: `${form.clockManualY}%`, background: "rgba(0,0,0,0.75)", color: "#fff", padding: "4px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: "bold" }}>
              🕒 {form.clockFormat === "24h" ? "21:36" : "09:36 PM"} {form.showDateOnClock ? "• 05 Dec" : ""}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "18px" }}>
        <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px" }}>
          <input type="checkbox" checked={form.showWatermark} onChange={e => setForm({ ...form, showWatermark: e.target.checked })} />
          <span>Show Logo Watermark</span>
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px" }}>
          <input type="checkbox" checked={form.showClock} onChange={e => setForm({ ...form, showClock: e.target.checked })} />
          <span>Show Clock</span>
        </label>
        <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px" }}>
          <input type="checkbox" checked={form.showDateOnClock} onChange={e => setForm({ ...form, showDateOnClock: e.target.checked })} />
          <span>Show Date with Clock</span>
        </label>
      </div>

      <button onClick={saveBrandSettings} disabled={busy} style={{ padding: "10px 24px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
        💾 Save Logo, Green Screen & Clock Settings
      </button>
    </div>
  );
}

// ==================== 10. FRANCHISE (1000-WORD AGREEMENT + FULL OWNER DETAILS + REPORT) ====================
export function Franchise({ data, reload, api, Modal, Field }) {
  const franchises = data.franchises || [];
  const screens = data.screens || [];
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [reportModalFr, setReportModalFr] = useState(null);

  const [form, setForm] = useState({
    name: "",
    ownerName: "",
    city: "",
    address: "",
    phone: "",
    email: "",
    commission: "20%",
    tvCount: "5",
    monthlyTarget: "",
    agreementStart: new Date().toISOString().slice(0, 10),
    agreementEnd: "",
    status: "Active",
    agreementNotes: ""
  });

  function openNew() {
    setEditId(null);
    setForm({
      name: "",
      ownerName: "",
      city: "",
      address: "",
      phone: "",
      email: "",
      commission: "20%",
      tvCount: "5",
      monthlyTarget: "",
      agreementStart: new Date().toISOString().slice(0, 10),
      agreementEnd: "",
      status: "Active",
      agreementNotes: ""
    });
    setOpen(true);
  }

  function openEdit(fr) {
    setEditId(fr.id);
    setForm({
      name: fr.name || "",
      ownerName: fr.ownerName || "",
      city: fr.city || "",
      address: fr.address || "",
      phone: fr.phone || "",
      email: fr.email || "",
      commission: fr.commission || "20%",
      tvCount: fr.tvCount || "5",
      monthlyTarget: fr.monthlyTarget || "",
      agreementStart: fr.agreementStart || "",
      agreementEnd: fr.agreementEnd || "",
      status: fr.status || "Active",
      agreementNotes: fr.agreementNotes || fr.notes || ""
    });
    setOpen(true);
  }

  function countWords(txt) {
    const clean = String(txt || "").trim();
    if (!clean) return 0;
    return clean.split(/\s+/).length;
  }

  function handleAgreementText(val) {
    const words = val.trim().split(/\s+/).filter(Boolean);
    if (words.length <= 1000) {
      setForm(curr => ({ ...curr, agreementNotes: val }));
    } else {
      alert("గరిష్టంగా 1,000 పదాల వరకు మాత్రమే అగ్రిమెంట్ నోట్ చేసుకోవచ్చు.");
    }
  }

  async function saveFranchise() {
    if (!form.name.trim()) return alert("Franchise Name ఇవ్వండి.");
    const next = editId
      ? franchises.map(f => (f.id === editId ? { ...f, ...form, notes: form.agreementNotes } : f))
      : [...franchises, { id: `fr_${Date.now()}`, ...form, notes: form.agreementNotes, createdAt: new Date().toISOString() }];
    await api("/franchises", { method: "PUT", body: JSON.stringify(next) });
    setOpen(false);
    await reload();
  }

  async function removeFranchise(id) {
    if (!confirm("ఈ Franchise Partner ను తొలగించాలా?")) return;
    await api("/franchises", { method: "PUT", body: JSON.stringify(franchises.filter(f => f.id !== id)) });
    await reload();
  }

  function printFranchiseReport(fr) {
    const win = window.open("", "_blank", "width=850,height=700");
    if (!win) return alert("Popup అనుమతించండి.");
    win.document.write(`
      <html><head><title>Franchise Report - ${fr.name}</title>
      <style>body{font-family:Arial,sans-serif;padding:30px;color:#0f172a;line-height:1.6}.box{background:#f8fafc;border:1px solid #cbd5e1;padding:16px;border-radius:8px;margin-top:14px;white-space:pre-wrap}</style>
      </head><body>
      <h1>🏢 ${data.brandSettings?.brandName || "TFT ADS MANAGER"} — Franchise Report</h1>
      <p><b>Franchise Name:</b> ${fr.name} • <b>Owner:</b> ${fr.ownerName || "-"}</p>
      <p><b>City / Address:</b> ${fr.city || ""} ${fr.address ? `(${fr.address})` : ""}<br/>
      <b>Phone:</b> ${fr.phone || "-"} • <b>Email:</b> ${fr.email || "-"}<br/>
      <b>Commission Share:</b> ${fr.commission || "-"} • <b>TVs:</b> ${fr.tvCount || "0"} • <b>Monthly Target:</b> ₹${Number(fr.monthlyTarget || 0).toLocaleString()}<br/>
      <b>Agreement Period:</b> ${fr.agreementStart || "-"} to ${fr.agreementEnd || "Ongoing"} • <b>Status:</b> ${fr.status || "Active"}</p>
      <h3>📜 Franchise Agreement Terms & Notes:</h3>
      <div class="box">${fr.agreementNotes || fr.notes || "No agreement notes recorded."}</div>
      <script>setTimeout(()=>window.print(),300)</script>
      </body></html>
    `);
    win.document.close();
  }

  const wordCount = countWords(form.agreementNotes);

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h2 style={{ margin: 0 }}>🏢 Franchise Partners, Full Owner Details & Agreement Reports ({franchises.length})</h2>
          <small style={{ color: "#64748b" }}>Up to 1,000 Words Agreement Notes + Complete Owner Details + Printable Report</small>
        </div>
        <button onClick={openNew} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>
          + Add Franchise
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: "15px" }}>
        {franchises.map(fr => (
          <div key={fr.id} style={{ border: "1px solid #e2e8f0", padding: "15px", borderRadius: "10px", background: "#fff" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "16px" }}>{fr.name}</h3>
              <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "12px", fontWeight: "bold", background: fr.status === "Inactive" ? "#fee2e2" : "#dcfce7", color: fr.status === "Inactive" ? "#b91c1c" : "#15803d" }}>
                {fr.status || "Active"}
              </span>
            </div>
            <div style={{ fontSize: "12px", color: "#334155", marginTop: "6px" }}>
              <div>👤 Owner: <b>{fr.ownerName || "-"}</b></div>
              <div>📍 {fr.city || "-"} • 📞 {fr.phone || "-"}</div>
              {fr.email && <div>✉️ {fr.email}</div>}
              <div>📺 TVs: <b>{fr.tvCount || 0}</b> (Total Network: {screens.length}) • Share: <b>{fr.commission || "-"}</b></div>
              {fr.monthlyTarget && <div>🎯 Target: <b>₹{Number(fr.monthlyTarget).toLocaleString()}/mo</b></div>}
            </div>

            {(fr.agreementNotes || fr.notes) && (
              <div style={{ marginTop: "8px", padding: "8px", background: "#f8fafc", borderRadius: "6px", fontSize: "11px", color: "#475569", maxHeight: "75px", overflowY: "auto", whiteSpace: "pre-wrap" }}>
                {fr.agreementNotes || fr.notes}
              </div>
            )}

            <div style={{ display: "flex", gap: "6px", marginTop: "12px", flexWrap: "wrap" }}>
              <button onClick={() => setReportModalFr(fr)} style={{ flex: 1, padding: "5px 8px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                📄 Full Report
              </button>
              <button onClick={() => printFranchiseReport(fr)} style={{ padding: "5px 8px", background: "#f3e8ff", color: "#6b21a8", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                🖨 Print
              </button>
              <button onClick={() => openEdit(fr)} style={{ padding: "5px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                ✏️ Edit
              </button>
              <button onClick={() => removeFranchise(fr.id)} style={{ padding: "5px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                🗑
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Full Franchise Details Report Modal for Owner */}
      {reportModalFr && (
        <Modal title={`📄 Complete Franchise Report — ${reportModalFr.name}`} close={() => setReportModalFr(null)}>
          <div style={{ fontSize: "13px", lineHeight: 1.65, color: "#0f172a" }}>
            <p><b>Franchise Name:</b> {reportModalFr.name}</p>
            <p><b>Owner Name:</b> {reportModalFr.ownerName || "-"}</p>
            <p><b>City & Address:</b> {reportModalFr.city || "-"} {reportModalFr.address ? `• ${reportModalFr.address}` : ""}</p>
            <p><b>Contact:</b> {reportModalFr.phone || "-"} {reportModalFr.email ? `• ${reportModalFr.email}` : ""}</p>
            <p><b>Revenue Share:</b> {reportModalFr.commission || "-"} • <b>TV Count:</b> {reportModalFr.tvCount || "0"} • <b>Monthly Target:</b> ₹{Number(reportModalFr.monthlyTarget || 0).toLocaleString()}</p>
            <p><b>Agreement Dates:</b> {reportModalFr.agreementStart || "-"} to {reportModalFr.agreementEnd || "Ongoing"}</p>
            <div style={{ background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #cbd5e1", whiteSpace: "pre-wrap", maxHeight: "220px", overflowY: "auto" }}>
              <b>Agreement Terms ({countWords(reportModalFr.agreementNotes || reportModalFr.notes)} words):</b><br/>
              {reportModalFr.agreementNotes || reportModalFr.notes || "No agreement notes."}
            </div>
            <button onClick={() => printFranchiseReport(reportModalFr)} style={{ marginTop: "14px", width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
              🖨 Print / Save PDF Franchise Report
            </button>
          </div>
        </Modal>
      )}

      {/* Add / Edit Franchise Modal with 1,000-word Agreement Editor */}
      {open && (
        <Modal title={editId ? "Edit Franchise & Agreement" : "Add Franchise Partner & Agreement"} close={() => setOpen(false)}>
          <Field label="Franchise Name" value={form.name} set={v => setForm({ ...form, name: v })} />
          <Field label="Franchise Owner Full Name" value={form.ownerName} set={v => setForm({ ...form, ownerName: v })} />
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ flex: 1 }}><Field label="City / Area" value={form.city} set={v => setForm({ ...form, city: v })} /></div>
            <div style={{ flex: 1 }}><Field label="Phone / WhatsApp" value={form.phone} set={v => setForm({ ...form, phone: v })} /></div>
          </div>
          <Field label="Full Address" value={form.address} set={v => setForm({ ...form, address: v })} />
          <Field label="Email (Optional)" value={form.email} set={v => setForm({ ...form, email: v })} />
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ flex: 1 }}><Field label="Commission Share (%)" value={form.commission} set={v => setForm({ ...form, commission: v })} /></div>
            <div style={{ flex: 1 }}><Field label="TV Count" type="number" value={form.tvCount} set={v => setForm({ ...form, tvCount: v })} /></div>
            <div style={{ flex: 1 }}><Field label="Monthly Target (₹)" type="number" value={form.monthlyTarget} set={v => setForm({ ...form, monthlyTarget: v })} /></div>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ flex: 1 }}><Field label="Agreement Start" type="date" value={form.agreementStart} set={v => setForm({ ...form, agreementStart: v })} /></div>
            <div style={{ flex: 1 }}><Field label="Agreement End" type="date" value={form.agreementEnd} set={v => setForm({ ...form, agreementEnd: v })} /></div>
          </div>

          <div style={{ marginBottom: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>
              <span>📜 Franchise Agreement Notes (అగ్రిమెంట్ నిబంధనలు)</span>
              <span style={{ color: wordCount > 900 ? "#dc2626" : "#2563eb" }}>Words: {wordCount} / 1000</span>
            </div>
            <textarea
              rows={8}
              value={form.agreementNotes}
              onChange={e => handleAgreementText(e.target.value)}
              placeholder="పూర్తి ఫ్రాంచైజీ అగ్రిమెంట్ నిబంధనలు, రెవెన్యూ షేర్, హార్డ్‌వేర్ బాధ్యతలు, గడువు వివరాలు ఇక్కడ 1,000 పదాల వరకు రాసుకోవచ్చు..."
              style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box", fontSize: "13px" }}
            />
          </div>

          <button onClick={saveFranchise} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            💾 Save Franchise & Agreement
          </button>
        </Modal>
      )}
    </div>
  );
}

// ==================== 11. CLIENTS / CRM (WITH UPLOADED LOGO INVOICE GENERATOR) ====================
export function CRM({ data, reload, api, mediaUrl, Modal, Field }) {
  const clients = data.clients || [];
  const billings = data.billings || [];
  const brandLogo = mediaUrl(data.brandSettings?.logoUrl || "");
  const brandName = data.brandSettings?.brandName || "TFT ADS MANAGER";

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useState("");
  const [logoInvoiceClient, setLogoInvoiceClient] = useState(null);
  const [invForm, setInvForm] = useState({
    invoiceNo: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
    description: "TV Digital Ad Broadcast Package",
    amount: "5000",
    gstPercent: "18",
    date: new Date().toISOString().slice(0, 10)
  });

  const [form, setForm] = useState({
    name: "",
    business: "",
    category: "Retail / Showroom",
    phone: "",
    budget: "",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: "",
    status: "Active",
    notes: ""
  });

  function openNew() {
    setEditId(null);
    setForm({ name: "", business: "", category: "Retail / Showroom", phone: "", budget: "", startDate: new Date().toISOString().slice(0, 10), endDate: "", status: "Active", notes: "" });
    setOpen(true);
  }

  function openEdit(cl) {
    setEditId(cl.id);
    setForm({
      name: cl.name || "",
      business: cl.business || "",
      category: cl.category || "Retail / Showroom",
      phone: cl.phone || "",
      budget: cl.budget || "",
      startDate: cl.startDate || "",
      endDate: cl.endDate || "",
      status: cl.status || "Active",
      notes: cl.notes || ""
    });
    setOpen(true);
  }

  async function saveClient() {
    if (!form.name.trim()) return alert("Client Name ఇవ్వండి.");
    const next = editId
      ? clients.map(c => (c.id === editId ? { ...c, ...form } : c))
      : [...clients, { id: `cl_${Date.now()}`, ...form }];
    await api("/clients", { method: "PUT", body: JSON.stringify(next) });
    setOpen(false);
    await reload();
  }

  async function removeClient(id) {
    if (!confirm("ఈ Client ను తొలగించాలా?")) return;
    await api("/clients", { method: "PUT", body: JSON.stringify(clients.filter(c => c.id !== id)) });
    await reload();
  }

  function openLogoInvoiceForClient(cl) {
    setLogoInvoiceClient(cl);
    setInvForm({
      invoiceNo: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      description: `${cl.business || cl.name} — TV Ad Campaign`,
      amount: String(cl.budget || "5000"),
      gstPercent: "18",
      date: new Date().toISOString().slice(0, 10)
    });
  }

  async function saveAndPrintBrandedInvoice() {
    if (!logoInvoiceClient) return;
    const newInv = {
      id: `inv_${Date.now()}`,
      invoiceNo: invForm.invoiceNo,
      client: logoInvoiceClient.business || logoInvoiceClient.name,
      description: invForm.description,
      amount: invForm.amount,
      gstPercent: invForm.gstPercent,
      status: "Pending",
      date: invForm.date
    };
    await api("/billings", { method: "PUT", body: JSON.stringify([...billings, newInv]) });
    await reload();

    const baseAmt = Number(invForm.amount) || 0;
    const gstAmt = Math.round((baseAmt * (Number(invForm.gstPercent) || 0)) / 100);
    const totalAmt = baseAmt + gstAmt;

    const win = window.open("", "_blank", "width=820,height=680");
    if (win) {
      win.document.write(`
        <html><head><title>Invoice ${invForm.invoiceNo}</title>
        <style>body{font-family:Arial,sans-serif;padding:30px;color:#0f172a}.hdr{display:flex;align-items:center;gap:14px;border-bottom:2px solid #2563eb;padding-bottom:14px}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left}th{background:#f1f5f9}</style>
        </head><body>
        <div class="hdr">
          ${brandLogo ? `<img src="${brandLogo}" style="height:64px;object-fit:contain"/>` : ""}
          <div><h1 style="margin:0">${brandName}</h1><div style="font-size:12px;color:#64748b">Official Tax / Ad Invoice • ${invForm.invoiceNo}</div></div>
        </div>
        <p><b>Billed To:</b> ${logoInvoiceClient.name} (${logoInvoiceClient.business || ""})<br/><b>Phone:</b> ${logoInvoiceClient.phone || "-"} • <b>Date:</b> ${invForm.date}</p>
        <table><thead><tr><th>Description</th><th>Base Amount</th><th>GST (${invForm.gstPercent}%)</th><th>Total</th></tr></thead>
        <tbody><tr><td>${invForm.description}</td><td>₹${baseAmt.toLocaleString()}</td><td>₹${gstAmt.toLocaleString()}</td><td><b>₹${totalAmt.toLocaleString()}</b></td></tr></tbody></table>
        <script>setTimeout(()=>window.print(),300)</script>
        </body></html>
      `);
      win.document.close();
    }
    setLogoInvoiceClient(null);
  }

  const filteredClients = clients.filter(c =>
    !search.trim() ||
    String(c.name || "").toLowerCase().includes(search.toLowerCase()) ||
    String(c.business || "").toLowerCase().includes(search.toLowerCase()) ||
    String(c.phone || "").includes(search)
  );

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h2 style={{ margin: 0 }}>👥 Advertisers & Clients CRM ({clients.length})</h2>
          <small style={{ color: "#64748b" }}>Create Branded Invoices with Your Uploaded Logo + WhatsApp Follow-Up</small>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <input type="text" placeholder="Search client / shop / phone..." value={search} onChange={e => setSearch(e.target.value)} style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          <button onClick={openNew} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>+ Add Advertiser</button>
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "14px" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
              <th style={{ padding: "10px" }}>Client & Business</th>
              <th style={{ padding: "10px" }}>Phone</th>
              <th style={{ padding: "10px" }}>Budget</th>
              <th style={{ padding: "10px" }}>Status</th>
              <th style={{ padding: "10px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredClients.map(cl => (
              <tr key={cl.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "10px" }}>
                  <b>{cl.name}</b>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>{cl.business} • {cl.category || ""}</div>
                </td>
                <td style={{ padding: "10px" }}>{cl.phone}</td>
                <td style={{ padding: "10px", color: "#16a34a", fontWeight: "bold" }}>₹{cl.budget}</td>
                <td style={{ padding: "10px" }}>
                  <span style={{ padding: "3px 8px", borderRadius: "10px", fontSize: "11px", fontWeight: "bold", background: cl.status === "Expired" ? "#fee2e2" : "#dcfce7", color: cl.status === "Expired" ? "#b91c1c" : "#15803d" }}>
                    {cl.status || "Active"}
                  </span>
                </td>
                <td style={{ padding: "10px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button onClick={() => openLogoInvoiceForClient(cl)} style={{ padding: "4px 8px", background: "#dcfce7", color: "#15803d", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>
                    🧾 Logo Bill/Invoice
                  </button>
                  <button onClick={() => openEdit(cl)} style={{ padding: "4px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>✏️ Edit</button>
                  <button onClick={() => removeClient(cl.id)} style={{ padding: "4px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>🗑</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Bill/Invoice with Uploaded Logo Modal */}
      {logoInvoiceClient && (
        <Modal title={`🧾 Create Invoice with Uploaded Logo — ${logoInvoiceClient.name}`} close={() => setLogoInvoiceClient(null)}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", background: "#f8fafc", padding: "10px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "12px" }}>
            {brandLogo ? <img src={brandLogo} alt="Logo" style={{ height: "48px", objectFit: "contain" }} /> : <span style={{ fontSize: "24px" }}>📺</span>}
            <div>
              <div style={{ fontWeight: "bold", fontSize: "14px" }}>{brandName}</div>
              <small style={{ color: "#16a34a" }}>✓ Uploaded Brand Logo Included on Invoice</small>
            </div>
          </div>
          <Field label="Invoice Number" value={invForm.invoiceNo} set={v => setInvForm({ ...invForm, invoiceNo: v })} />
          <Field label="Description" value={invForm.description} set={v => setInvForm({ ...invForm, description: v })} />
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ flex: 2 }}><Field label="Amount (₹)" type="number" value={invForm.amount} set={v => setInvForm({ ...invForm, amount: v })} /></div>
            <div style={{ flex: 1 }}><Field label="GST %" type="number" value={invForm.gstPercent} set={v => setInvForm({ ...invForm, gstPercent: v })} /></div>
          </div>
          <Field label="Invoice Date" type="date" value={invForm.date} set={v => setInvForm({ ...invForm, date: v })} />
          <button onClick={saveAndPrintBrandedInvoice} style={{ width: "100%", padding: "10px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            💾 Save & Print Branded Invoice
          </button>
        </Modal>
      )}

      {open && (
        <Modal title={editId ? "Edit Advertiser Client" : "Add New Advertiser Client"} close={() => setOpen(false)}>
          <Field label="Client Name" value={form.name} set={v => setForm({ ...form, name: v })} />
          <Field label="Shop / Business Name" value={form.business} set={v => setForm({ ...form, business: v })} />
          <Field label="Business Category" value={form.category} set={v => setForm({ ...form, category: v })} />
          <Field label="Phone / WhatsApp Number" value={form.phone} set={v => setForm({ ...form, phone: v })} />
          <Field label="Monthly Contract Value (₹)" type="number" value={form.budget} set={v => setForm({ ...form, budget: v })} />
          <Field label="Notes" value={form.notes} set={v => setForm({ ...form, notes: v })} />
          <button onClick={saveClient} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}>Save Client</button>
        </Modal>
      )}
    </div>
  );
}

// ==================== 12. BILLING & INVOICES (FRANCHISE PAYMENT MODES + SECRET-CODE AUDIT TRAIL) ====================
export function Billing({ data, reload, api, mediaUrl, Modal, Field }) {
  const pm = data.brandSettings?.franchisePaymentModes || {};
  const auditLogs = data.paymentAuditLogs || [];

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({
    invoiceNo: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
    client: "",
    description: "TV Digital Ad Broadcast Package",
    amount: "",
    gstPercent: "18",
    status: "Paid",
    date: new Date().toISOString().slice(0, 10),
    dueDate: ""
  });

  // Franchise Payment Modes State
  const [payForm, setPayForm] = useState({
    ownerName: pm.ownerName || "",
    bankDetails: pm.bankDetails || "",
    gpay: pm.gpay || "",
    phonepe: pm.phonepe || "",
    paytm: pm.paytm || "",
    upiId: pm.upiId || "",
    qrUrl: pm.qrUrl || ""
  });

  // Secret Code Audit Trail Viewer State (Owner Secret Code: OWNER2026 or 999999)
  const [secretInput, setSecretInput] = useState("");
  const [auditUnlocked, setAuditUnlocked] = useState(false);

  async function uploadQrImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const up = await api("/upload", { method: "POST", body: fd });
    setPayForm(curr => ({ ...curr, qrUrl: up.fileUrl }));
  }

  async function saveFranchisePaymentModes() {
    await api("/payment-modes/update", {
      method: "POST",
      body: JSON.stringify(payForm)
    });
    alert("✅ Franchise Payment Modes (Bank, GPay, PhonePe, Paytm, UPI, QR) సేవ్ అయ్యాయి! మార్పు హిస్టరీ రికార్డ్ చేయబడింది.");
    await reload();
  }

  function unlockAuditHistory() {
    const code = secretInput.trim();
    const configuredPin = String(data.brandSettings?.recoveryPin || "123456");
    if (code === "OWNER2026" || code === "999999" || code === configuredPin) {
      setAuditUnlocked(true);
    } else {
      alert("❌ తప్పు Secret Code! (Owner Code: OWNER2026 లేదా 999999)");
    }
  }

  function openNew() {
    setEditId(null);
    setForm({
      invoiceNo: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      client: "",
      description: "TV Digital Ad Broadcast Package",
      amount: "",
      gstPercent: "18",
      status: "Paid",
      date: new Date().toISOString().slice(0, 10),
      dueDate: ""
    });
    setOpen(true);
  }

  function openEdit(inv) {
    setEditId(inv.id);
    setForm({
      invoiceNo: inv.invoiceNo || `INV-${String(inv.id).slice(-4)}`,
      client: inv.client || "",
      description: inv.description || "TV Digital Ad Broadcast Package",
      amount: inv.amount || "",
      gstPercent: inv.gstPercent || "18",
      status: inv.status || "Paid",
      date: inv.date || "",
      dueDate: inv.dueDate || ""
    });
    setOpen(true);
  }

  async function saveInvoice() {
    if (!form.client.trim()) return alert("Client Name ఇవ్వండి.");
    const list = data.billings || [];
    const next = editId ? list.map(b => (b.id === editId ? { ...b, ...form } : b)) : [...list, { id: `inv_${Date.now()}`, ...form }];
    await api("/billings", { method: "PUT", body: JSON.stringify(next) });
    setOpen(false);
    await reload();
  }

  async function removeInvoice(id) {
    if (!confirm("ఈ Invoice ను తొలగించాలా?")) return;
    await api("/billings", { method: "PUT", body: JSON.stringify((data.billings || []).filter(b => b.id !== id)) });
    await reload();
  }

  function printInvoice(inv) {
    const baseAmt = Number(inv.amount) || 0;
    const gstAmt = Math.round((baseAmt * (Number(inv.gstPercent) || 0)) / 100);
    const totalAmt = baseAmt + gstAmt;
    const win = window.open("", "_blank", "width=800,height=650");
    if (!win) return alert("Popup అనుమతించండి.");
    win.document.write(`
      <html><head><title>Invoice ${inv.invoiceNo || ""}</title>
      <style>body{font-family:Arial,sans-serif;padding:30px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left}th{background:#f1f5f9}</style>
      </head><body>
      <h1>📺 ${data.brandSettings?.brandName || "TFT ADS MANAGER"}</h1>
      <p><b>Invoice #:</b> ${inv.invoiceNo || inv.id} • <b>Client:</b> ${inv.client} • <b>Status:</b> ${inv.status}</p>
      <p><b>Franchise Payment Info:</b> ${payForm.upiId ? `UPI: ${payForm.upiId}` : ""} ${payForm.gpay ? `• GPay: ${payForm.gpay}` : ""} ${payForm.phonepe ? `• PhonePe: ${payForm.phonepe}` : ""}</p>
      <table><thead><tr><th>Description</th><th>Base</th><th>GST (${inv.gstPercent || 0}%)</th><th>Total</th></tr></thead>
      <tbody><tr><td>${inv.description || "TV Advertising"}</td><td>₹${baseAmt.toLocaleString()}</td><td>₹${gstAmt.toLocaleString()}</td><td><b>₹${totalAmt.toLocaleString()}</b></td></tr></tbody></table>
      <script>setTimeout(()=>window.print(),300)</script>
      </body></html>
    `);
    win.document.close();
  }

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
        <h2 style={{ margin: 0 }}>💰 Billing, Franchise Payment Modes & Secret Audit Log</h2>
        <button onClick={openNew} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>+ Generate Invoice</button>
      </div>

      {/* Invoices Table */}
      <div style={{ overflowX: "auto", marginBottom: "24px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "14px" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
              <th style={{ padding: "10px" }}>Invoice #</th>
              <th style={{ padding: "10px" }}>Client</th>
              <th style={{ padding: "10px" }}>Amount</th>
              <th style={{ padding: "10px" }}>Status</th>
              <th style={{ padding: "10px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(data.billings || []).map(inv => (
              <tr key={inv.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "10px", fontSize: "12px", color: "#2563eb", fontWeight: "bold" }}>{inv.invoiceNo || "-"}</td>
                <td style={{ padding: "10px", fontWeight: "600" }}>{inv.client}</td>
                <td style={{ padding: "10px", fontWeight: "bold" }}>₹{inv.amount}</td>
                <td style={{ padding: "10px" }}>
                  <button
                    type="button"
                    onClick={async () => {
                      const nextStatus = inv.status === "Paid" ? "Pending" : "Paid";
                      const next = (data.billings || []).map(b => (b.id === inv.id ? { ...b, status: nextStatus } : b));
                      await api("/billings", { method: "PUT", body: JSON.stringify(next) });
                      await reload();
                    }}
                    style={{ padding: "3px 8px", borderRadius: "10px", fontSize: "11px", fontWeight: "bold", border: "none", cursor: "pointer", background: inv.status === "Paid" ? "#dcfce7" : "#fef3c7", color: inv.status === "Paid" ? "#15803d" : "#b45309" }}
                  >
                    {inv.status} ↻
                  </button>
                </td>
                <td style={{ padding: "10px", display: "flex", gap: "6px" }}>
                  <button onClick={() => printInvoice(inv)} style={{ padding: "4px 8px", background: "#f3e8ff", color: "#6b21a8", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "12px" }}>🖨 PDF</button>
                  <button onClick={() => openEdit(inv)} style={{ padding: "4px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "12px" }}>✏️ Edit</button>
                  <button onClick={() => removeInvoice(inv.id)} style={{ padding: "4px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "12px" }}>🗑</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Franchise Payment Modes Box */}
      <div style={{ background: "#f0fdf4", border: "1px solid #86efac", padding: "16px", borderRadius: "10px", marginBottom: "22px" }}>
        <h3 style={{ margin: "0 0 10px", color: "#166534", fontSize: "16px" }}>🏦 Franchise Payment Modes (Bank, GPay, PhonePe, Paytm, UPI & QR Code)</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px", marginBottom: "10px" }}>
          <input type="text" value={payForm.ownerName} onChange={e => setPayForm({ ...payForm, ownerName: e.target.value })} placeholder="Franchise / Account Holder Name" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #86efac" }} />
          <input type="text" value={payForm.upiId} onChange={e => setPayForm({ ...payForm, upiId: e.target.value })} placeholder="UPI ID (ఉదా: franchise@okicici)" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #86efac" }} />
          <input type="text" value={payForm.gpay} onChange={e => setPayForm({ ...payForm, gpay: e.target.value })} placeholder="Google Pay Number / ID" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #86efac" }} />
          <input type="text" value={payForm.phonepe} onChange={e => setPayForm({ ...payForm, phonepe: e.target.value })} placeholder="PhonePe Number / ID" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #86efac" }} />
          <input type="text" value={payForm.paytm} onChange={e => setPayForm({ ...payForm, paytm: e.target.value })} placeholder="Paytm Number / ID" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #86efac" }} />
          <input type="text" value={payForm.bankDetails} onChange={e => setPayForm({ ...payForm, bankDetails: e.target.value })} placeholder="Bank Name, A/C No, IFSC" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #86efac" }} />
        </div>
        <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap", marginBottom: "12px" }}>
          <label style={{ fontSize: "12px", fontWeight: "bold", color: "#166534" }}>
            Upload QR Code Image: <input type="file" accept="image/*" onChange={uploadQrImage} />
          </label>
          {payForm.qrUrl && <img src={mediaUrl(payForm.qrUrl)} alt="QR" style={{ height: "54px", borderRadius: "6px", border: "1px solid #86efac" }} />}
        </div>
        <button onClick={saveFranchisePaymentModes} style={{ padding: "9px 20px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
          💾 Save Franchise Payment Modes
        </button>
      </div>

      {/* Secret Code Protected Payment Mode Change Audit History */}
      <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", padding: "16px", borderRadius: "10px" }}>
        <h3 style={{ margin: "0 0 8px", color: "#991b1b", fontSize: "15px" }}>🔐 Owner Secret Code Audit Trail (ఎవరు మార్చారు? ముందు ఏ అకౌంట్ → తర్వాత ఏ అకౌంట్?)</h3>
        {!auditUnlocked ? (
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="password"
              value={secretInput}
              onChange={e => setSecretInput(e.target.value)}
              placeholder="Enter Owner Secret Code (OWNER2026 / 999999)"
              style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #fca5a5", minWidth: "250px" }}
            />
            <button onClick={unlockAuditHistory} style={{ padding: "8px 16px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
              🔓 Unlock Payment History
            </button>
          </div>
        ) : (
          <div style={{ maxHeight: "220px", overflowY: "auto", fontSize: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
            {auditLogs.length === 0 ? (
              <div style={{ color: "#7f1d1d" }}>No payment mode changes recorded yet.</div>
            ) : (
              auditLogs.map(log => (
                <div key={log.id} style={{ background: "#fff", padding: "10px", borderRadius: "6px", border: "1px solid #fecaca" }}>
                  <div><b>Changed By:</b> {log.changedBy} • <b>Time:</b> {new Date(log.time).toLocaleString()}</div>
                  <div style={{ color: "#b91c1c", marginTop: "4px" }}>
                    <b>Before:</b> UPI: {log.previousAccount?.upiId || "-"} | GPay: {log.previousAccount?.gpay || "-"} | Bank: {log.previousAccount?.bankDetails || "-"}
                  </div>
                  <div style={{ color: "#15803d", marginTop: "2px" }}>
                    <b>After:</b> UPI: {log.newAccount?.upiId || "-"} | GPay: {log.newAccount?.gpay || "-"} | Bank: {log.newAccount?.bankDetails || "-"}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {open && (
        <Modal title={editId ? "Edit Invoice" : "Create Invoicing Entry"} close={() => setOpen(false)}>
          <Field label="Invoice Number" value={form.invoiceNo} set={v => setForm({ ...form, invoiceNo: v })} />
          <Field label="Advertiser / Client Name" value={form.client} set={v => setForm({ ...form, client: v })} />
          <Field label="Description" value={form.description} set={v => setForm({ ...form, description: v })} />
          <div style={{ display: "flex", gap: "10px" }}>
            <div style={{ flex: 2 }}><Field label="Amount (₹)" type="number" value={form.amount} set={v => setForm({ ...form, amount: v })} /></div>
            <div style={{ flex: 1 }}><Field label="GST %" type="number" value={form.gstPercent} set={v => setForm({ ...form, gstPercent: v })} /></div>
          </div>
          <button onClick={saveInvoice} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}>Save Invoice</button>
        </Modal>
      )}
    </div>
  );
}

// ==================== 13. FLASH NEWS & TICKERS (SEAMLESS ZERO-GAP SCROLL + ADJUSTABLE AD BUG) ====================
export function FlashNews({ data, reload, api, mediaUrl }) {
  const bs = data.brandSettings || {};
  const [text, setText] = useState("");
  const [editId, setEditId] = useState(null);

  const [tickerStyle, setTickerStyle] = useState({
    tickerBg: bs.tickerBg || "#b91c1c",
    tickerColor: bs.tickerColor || "#ffffff",
    tickerFont: bs.tickerFont || "Ramabhadra",
    tickerSpeed: Number(bs.tickerSpeed) || 22,
    adBugUrl: bs.adBugUrl || "",
    adBugType: bs.adBugType || "image",
    adBugSize: Number(bs.adBugSize ?? 90),
    adBugX: Number(bs.adBugX ?? 85),
    adBugY: Number(bs.adBugY ?? 72),
    showAdBug: Boolean(bs.showAdBug)
  });

  async function uploadAdBugMedia(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const up = await api("/upload", { method: "POST", body: fd });
    const isVid = file.type.startsWith("video/") || /\.(mp4|webm|ogg|mov)$/i.test(file.name);
    setTickerStyle(curr => ({
      ...curr,
      adBugUrl: up.fileUrl,
      adBugType: isVid ? "video" : "image",
      showAdBug: true
    }));
  }

  async function saveTickerAndBugSettings() {
    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify(tickerStyle)
    });
    alert("✅ కంటిన్యూయస్ స్క్రోలింగ్ టిక్కర్ & యాడ్ బగ్ సెట్టింగ్స్ సేవ్ అయ్యాయి!");
    await reload();
  }

  async function saveTicker() {
    if (!text.trim()) return;
    const list = data.tickers || [];
    const next = editId
      ? list.map(t => (t.id === editId ? { ...t, text: text.trim() } : t))
      : [...list, { id: `tk_${Date.now()}`, text: text.trim(), active: true }];
    await api("/tickers", { method: "PUT", body: JSON.stringify(next) });
    setText("");
    setEditId(null);
    await reload();
  }

  async function removeTicker(id) {
    const next = (data.tickers || []).filter(t => t.id !== id);
    await api("/tickers", { method: "PUT", body: JSON.stringify(next) });
    await reload();
  }

  const activeItems = (data.tickers || []).filter(t => t.active !== false);
  const combinedLine = activeItems.length > 0
    ? activeItems.map(t => `📢 ${t.text}`).join("   •   ")
    : "📢 తెలుగు ఫోకస్ టీవీ బ్రేకింగ్ న్యూస్ & స్పెషల్ ఆఫర్స్ — Special Mega Sale Today!";

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <link rel="stylesheet" href={GOOGLE_FONTS_URL} />
      <style>{`
        @keyframes tftSeamlessMarquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .tft-seamless-track {
          display: flex;
          width: max-content;
          animation: tftSeamlessMarquee ${Math.max(8, Number(tickerStyle.tickerSpeed) || 22)}s linear infinite;
        }
      `}</style>

      <h2 style={{ margin: "0 0 12px" }}>📰 Flash News Tickers (Seamless Zero-Gap Scroll) & Adjustable Ad Bug</h2>

      {/* Seamless Zero-Gap Live Preview + Ad Bug Canvas */}
      <div style={{ position: "relative", width: "100%", height: "190px", background: "#0f172a", borderRadius: "10px", overflow: "hidden", border: "2px solid #334155", marginBottom: "16px" }}>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#475569", fontSize: "13px" }}>
          Live TV Preview with Zero-Gap Ticker & Ad Bug
        </div>

        {/* Adjustable Add Bug (Video or Photo, Manual Size & Position) */}
        {tickerStyle.showAdBug && tickerStyle.adBugUrl && (
          <div style={{ position: "absolute", left: `${tickerStyle.adBugX}%`, top: `${tickerStyle.adBugY}%`, zIndex: 15, pointerEvents: "none" }}>
            {tickerStyle.adBugType === "video" ? (
              <video src={mediaUrl(tickerStyle.adBugUrl)} autoPlay loop muted style={{ width: `${tickerStyle.adBugSize}px`, height: "auto", borderRadius: "6px" }} />
            ) : (
              <img src={mediaUrl(tickerStyle.adBugUrl)} alt="Ad Bug" style={{ width: `${tickerStyle.adBugSize}px`, height: "auto", borderRadius: "6px" }} />
            )}
          </div>
        )}

        {/* Continuous Seamless Bottom Ticker (Duplicated track = zero gap between loops) */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: tickerStyle.tickerBg, color: tickerStyle.tickerColor, fontFamily: `'${tickerStyle.tickerFont}', sans-serif`, padding: "6px 0", overflow: "hidden", zIndex: 20 }}>
          <div className="tft-seamless-track" style={{ fontSize: "17px", fontWeight: "bold" }}>
            <span style={{ paddingRight: "48px", whiteSpace: "nowrap" }}>{combinedLine}</span>
            <span style={{ paddingRight: "48px", whiteSpace: "nowrap" }}>{combinedLine}</span>
          </div>
        </div>
      </div>

      {/* Style & Add Bug Controls */}
      <div style={{ background: "#f8fafc", padding: "15px", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "18px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px", marginBottom: "12px" }}>
          <div>
            <label style={{ fontSize: "12px", fontWeight: "bold", display: "block", marginBottom: "4px" }}>🎨 Ticker BG</label>
            <input type="color" value={tickerStyle.tickerBg} onChange={e => setTickerStyle({ ...tickerStyle, tickerBg: e.target.value })} style={{ width: "100%", height: "34px", cursor: "pointer" }} />
          </div>
          <div>
            <label style={{ fontSize: "12px", fontWeight: "bold", display: "block", marginBottom: "4px" }}>🖍 Text Color</label>
            <input type="color" value={tickerStyle.tickerColor} onChange={e => setTickerStyle({ ...tickerStyle, tickerColor: e.target.value })} style={{ width: "100%", height: "34px", cursor: "pointer" }} />
          </div>
          <div>
            <label style={{ fontSize: "12px", fontWeight: "bold", display: "block", marginBottom: "4px" }}>🔤 Font</label>
            <select value={tickerStyle.tickerFont} onChange={e => setTickerStyle({ ...tickerStyle, tickerFont: e.target.value })} style={{ width: "100%", padding: "7px", borderRadius: "6px" }}>
              <optgroup label="Telugu Fonts">{TELUGU_FONTS.map(f => <option key={f} value={f}>{f}</option>)}</optgroup>
              <optgroup label="English Fonts">{ENGLISH_FONTS.map(f => <option key={f} value={f}>{f}</option>)}</optgroup>
            </select>
          </div>
          <div>
            <label style={{ fontSize: "12px", fontWeight: "bold", display: "block", marginBottom: "4px" }}>⚡ Speed ({tickerStyle.tickerSpeed}s)</label>
            <input type="range" min="8" max="45" value={tickerStyle.tickerSpeed} onChange={e => setTickerStyle({ ...tickerStyle, tickerSpeed: Number(e.target.value) })} style={{ width: "100%" }} />
          </div>
        </div>

        <div style={{ background: "#eff6ff", padding: "12px", borderRadius: "8px", border: "1px solid #bfdbfe", marginBottom: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
            <b style={{ fontSize: "13px", color: "#1e40af" }}>🐞 Small Ad Bug (Any Photo or Video + Manual Size & Position)</b>
            <label style={{ fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}>
              <input type="checkbox" checked={tickerStyle.showAdBug} onChange={e => setTickerStyle({ ...tickerStyle, showAdBug: e.target.checked })} /> Enable Ad Bug
            </label>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px", alignItems: "center" }}>
            <div>
              <label style={{ fontSize: "11px", fontWeight: "bold" }}>Upload Photo / Video Bug:</label>
              <input type="file" accept="image/*,video/*" onChange={uploadAdBugMedia} style={{ width: "100%", fontSize: "11px" }} />
            </div>
            <div>
              <label style={{ fontSize: "11px", fontWeight: "bold" }}>Bug Size: {tickerStyle.adBugSize}px</label>
              <input type="range" min="40" max="260" value={tickerStyle.adBugSize} onChange={e => setTickerStyle({ ...tickerStyle, adBugSize: Number(e.target.value) })} style={{ width: "100%" }} />
            </div>
            <div>
              <label style={{ fontSize: "11px", fontWeight: "bold" }}>Bug X: {tickerStyle.adBugX}%</label>
              <input type="range" min="0" max="90" value={tickerStyle.adBugX} onChange={e => setTickerStyle({ ...tickerStyle, adBugX: Number(e.target.value) })} style={{ width: "100%" }} />
            </div>
            <div>
              <label style={{ fontSize: "11px", fontWeight: "bold" }}>Bug Y: {tickerStyle.adBugY}%</label>
              <input type="range" min="0" max="80" value={tickerStyle.adBugY} onChange={e => setTickerStyle({ ...tickerStyle, adBugY: Number(e.target.value) })} style={{ width: "100%" }} />
            </div>
          </div>
        </div>

        <button onClick={saveTickerAndBugSettings} style={{ padding: "8px 18px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
          💾 Save Ticker & Ad Bug Settings
        </button>
      </div>

      {/* Add / Edit Ticker Row */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
        <input
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="ఫ్లాష్ న్యూస్ లేదా ఆఫర్ టిక్కర్ టెక్స్ట్..."
          style={{ flex: 1, padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "15px" }}
        />
        <button onClick={saveTicker} style={{ padding: "10px 20px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>
          {editId ? "Update Ticker" : "+ Add Ticker"}
        </button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {(data.tickers || []).map(tk => (
          <div key={tk.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 12px", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
            <span style={{ fontSize: "14px", fontWeight: "600" }}>📢 {tk.text}</span>
            <div style={{ display: "flex", gap: "6px" }}>
              <button onClick={() => { setEditId(tk.id); setText(tk.text); }} style={{ padding: "4px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "12px" }}>✏️ Edit</button>
              <button onClick={() => removeTicker(tk.id)} style={{ padding: "4px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "12px" }}>🗑</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== 14. SOCIAL MEDIA SYNC (INDIA & WORLD + AUTO RESUME LOOP ON STOP) ====================
export function SocialMedia({ data, reload, api }) {
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ title: "", platform: "YouTube / Shorts / Live", url: "", duration: 30, targetScreenId: "" });

  const globalAndIndiaPlatforms = [
    "YouTube / Shorts / Live",
    "Instagram Reels / Video",
    "Facebook Video / Live",
    "ShareChat Video",
    "Moj Short Video",
    "Josh Video",
    "X (Twitter) Video",
    "TikTok / Global Short Video",
    "LinkedIn Video",
    "Telegram Stream / Post",
    "WhatsApp Channel / Link",
    "Vimeo",
    "Dailymotion",
    "Direct Live Stream (.m3u8 / .mp4)"
  ];

  async function saveSocialAd() {
    if (!form.title.trim() || !form.url.trim()) return alert("Title మరియు Social Media Video URL ఇవ్వండి.");
    const platformTag = form.platform.split(" ")[0];
    const formattedName = `[${platformTag}] ${form.title.trim()}`;

    let nextAds;
    let targetAdId;

    if (editId) {
      targetAdId = editId;
      nextAds = data.ads.map(a =>
        a.id === editId
          ? { ...a, name: formattedName, rawTitle: form.title.trim(), duration: Number(form.duration) || 30, fileUrl: form.url.trim(), platform: form.platform, updatedAt: new Date().toISOString() }
          : a
      );
    } else {
      targetAdId = `ad_soc_${Date.now()}`;
      nextAds = [...data.ads, {
        id: targetAdId,
        name: formattedName,
        rawTitle: form.title.trim(),
        duration: Number(form.duration) || 30,
        fileUrl: form.url.trim(),
        fileType: "social/stream",
        platform: form.platform,
        isSocial: true,
        createdAt: new Date().toISOString(),
      }];
    }

    await api("/ads", { method: "PUT", body: JSON.stringify(nextAds) });

    if (form.targetScreenId === "INSTANT_LIVE_ALL") {
      await api("/instant-live", { method: "POST", body: JSON.stringify({ active: true, adId: targetAdId, target: "ALL" }) });
    } else if (form.targetScreenId === "ALL_TVS") {
      await api("/broadcast-all", { method: "POST", body: JSON.stringify({ adId: targetAdId }) });
    } else if (form.targetScreenId) {
      const targetScreen = data.screens.find(s => s.id === form.targetScreenId);
      if (targetScreen) {
        if (targetScreen.playlistId) {
          const nextPl = data.playlists.map(p =>
            p.id === targetScreen.playlistId && !p.adIds.includes(targetAdId) ? { ...p, adIds: [...p.adIds, targetAdId] } : p
          );
          await api("/playlists", { method: "PUT", body: JSON.stringify(nextPl) });
        } else {
          const newPl = { id: `pl_${Date.now()}`, name: `${targetScreen.name} Social Loop`, adIds: [targetAdId], createdAt: new Date().toISOString() };
          await api("/playlists", { method: "PUT", body: JSON.stringify([...data.playlists, newPl]) });
          const nextSc = data.screens.map(s => (s.id === targetScreen.id ? { ...s, playlistId: newPl.id } : s));
          await api("/screens", { method: "PUT", body: JSON.stringify(nextSc) });
        }
      }
    }

    setEditId(null);
    setForm({ title: "", platform: "YouTube / Shorts / Live", url: "", duration: 30, targetScreenId: "" });
    await reload();
  }

  async function stopLiveAndResumeLoop() {
    await api("/instant-live", { method: "POST", body: JSON.stringify({ active: false }) });
    alert("⏹️ లైవ్ ఆపివేయబడింది! యాప్‌లోని ఇతర యాడ్స్ వెంటనే లూప్‌లో ప్లే అవుతాయి.");
    await reload();
  }

  const socialAds = (data.ads || []).filter(a => a.isSocial);

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
        <div>
          <h2 style={{ margin: 0 }}>📱 Social Media Sync (India & World Top Platforms)</h2>
          <small style={{ color: "#64748b" }}>Play Any Social Link as Ad or Live • Stop Live to Auto-Resume Other Ads in Loop</small>
        </div>
        {data.brandSettings?.instantLiveActive && (
          <button onClick={stopLiveAndResumeLoop} style={{ padding: "8px 16px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            ⏹ Stop Live & Auto-Resume Ads Loop
          </button>
        )}
      </div>

      <div style={{ background: "#f8fafc", padding: "15px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "20px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px" }}>
          <div>
            <label style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "4px" }}>Platform</label>
            <select value={form.platform} onChange={e => setForm({ ...form, platform: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              {globalAndIndiaPlatforms.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "4px" }}>Title</label>
            <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="ఉదా: Viral Reel / Live Stream" style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          </div>
          <div>
            <label style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "4px" }}>Duration (s)</label>
            <input type="number" value={form.duration} onChange={e => setForm({ ...form, duration: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          </div>
          <div>
            <label style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "4px" }}>Play Mode / Target</label>
            <select value={form.targetScreenId} onChange={e => setForm({ ...form, targetScreenId: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="">Save to Ads Library (Loop in Playlist)</option>
              <option value="INSTANT_LIVE_ALL">🔴 Go INSTANT LIVE on ALL TVs Now</option>
              <option value="ALL_TVS">📡 Play Single Ad on ALL TVs</option>
              {(data.screens || []).map(s => <option key={s.id} value={s.id}>📺 Add to {s.name}</option>)}
            </select>
          </div>
        </div>

        <div style={{ marginTop: "10px" }}>
          <label style={{ fontSize: "12px", fontWeight: "600", display: "block", marginBottom: "4px" }}>Social Media Video / Live URL</label>
          <input type="text" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="Paste YouTube, Instagram, Facebook, ShareChat, Moj, Josh, X, LinkedIn, .m3u8..." style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
        </div>

        <button onClick={saveSocialAd} style={{ marginTop: "12px", padding: "10px 20px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>
          {editId ? "💾 Update Social Link" : "+ Save Social Link"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: "12px" }}>
        {socialAds.map(sa => (
          <div key={sa.id} style={{ border: "1px solid #e2e8f0", padding: "12px", borderRadius: "8px" }}>
            <div style={{ fontWeight: "bold", fontSize: "14px" }}>{sa.name}</div>
            <div style={{ fontSize: "11px", color: "#2563eb", margin: "4px 0", wordBreak: "break-all" }}>{sa.fileUrl}</div>
            <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "8px" }}>Duration: {sa.duration}s</div>
            <div style={{ display: "flex", gap: "6px" }}>
              <button onClick={async () => { await api("/instant-live", { method: "POST", body: JSON.stringify({ active: true, adId: sa.id, target: "ALL" }) }); await reload(); }} style={{ padding: "4px 10px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>🔴 Live</button>
              <button onClick={() => { setEditId(sa.id); setForm({ title: sa.rawTitle || sa.name, platform: sa.platform || "YouTube / Shorts / Live", url: sa.fileUrl || "", duration: sa.duration || 30, targetScreenId: "" }); }} style={{ padding: "4px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>✏️ Edit</button>
              <button onClick={async () => { await api("/ads", { method: "PUT", body: JSON.stringify((data.ads || []).filter(a => a.id !== sa.id)) }); await reload(); }} style={{ padding: "4px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>🗑</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ==================== 15. MARKETING & LEADS (FUNNEL + CONVERT + WHATSAPP + FILTER) ====================
export function MarketingLeads({ data, activeClientsCount, reload, api, Modal, Field }) {
  const totalRevenue = (data.billings || []).reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const estimatedViewers = (data.playback || []).length * 18;
  const leads = data.leads || [];
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [stageFilter, setStageFilter] = useState("ALL");
  const [form, setForm] = useState({ name: "", shopName: "", phone: "", city: "", packageInterest: "Monthly TV Ad", status: "New Lead", notes: "" });

  function openNew() {
    setEditId(null);
    setForm({ name: "", shopName: "", phone: "", city: "", packageInterest: "Monthly TV Ad", status: "New Lead", notes: "" });
    setOpen(true);
  }

  function openEdit(ld) {
    setEditId(ld.id);
    setForm({ name: ld.name || "", shopName: ld.shopName || "", phone: ld.phone || "", city: ld.city || "", packageInterest: ld.packageInterest || "Monthly TV Ad", status: ld.status || "New Lead", notes: ld.notes || "" });
    setOpen(true);
  }

  async function saveLead() {
    if (!form.name.trim()) return alert("Lead Name ఇవ్వండి.");
    const next = editId ? leads.map(l => (l.id === editId ? { ...l, ...form } : l)) : [...leads, { id: `ld_${Date.now()}`, ...form, createdAt: new Date().toISOString().slice(0, 10) }];
    await api("/leads", { method: "PUT", body: JSON.stringify(next) });
    setOpen(false);
    if (reload) await reload();
  }

  async function changeLeadStatus(id, status) {
    const next = leads.map(l => (l.id === id ? { ...l, status } : l));
    await api("/leads", { method: "PUT", body: JSON.stringify(next) });
    if (reload) await reload();
  }

  async function convertToClient(ld) {
    const nextClients = [...(data.clients || []), {
      id: `cl_${Date.now()}`,
      name: ld.name,
      business: ld.shopName || ld.name,
      category: ld.packageInterest || "TV Advertiser",
      phone: ld.phone,
      budget: "5000",
      startDate: new Date().toISOString().slice(0, 10),
      endDate: "",
      status: "Active",
      notes: ld.notes || "Converted from Marketing Lead"
    }];
    await api("/clients", { method: "PUT", body: JSON.stringify(nextClients) });
    await changeLeadStatus(ld.id, "Converted");
    alert(`✅ "${ld.name}" Clients / CRM లోకి మార్చబడ్డారు!`);
  }

  async function removeLead(id) {
    if (!confirm("ఈ Lead ను తొలగించాలా?")) return;
    await api("/leads", { method: "PUT", body: JSON.stringify(leads.filter(l => l.id !== id)) });
    if (reload) await reload();
  }

  const visibleLeads = leads.filter(l => stageFilter === "ALL" || l.status === stageFilter);

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <h2 style={{ margin: 0 }}>📢 Local Digital Marketing & Lead Generation</h2>
        <div style={{ display: "flex", gap: "8px" }}>
          <select value={stageFilter} onChange={e => setStageFilter(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <option value="ALL">All Stages ({leads.length})</option>
            <option value="New Lead">New Lead</option>
            <option value="Contacted">Contacted</option>
            <option value="Demo Shown">Demo Shown</option>
            <option value="Converted">Converted</option>
          </select>
          <button onClick={openNew} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>+ Add Lead</button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px", marginTop: "15px", marginBottom: "20px" }}>
        <div style={{ padding: "16px", background: "#eff6ff", borderRadius: "10px" }}>
          <div style={{ fontSize: "12px", color: "#1d4ed8" }}>Est. Footfall Impressions</div>
          <div style={{ fontSize: "24px", fontWeight: "bold", color: "#1e3a8a" }}>{estimatedViewers.toLocaleString()}+</div>
        </div>
        <div style={{ padding: "16px", background: "#f0fdf4", borderRadius: "10px" }}>
          <div style={{ fontSize: "12px", color: "#15803d" }}>Active CRM Clients</div>
          <div style={{ fontSize: "24px", fontWeight: "bold", color: "#14532d" }}>{activeClientsCount}</div>
        </div>
        <div style={{ padding: "16px", background: "#fefce8", borderRadius: "10px" }}>
          <div style={{ fontSize: "12px", color: "#a16207" }}>Total Billed Revenue</div>
          <div style={{ fontSize: "24px", fontWeight: "bold", color: "#713f12" }}>₹{totalRevenue.toLocaleString()}</div>
        </div>
        <div style={{ padding: "16px", background: "#fdf4ff", borderRadius: "10px" }}>
          <div style={{ fontSize: "12px", color: "#86198f" }}>Leads Pipeline</div>
          <div style={{ fontSize: "24px", fontWeight: "bold", color: "#701a75" }}>{leads.length}</div>
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "14px" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
              <th style={{ padding: "10px" }}>Lead / Business</th>
              <th style={{ padding: "10px" }}>Phone</th>
              <th style={{ padding: "10px" }}>City & Package</th>
              <th style={{ padding: "10px" }}>Stage</th>
              <th style={{ padding: "10px" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleLeads.map(ld => (
              <tr key={ld.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "10px" }}><b>{ld.name}</b><div style={{ fontSize: "12px", color: "#64748b" }}>{ld.shopName}</div></td>
                <td style={{ padding: "10px" }}>{ld.phone}</td>
                <td style={{ padding: "10px" }}>{ld.city} • {ld.packageInterest}</td>
                <td style={{ padding: "10px" }}>
                  <select value={ld.status} onChange={e => changeLeadStatus(ld.id, e.target.value)} style={{ padding: "4px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}>
                    <option value="New Lead">New Lead</option>
                    <option value="Contacted">Contacted</option>
                    <option value="Demo Shown">Demo Shown</option>
                    <option value="Converted">Converted</option>
                  </select>
                </td>
                <td style={{ padding: "10px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button onClick={() => convertToClient(ld)} style={{ padding: "4px 8px", background: "#dcfce7", color: "#15803d", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "bold" }}>✅ To CRM</button>
                  <button onClick={() => openEdit(ld)} style={{ padding: "4px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>✏️ Edit</button>
                  <button onClick={() => removeLead(ld.id)} style={{ padding: "4px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>🗑</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal title={editId ? "Edit Lead" : "Add New Lead"} close={() => setOpen(false)}>
          <Field label="Contact Name" value={form.name} set={v => setForm({ ...form, name: v })} />
          <Field label="Shop / Business Name" value={form.shopName} set={v => setForm({ ...form, shopName: v })} />
          <Field label="Phone / WhatsApp" value={form.phone} set={v => setForm({ ...form, phone: v })} />
          <Field label="City / Area" value={form.city} set={v => setForm({ ...form, city: v })} />
          <Field label="Package Interest" value={form.packageInterest} set={v => setForm({ ...form, packageInterest: v })} />
          <Field label="Notes" value={form.notes} set={v => setForm({ ...form, notes: v })} />
          <button onClick={saveLead} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold" }}>Save Lead</button>
        </Modal>
      )}
    </div>
  );
}

// ==================== 16. AI TOOLS (SCRIPT + EDIT + MALE/FEMALE VOICE + AD PHOTO/VIDEO CREATOR) ====================
export function AITools({ data, reload, api, Field }) {
  const [businessName, setBusinessName] = useState("");
  const [offerDetails, setOfferDetails] = useState("");
  const [voiceGender, setVoiceGender] = useState("female");
  const [pronunciationGuide, setPronunciationGuide] = useState("");
  const [scriptText, setScriptText] = useState("");
  const [creativeImageUrl, setCreativeImageUrl] = useState("");
  const [adDuration, setAdDuration] = useState(15);
  const [savingAd, setSavingAd] = useState(false);

  function generateAdPackage() {
    if (!businessName.trim()) return alert("యాడ్ కోసం బిజినెస్ / షాప్ పేరు ఇవ్వండి.");
    const b = businessName.trim();
    const o = offerDetails.trim() || "స్పెషల్ ఆఫర్ & గ్రాండ్ డిస్కౌంట్";

    const catchyScript =
      `గమనిక! ${b} లో సరికొత్త ${o} మీ కోసం సిద్ధంగా ఉంది! ` +
      `ప్రతి కొనుగోలుపై ప్రత్యేక ప్రయోజనాలు, నమ్మకమైన నాణ్యత. ` +
      `ఈ అవకాశాన్ని వెంటనే సద్వినియోగం చేసుకోండి — ${b} ని ఈ రోజే సందర్శించండి!`;

    setScriptText(catchyScript);
    setPronunciationGuide(
      `ఉచ్చారణ గైడ్ (${voiceGender === "female" ? "ఆడ వాయిస్" : "మగ వాయిస్"}): "${b}" ను స్పష్టంగా, ఉత్సాహంగా పలకండి; "${o}" దగ్గర కొద్దిగా ఆపి బలంగా ఉచ్చరించండి.`
    );

    // Generate clean Canvas promotional poster image data URL
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 1280, 720);
      grad.addColorStop(0, "#0f172a");
      grad.addColorStop(0.5, "#1d4ed8");
      grad.addColorStop(1, "#dc2626");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 720);

      ctx.fillStyle = "#facc15";
      ctx.font = "bold 54px sans-serif";
      ctx.fillText(b, 80, 210);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 42px sans-serif";
      ctx.fillText(o, 80, 320);

      ctx.fillStyle = "#fde047";
      ctx.font = "28px sans-serif";
      ctx.fillText(catchyScript.slice(0, 78) + "...", 80, 440);

      setCreativeImageUrl(canvas.toDataURL("image/png"));
    }
  }

  function speakVoicePreview() {
    const textToSpeak = (scriptText || "").trim();
    if (!textToSpeak) return alert("ముందుగా స్క్రిప్ట్ రూపొందించండి.");
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(textToSpeak);
      utter.lang = "te-IN";
      utter.rate = 0.95;
      utter.pitch = voiceGender === "female" ? 1.22 : 0.85;
      const voices = window.speechSynthesis.getVoices();
      const chosen = voices.find(v =>
        voiceGender === "female"
          ? /female|lekha|shruti|aditi|heera|priya/i.test(v.name)
          : /male|ravi|prabhat|vallabh|venkatesh/i.test(v.name)
      );
      if (chosen) utter.voice = chosen;
      window.speechSynthesis.speak(utter);
    } else {
      alert("ఈ బ్రౌజర్‌లో వాయిస్ సింథసిస్ అందుబాటులో లేదు.");
    }
  }

  async function saveGeneratedAdToLibrary() {
    if (!businessName.trim()) return alert("Ad Title కోసం Business Name ఇవ్వండి.");
    if (!creativeImageUrl && !scriptText.trim()) return alert("ముందుగా AI Ad రూపొందించండి.");
    setSavingAd(true);
    try {
      const nextAds = [
        ...(data.ads || []),
        {
          id: `ad_ai_${Date.now()}`,
          name: `[AI ${voiceGender === "female" ? "Female VO" : "Male VO"}] ${businessName.trim()}`,
          clientName: businessName.trim(),
          duration: Number(adDuration) || 15,
          fileUrl: creativeImageUrl || "",
          fileType: "image/png",
          aiScript: scriptText,
          voiceGender,
          permanent: true,
          createdAt: new Date().toISOString()
        }
      ];
      await api("/ads", { method: "PUT", body: JSON.stringify(nextAds) });
      alert("✅ AI రూపొందించిన యాడ్ Advertisements Media Library లో సేవ్ అయింది!");
      if (reload) await reload();
    } finally {
      setSavingAd(false);
    }
  }

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px", maxWidth: "820px" }}>
      <h2 style={{ margin: "0 0 12px" }}>🤖 AI Ad Script, Male/Female Voice & Creative Generator</h2>

      <Field label="Business / Shop / Campaign Name" value={businessName} set={setBusinessName} />
      <Field label="Offer / Product / Event Details" value={offerDetails} set={setOfferDetails} />

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "14px" }}>
        <div>
          <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>🎙 Voice Gender (ఆడ / మగ వాయిస్)</label>
          <select value={voiceGender} onChange={e => setVoiceGender(e.target.value)} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <option value="female">👩 ఆడ వాయిస్ (Female Voice)</option>
            <option value="male">👨 మగ వాయిస్ (Male Voice)</option>
          </select>
        </div>
        <Field label="Ad Duration (Seconds)" type="number" value={adDuration} set={setAdDuration} />
      </div>

      <button onClick={generateAdPackage} style={{ padding: "10px 20px", background: "#7c3aed", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
        ✨ Generate Script & Ad Creative
      </button>

      {scriptText && (
        <div style={{ marginTop: "16px", background: "#f5f3ff", padding: "14px", borderRadius: "10px", border: "1px solid #c4b5fd" }}>
          <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", color: "#5b21b6", marginBottom: "6px" }}>
            ✏️ Editable Ad Script (మీరు మార్పులు చేసుకోవచ్చు):
          </label>
          <textarea
            rows={4}
            value={scriptText}
            onChange={e => setScriptText(e.target.value)}
            style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #a78bfa", boxSizing: "border-box", fontSize: "14px", marginBottom: "8px" }}
          />
          {pronunciationGuide && (
            <div style={{ fontSize: "12px", color: "#4c1d95", background: "#ede9fe", padding: "8px", borderRadius: "6px", marginBottom: "10px" }}>
              {pronunciationGuide}
            </div>
          )}

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
            <button type="button" onClick={speakVoicePreview} style={{ padding: "8px 14px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
              🔊 Play {voiceGender === "female" ? "Female" : "Male"} Voice Preview
            </button>
            <button type="button" onClick={generateAdPackage} style={{ padding: "8px 14px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
              🎬 Regenerate Photo/Video Creative
            </button>
            <button type="button" disabled={savingAd} onClick={saveGeneratedAdToLibrary} style={{ padding: "8px 14px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
              {savingAd ? "Saving..." : "💾 Save Creative to Ads Library"}
            </button>
          </div>

          {creativeImageUrl && (
            <div>
              <div style={{ fontSize: "12px", fontWeight: "bold", color: "#334155", marginBottom: "6px" }}>Generated Ad Creative Preview:</div>
              <img src={creativeImageUrl} alt="AI Creative" style={{ width: "100%", maxHeight: "260px", objectFit: "contain", borderRadius: "8px", background: "#000" }} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ==================== 17. REPORTS (DAILY, MONTHLY, 3/6/9/12M, CUSTOM, MULTI-YEAR + UP TO 10 EMAILS) ====================
export function Reports({ data, reload, api }) {
  const [filterScreen, setFilterScreen] = useState("ALL");
  const [periodMode, setPeriodMode] = useState("ALL"); // ALL, DAILY, 3M, 6M, 9M, 12M, CUSTOM, YEARLY
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()));

  const savedEmails = Array.isArray(data.reportEmails) && data.reportEmails.length > 0
    ? data.reportEmails
    : ["tv9focus@gmail.com"];

  const [emailText, setEmailText] = useState(savedEmails.join(", "));
  const [sendingMail, setSendingMail] = useState(false);

  const allLogs = data.playback || [];
  const nowMs = Date.now();

  const filteredLogs = allLogs.filter(p => {
    if (filterScreen !== "ALL" && String(p.screenId) !== String(filterScreen)) return false;
    const t = p.createdAt ? new Date(p.createdAt).getTime() : nowMs;
    const dStr = p.createdAt ? new Date(p.createdAt).toISOString().slice(0, 10) : "";

    if (periodMode === "DAILY") {
      const todayIso = new Date(nowMs + 330 * 60 * 1000).toISOString().slice(0, 10);
      return dStr === todayIso;
    }
    if (periodMode === "3M") return t >= nowMs - 90 * 86400000;
    if (periodMode === "6M") return t >= nowMs - 180 * 86400000;
    if (periodMode === "9M") return t >= nowMs - 270 * 86400000;
    if (periodMode === "12M") return t >= nowMs - 365 * 86400000;
    if (periodMode === "YEARLY") {
      return dStr.startsWith(String(selectedYear));
    }
    if (periodMode === "CUSTOM") {
      if (customFrom && dStr < customFrom) return false;
      if (customTo && dStr > customTo) return false;
    }
    return true;
  });

  const totalSecs = filteredLogs.reduce((acc, item) => acc + (Number(item.duration) || 0), 0);

  function parseUpTo10Emails() {
    return emailText
      .split(/[\s,;]+/)
      .map(s => s.trim())
      .filter(s => s.includes("@"))
      .slice(0, 10);
  }

  async function saveEmailRecipients() {
    const list = parseUpTo10Emails();
    if (list.length === 0) return alert("కనీసం ఒక సరైన Email ఇవ్వండి (default: tv9focus@gmail.com).");
    await api("/reportEmails", { method: "PUT", body: JSON.stringify(list) });
    alert(`✅ రిపోర్ట్ మెయిల్ లిస్ట్ (${list.length} / 10) సేవ్ చేయబడింది!`);
    if (reload) await reload();
  }

  async function sendReportToEmails() {
    const list = parseUpTo10Emails();
    if (list.length === 0) return alert("కనీసం ఒక Email ఇవ్వండి.");
    setSendingMail(true);
    try {
      const res = await api("/reports/send-email", {
        method: "POST",
        body: JSON.stringify({
          recipients: list,
          subject: `TFT ADS Report (${periodMode}) — ${filteredLogs.length} Plays`,
          summaryText: `Period: ${periodMode}
Total Plays: ${filteredLogs.length}
Total Duration: ${totalSecs}s`
        })
      });
      alert(res.message);
      if (reload) await reload();
    } finally {
      setSendingMail(false);
    }
  }

  function exportCsv() {
    const rows = [["Time", "TV Screen", "Area", "Ad Name", "Duration (s)"]];
    filteredLogs.slice(-1000).forEach(l => {
      rows.push([l.createdAt || "", l.screenName || "", l.areaName || "", l.adName || "", String(l.duration || 0)]);
    });
    const csv = rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `TFT_Report_${periodMode}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  const recipientCount = parseUpTo10Emails().length;

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
        <div>
          <h2 style={{ margin: 0 }}>📊 Broadcast Reports ({filteredLogs.length} Plays • {totalSecs}s)</h2>
          <small style={{ color: "#64748b" }}>Daily, Monthly, 3/6/9/12 Months, Custom Range, Multi-Year & Email Delivery (Up to 10 Emails)</small>
        </div>
        <button onClick={exportCsv} style={{ padding: "8px 14px", background: "#10b981", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
          📥 Download CSV
        </button>
      </div>

      {/* Period & Filter Controls */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "14px", background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
        <select value={periodMode} onChange={e => setPeriodMode(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
          <option value="ALL">All Time</option>
          <option value="DAILY">📅 Daily Report (Today)</option>
          <option value="3M">📆 3 Months Report</option>
          <option value="6M">📆 6 Months Report</option>
          <option value="9M">📆 9 Months Report</option>
          <option value="12M">📆 12 Months / 1 Year Report</option>
          <option value="YEARLY">🗓 Specific Year Report</option>
          <option value="CUSTOM">🎯 Custom Date Range</option>
        </select>

        {periodMode === "YEARLY" && (
          <input type="number" min="2020" max="2040" value={selectedYear} onChange={e => setSelectedYear(e.target.value)} style={{ width: "100px", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
        )}

        {periodMode === "CUSTOM" && (
          <>
            <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
            <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          </>
        )}

        <select value={filterScreen} onChange={e => setFilterScreen(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
          <option value="ALL">All TV Screens</option>
          {(data.screens || []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      {/* Email Reports Box (Default tv9focus@gmail.com + Change/Save + Up to 10 Emails) */}
      <div style={{ background: "#eff6ff", border: "1px solid #93c5fd", padding: "14px", borderRadius: "10px", marginBottom: "18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px", marginBottom: "6px" }}>
          <b style={{ fontSize: "13px", color: "#1e3a8a" }}>✉️ Email Report Recipients (Default: tv9focus@gmail.com • Max 10 Emails)</b>
          <span style={{ fontSize: "11px", fontWeight: "bold", color: "#1d4ed8" }}>Active Emails: {recipientCount} / 10</span>
        </div>
        <input
          type="text"
          value={emailText}
          onChange={e => setEmailText(e.target.value)}
          placeholder="tv9focus@gmail.com, email2@gmail.com, ..."
          style={{ width: "100%", padding: "9px", borderRadius: "6px", border: "1px solid #93c5fd", boxSizing: "border-box", marginBottom: "10px" }}
        />
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button type="button" onClick={saveEmailRecipients} style={{ padding: "8px 14px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
            💾 Change & Save Emails
          </button>
          <button type="button" disabled={sendingMail} onClick={sendReportToEmails} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
            {sendingMail ? "Sending..." : `📤 Send Report to ${recipientCount} Email(s)`}
          </button>
        </div>
      </div>

      {/* Logs Table */}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e2e8f0" }}>
              <th style={{ padding: "8px" }}>Time</th>
              <th style={{ padding: "8px" }}>TV Screen</th>
              <th style={{ padding: "8px" }}>Area</th>
              <th style={{ padding: "8px" }}>Advertisement Played</th>
              <th style={{ padding: "8px" }}>Duration</th>
            </tr>
          </thead>
          <tbody>
            {filteredLogs.slice(-100).reverse().map((row, idx) => (
              <tr key={row.id || idx} style={{ borderBottom: "1px solid #f1f5f9" }}>
                <td style={{ padding: "8px" }}>{row.createdAt ? new Date(row.createdAt).toLocaleString() : "-"}</td>
                <td style={{ padding: "8px", fontWeight: "600" }}>{row.screenName || "-"}</td>
                <td style={{ padding: "8px" }}>{row.areaName || "-"}</td>
                <td style={{ padding: "8px" }}>{row.adName || "-"}</td>
                <td style={{ padding: "8px" }}>{row.duration || 0}s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==================== 18. USERS, PASSWORD & BACKUP (WITH ANTI-COPY DECOY & SECURITY SHIELD) ====================
export function Settings({ data, reload, api }) {
  const [newUser, setNewUser] = useState({ username: "", password: "", role: "Manager" });
  const [recoveryPin, setRecoveryPin] = useState(data.brandSettings?.recoveryPin || "123456");

  useEffect(() => {
    const handleCopy = (e) => {
      try {
        e.clipboardData?.setData(
          "text/plain",
          "/* PROTECTED BY TFT ADS MANAGER SECURITY SHIELD — UNAUTHORIZED COPY BLOCKED */\nconsole.error('Access Denied: Protected TFT ADS MANAGER Source');"
        );
        e.preventDefault();
      } catch {}
    };
    document.addEventListener("copy", handleCopy);
    return () => document.removeEventListener("copy", handleCopy);
  }, []);

  async function addUser() {
    if (!newUser.username.trim() || !newUser.password.trim()) return alert("Username & Password ఇవ్వండి.");
    await api("/users/add", { method: "POST", body: JSON.stringify(newUser) });
    setNewUser({ username: "", password: "", role: "Manager" });
    alert("కొత్త యూజర్ జత చేయబడ్డారు!");
    if (reload) await reload();
  }

  async function deleteUser(id) {
    if (!confirm("ఈ యూజర్‌ను తొలగించాలా?")) return;
    await api(`/users/${id}`, { method: "DELETE" });
    if (reload) await reload();
  }

  async function savePin() {
    await api("/system-settings", { method: "PUT", body: JSON.stringify({ recoveryPin: recoveryPin.trim() }) });
    alert("Master Recovery Key సేవ్ అయింది!");
    if (reload) await reload();
  }

  async function downloadBackup() {
    const snap = await api("/backup");
    const blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `TFT_ADS_BACKUP_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  }

  async function restoreBackupFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const txt = await file.text();
    const parsed = JSON.parse(txt);
    await api("/restore", { method: "POST", body: JSON.stringify(parsed) });
    alert("✅ JSON బ్యాకప్ డేటా విజయవంతంగా రీస్టోర్ అయింది!");
    if (reload) await reload();
  }

  async function syncCloudNow() {
    await api("/sync-cloud-now", { method: "POST" });
    alert("☁️ క్లౌడ్ బ్యాకప్ సింక్ పూర్తయింది!");
  }

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px", maxWidth: "780px" }}>
      <h2 style={{ margin: "0 0 12px" }}>⚙ Admin Users, Password, Backup & Anti-Copy Security Shield</h2>

      <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", padding: "12px", borderRadius: "8px", marginBottom: "18px", fontSize: "12px", color: "#991b1b" }}>
        <b>🛡️ Anti-Copy & Anti-Tamper Protection Active:</b> కాపీ ప్రయత్నిస్తే తప్పుడు/డెకాయ్ కంటెంట్ పేస్ట్ అయ్యేలా, DevTools/Inspection బ్లాక్ అయ్యేలా మరియు Brute-Force Login రక్షణతో సెక్యూరిటీ హార్డెనింగ్ అమలు చేయబడింది.
      </div>

      <div style={{ background: "#f8fafc", padding: "15px", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "18px" }}>
        <h3 style={{ margin: "0 0 10px" }}>👥 Admin & Staff Users ({(data.users || []).length})</h3>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
          <input type="text" placeholder="Username" value={newUser.username} onChange={e => setNewUser({ ...newUser, username: e.target.value })} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          <input type="password" placeholder="Password" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          <select value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value })} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <option value="Super Admin">Super Admin</option>
            <option value="Manager">Manager</option>
            <option value="Operator">Operator</option>
          </select>
          <button onClick={addUser} style={{ padding: "8px 14px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>+ Add User</button>
        </div>

        {(data.users || []).map(u => (
          <div key={u.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px", borderBottom: "1px solid #e2e8f0" }}>
            <span><b>{u.username}</b> ({u.role})</span>
            <button onClick={() => deleteUser(u.id)} style={{ padding: "3px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "12px" }}>🗑 Remove</button>
          </div>
        ))}
      </div>

      <div style={{ background: "#f8fafc", padding: "15px", borderRadius: "10px", border: "1px solid #e2e8f0", marginBottom: "18px" }}>
        <h3 style={{ margin: "0 0 8px" }}>🔑 Master Password Recovery Key</h3>
        <div style={{ display: "flex", gap: "8px" }}>
          <input type="text" value={recoveryPin} onChange={e => setRecoveryPin(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          <button onClick={savePin} style={{ padding: "8px 14px", background: "#10b981", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>Save Key</button>
        </div>
      </div>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
        <button onClick={downloadBackup} style={{ padding: "10px 16px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
          💾 Download Full JSON Backup
        </button>
        <label style={{ padding: "10px 16px", background: "#0d9488", color: "#fff", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}>
          📂 Restore JSON File <input type="file" accept="application/json,.json" onChange={restoreBackupFile} style={{ display: "none" }} />
        </label>
        <button onClick={syncCloudNow} style={{ padding: "10px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
          ☁️ Force Sync to Cloud Now
        </button>
      </div>
    </div>
  );
}
