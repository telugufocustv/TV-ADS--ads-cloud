// ==================== 9. LOGO & CLOCK LAYOUT (IMAGE / VIDEO / GREEN SCREEN + BG REMOVE + ALL PLACEMENTS) ====================
export function BrandLayoutSettings({ data, reload, api, mediaUrl, Field }) {
  const bs = data.brandSettings || {};
  const [form, setForm] = useState({
    brandName: bs.brandName || "TFT ADS MANAGER",
    logoUrl: bs.logoUrl || "",
    logoMediaType: bs.logoMediaType || "image", // image | video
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

  // One-click Transparent PNG Background Remover (for JPEG/PNG logos)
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
      // Sample top-left corner pixel as background color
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

      {/* Upload Photo / Video / Green Screen Video Logo */}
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

        {/* Green Screen & Background Remove Options */}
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

      {/* All Logo Placement Presets + Custom */}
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

      {/* Manual X / Y / Height / Max-Width / Opacity Sliders (Prevents Stretching!) */}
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

      {/* Clock Controls */}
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

      {/* Live Preview (Crisp Aspect-Ratio Preserved — No Stretching) */}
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