import { useEffect, useState } from "react";

export default function LiveCenter({ data, reload, api, getServerOrigin, mediaUrl }) {
  const bs = data.brandSettings || {};
  const screens = data.screens || [];
  const playlists = data.playlists || [];
  const ads = data.ads || [];
  const presets = data.livePresets || [];
  const emTemplates = data.emergencyTemplates || [];
  const logs = data.broadcastLogs || [];
  const socialChannels = data.socialChannels || [];

  // Instant Live Controls (Default Volume 5% + Save Option)
  const [liveTitle, setLiveTitle] = useState(bs.instantLiveTitle || "Telugu Focus TV Live");
  const [liveUrl, setLiveUrl] = useState(bs.instantLiveUrl || "");
  const [liveAdId, setLiveAdId] = useState("");
  const [liveMode, setLiveMode] = useState("URL");
  const [liveTarget, setLiveTarget] = useState(bs.instantLiveTarget || "ALL");
  const [selectedScreenIds, setSelectedScreenIds] = useState(bs.instantLiveScreenIds || []);
  const [durationMinutes, setDurationMinutes] = useState(Number(bs.instantLiveDurationMinutes || 0));
  const [liveVolume, setLiveVolume] = useState(bs.instantLiveVolume !== undefined ? Number(bs.instantLiveVolume) : 5);
  const [volSavedMsg, setVolSavedMsg] = useState("");
  const [isPiPMode, setIsPiPMode] = useState(Boolean(bs.instantLivePiP));
  const [fallbackPlaylistId, setFallbackPlaylistId] = useState(bs.instantLiveFallbackPlaylistId || "");
  const [testPreviewUrl, setTestPreviewUrl] = useState("");

  useEffect(() => {
    if (bs.instantLiveVolume !== undefined) {
      setLiveVolume(Number(bs.instantLiveVolume));
    }
  }, [bs.instantLiveVolume]);

  // Emergency Alert Controls
  const [emTitle, setEmTitle] = useState("");
  const [emText, setEmText] = useState(bs.emergencyText || bs.emergencyTitle || "");
  const [emBg, setEmBg] = useState(bs.emergencyBg || "#dc2626");
  const [emQrUrl, setEmQrUrl] = useState(bs.emergencyQrUrl || "");
  const [emSpeed, setEmSpeed] = useState(bs.emergencySpeed || "MEDIUM");
  const [emSiren, setEmSiren] = useState(Boolean(bs.emergencySiren));

  // Any Device & Screen Broadcast
  const [anyDeviceType, setAnyDeviceType] = useState("Smart TV / Android TV / Fire TV");
  const [anyStreamType, setAnyStreamType] = useState("JioTV / IPTV Stream (.m3u8 / .mp4)");
  const [anyStreamUrl, setAnyStreamUrl] = useState("");
  const [anyStreamTitle, setAnyStreamTitle] = useState("");
  const [anyOverlayTicker, setAnyOverlayTicker] = useState("");

  // Social Channels Syndicate
  const [chPlatform, setChPlatform] = useState("YouTube Channel / Live");
  const [chName, setChName] = useState("");
  const [chHandle, setChHandle] = useState("");
  const [chFollowers, setChFollowers] = useState("");
  const [chWebhook, setChWebhook] = useState("");
  const [syndicateChannelId, setSyndicateChannelId] = useState("");
  const [syndicateAdId, setSyndicateAdId] = useState("");
  const [syndicateCaption, setSyndicateCaption] = useState("");

  async function saveLiveVolumeOnly(vol) {
    const cleanVol = Math.max(0, Math.min(100, Number(vol)));
    setLiveVolume(cleanVol);
    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify({ instantLiveVolume: cleanVol })
    });
    setVolSavedMsg(`✅ Live Volume ${cleanVol}% సేవ్ అయింది! 5 సెకండ్లలోపు అన్ని టీవీలలో అప్‌డేట్ అవుతుంది.`);
    setTimeout(() => setVolSavedMsg(""), 4000);
    await reload();
  }

  async function startInstantLive() {
    if (liveMode === "URL" && !liveUrl.trim()) return alert("Live Stream URL ఇవ్వండి.");
    if (liveMode === "SAVED_AD" && !liveAdId) return alert("ఒక Saved Ad ఎంచుకోండి.");
    await api("/instant-live", {
      method: "POST",
      body: JSON.stringify({
        active: true,
        title: liveTitle.trim() || "INSTANT LIVE STREAM",
        url: liveMode === "URL" ? liveUrl.trim() : "",
        adId: liveMode === "SAVED_AD" ? liveAdId : "",
        target: liveTarget,
        screenIds: selectedScreenIds,
        durationMinutes: Number(durationMinutes) || 0,
        liveVolume: Number(liveVolume),
        isPiPMode,
        fallbackPlaylistId
      })
    });
    alert(`🔴 Instant Live ప్రారంభమైంది (Volume: ${liveVolume}%)!`);
    await reload();
  }

  async function stopInstantLive() {
    await api("/instant-live", { method: "POST", body: JSON.stringify({ active: false }) });
    alert("⏹️ లైవ్ ఆపివేయబడింది! అన్ని టీవీలలో తిరిగి రెగ్యులర్ యాడ్స్ ప్లే అవుతాయి.");
    await reload();
  }

  async function saveLivePreset() {
    if (!liveUrl.trim()) return alert("సేవ్ చేయడానికి ముందు Live URL ఇవ్వండి.");
    const next = [
      ...presets,
      {
        id: `lp_${Date.now()}`,
        title: liveTitle.trim() || "Saved Live Channel",
        url: liveUrl.trim(),
        volume: Number(liveVolume),
        createdAt: new Date().toISOString()
      }
    ];
    await api("/livePresets", { method: "PUT", body: JSON.stringify(next) });
    alert("✅ Live Stream Link సేవ్ చేయబడింది!");
    await reload();
  }

  async function deleteLivePreset(id) {
    if (!confirm("ఈ Saved Live Link ను తొలగించాలా?")) return;
    await api("/livePresets", { method: "PUT", body: JSON.stringify(presets.filter(p => p.id !== id)) });
    await reload();
  }

  async function startEmergencyBanner() {
    if (!emText.trim()) return alert("Emergency Alert టెక్స్ట్ ఇవ్వండి.");
    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify({
        emergencyActive: true,
        emergencyTitle: emText.trim(),
        emergencyText: emText.trim(),
        emergencyBg: emBg,
        emergencyQrUrl: emQrUrl.trim(),
        emergencySpeed: emSpeed,
        emergencySiren: emSiren
      })
    });
    alert("🚨 అన్ని టీవీలలో Emergency Banner లైవ్ అయింది!");
    await reload();
  }

  async function stopEmergencyBanner() {
    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify({ emergencyActive: false })
    });
    alert("✅ Emergency Banner ఆపివేయబడింది.");
    await reload();
  }

  async function saveEmergencyTemplate() {
    if (!emText.trim()) return alert("టెంప్లేట్ సేవ్ చేయడానికి అలర్ట్ టెక్స్ట్ ఇవ్వండి.");
    const next = [
      ...emTemplates,
      {
        id: `emt_${Date.now()}`,
        name: emTitle.trim() || "Emergency Alert",
        text: emText.trim(),
        bg: emBg,
        qrUrl: emQrUrl.trim()
      }
    ];
    await api("/emergencyTemplates", { method: "PUT", body: JSON.stringify(next) });
    setEmTitle("");
    alert("✅ Alert Template సేవ్ అయింది!");
    await reload();
  }

  async function deleteEmergencyTemplate(id) {
    if (!confirm("ఈ Alert Template ను తొలగించాలా?")) return;
    await api("/emergencyTemplates", { method: "PUT", body: JSON.stringify(emTemplates.filter(t => t.id !== id)) });
    await reload();
  }

  async function pushAnyDeviceBroadcast() {
    if (!anyStreamUrl.trim()) return alert("Stream / Player URL ఇవ్వండి.");
    await api("/broadcast-dth-led", {
      method: "POST",
      body: JSON.stringify({
        title: anyStreamTitle.trim() || `${anyDeviceType} Live`,
        streamUrl: anyStreamUrl.trim(),
        channelType: anyStreamType,
        target: "ALL",
        tickerOverride: anyOverlayTicker.trim()
      })
    });
    alert("📡 అన్ని డివైజ్‌లకు స్ట్రీమ్ పుష్ చేయబడింది!");
    await reload();
  }

  async function addSocialChannel() {
    if (!chName.trim()) return alert("Page / Channel పేరు ఇవ్వండి.");
    const next = [
      ...socialChannels,
      {
        id: `sc_${Date.now()}`,
        platform: chPlatform,
        name: chName.trim(),
        handle: chHandle.trim(),
        followers: Number(chFollowers) || 0,
        webhookUrl: chWebhook.trim()
      }
    ];
    await api("/socialChannels", { method: "PUT", body: JSON.stringify(next) });
    setChName("");
    setChHandle("");
    setChFollowers("");
    setChWebhook("");
    alert("✅ Social Page / Channel జత చేయబడింది!");
    await reload();
  }

  async function deleteSocialChannel(id) {
    if (!confirm("ఈ Social Channel ను తొలగించాలా?")) return;
    await api("/socialChannels", { method: "PUT", body: JSON.stringify(socialChannels.filter(c => c.id !== id)) });
    await reload();
  }

  async function pushToSocialPage() {
    if (!syndicateChannelId || !syndicateAdId) return alert("Social Channel మరియు Ad ఎంచుకోండి.");
    const res = await api("/social-syndicate", {
      method: "POST",
      body: JSON.stringify({
        channelId: syndicateChannelId,
        adId: syndicateAdId,
        customCaption: syndicateCaption
      })
    });
    alert(`✅ "${res.mediaTitle}" → "${res.channel?.name}" కి పంపబడింది!`);
    await reload();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <h2 style={{ margin: 0, fontSize: "20px", color: "#0f172a" }}>
        🔴 Instant Live, Emergency, Any-Device & Social Pages Broadcast
      </h2>

      {/* 1. INSTANT LIVE & STOP LIVE (DEFAULT 5% VOLUME + SAVE / MUTE / 5% DEFAULT) */}
      <div style={{ background: "#fff", border: "2px solid #fca5a5", borderRadius: "12px", padding: "18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
          <h3 style={{ margin: 0, color: "#b91c1c", fontSize: "16px" }}>
            📡 INSTANT LIVE & STOP LIVE (తక్షణ లైవ్ ప్రసారం + ఆటో-రిటర్న్ టైమర్ + PiP)
          </h3>
          {bs.instantLiveActive && (
            <span style={{ background: "#dc2626", color: "#fff", padding: "4px 12px", borderRadius: "20px", fontSize: "12px", fontWeight: "bold" }}>
              🔴 LIVE ACTIVE ON TVs
            </span>
          )}
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}>
          <button
            type="button"
            onClick={() => setLiveMode("URL")}
            style={{ padding: "8px 14px", borderRadius: "8px", border: "none", fontWeight: "bold", fontSize: "12px", cursor: "pointer", background: liveMode === "URL" ? "#dc2626" : "#f1f5f9", color: liveMode === "URL" ? "#fff" : "#334155" }}
          >
            🔗 Social Media / Live Stream Link (.m3u8 / YouTube / FB / Insta)
          </button>
          <button
            type="button"
            onClick={() => setLiveMode("SAVED_AD")}
            style={{ padding: "8px 14px", borderRadius: "8px", border: "none", fontWeight: "bold", fontSize: "12px", cursor: "pointer", background: liveMode === "SAVED_AD" ? "#dc2626" : "#fef2f2", color: liveMode === "SAVED_AD" ? "#fff" : "#b91c1c" }}
          >
            🎬 Saved Ad / Social Link ఎంచుకోండి
          </button>
          {liveUrl && (
            <button
              type="button"
              onClick={() => setTestPreviewUrl(testPreviewUrl ? "" : liveUrl)}
              style={{ padding: "8px 14px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "#f8fafc", color: "#15803d", fontWeight: "bold", fontSize: "12px", cursor: "pointer" }}
            >
              🧪 {testPreviewUrl ? "Close Preview" : "Test Stream Link"}
            </button>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px", marginBottom: "12px" }}>
          <input
            type="text"
            value={liveTitle}
            onChange={e => setLiveTitle(e.target.value)}
            placeholder="Live Title (ఉదా: Telugu Focus TV Live)"
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
          />
          {liveMode === "URL" ? (
            <input
              type="text"
              value={liveUrl}
              onChange={e => setLiveUrl(e.target.value)}
              placeholder="YouTube Live / FB / Insta / .m3u8 Link"
              style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
            />
          ) : (
            <select
              value={liveAdId}
              onChange={e => setLiveAdId(e.target.value)}
              style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
            >
              <option value="">-- Select Saved Ad / Social Link --</option>
              {ads.map(a => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          )}
          <select
            value={liveTarget}
            onChange={e => setLiveTarget(e.target.value)}
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
          >
            <option value="ALL">📡 All TVs ({screens.length} Screens)</option>
            <option value="SELECTED">📺 Selected TVs Only</option>
          </select>
        </div>

        {liveTarget === "SELECTED" && (
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", background: "#f8fafc", padding: "10px", borderRadius: "8px", marginBottom: "12px", border: "1px solid #e2e8f0" }}>
            {screens.map(sc => (
              <label key={sc.id} style={{ fontSize: "12px", fontWeight: "bold", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                <input
                  type="checkbox"
                  checked={selectedScreenIds.includes(sc.id)}
                  onChange={e => {
                    setSelectedScreenIds(curr =>
                      e.target.checked ? [...curr, sc.id] : curr.filter(id => id !== sc.id)
                    );
                  }}
                />
                <span>{sc.name}</span>
              </label>
            ))}
          </div>
        )}

        {/* Auto-Revert Timer, Fallback Playlist, Live Volume (Default 5% + Save / Mute / 5% Default), PiP */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px", alignItems: "center", background: "#f8fafc", padding: "12px", borderRadius: "8px", border: "1px solid #e2e8f0", marginBottom: "14px" }}>
          <div>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "bold", color: "#b91c1c", marginBottom: "4px" }}>
              ⏱ Auto-Revert Timer (నిమిషాలు - 0 = Manual Stop)
            </label>
            <input
              type="number"
              min="0"
              value={durationMinutes}
              onChange={e => setDurationMinutes(e.target.value)}
              style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "bold", color: "#1d4ed8", marginBottom: "4px" }}>
              🔄 Fallback Playlist (లింక్ ఆగితే బ్యాకప్)
            </label>
            <select
              value={fallbackPlaylistId}
              onChange={e => setFallbackPlaylistId(e.target.value)}
              style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
            >
              <option value="">Default Screen Playlist</option>
              {playlists.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* LIVE VOLUME SLIDER (DEFAULT 5% + SAVE / MUTE / 5% DEFAULT BUTTONS) */}
          <div style={{ background: "#fff", padding: "8px 10px", borderRadius: "8px", border: "1px solid #cbd5e1" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "bold", color: "#b91c1c", marginBottom: "4px" }}>
              <span>🔊 Live Volume (Default 5%):</span>
              <span style={{ color: "#2563eb" }}>{liveVolume}%</span>
            </div>
            <div style={{ display: "flex", gap: "5px", alignItems: "center", flexWrap: "wrap" }}>
              <input
                type="range"
                min="0"
                max="100"
                value={liveVolume}
                onChange={e => setLiveVolume(Number(e.target.value))}
                style={{ flex: 1, minWidth: "90px", cursor: "pointer" }}
              />
              <button
                type="button"
                onClick={() => saveLiveVolumeOnly(liveVolume)}
                style={{ padding: "4px 8px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "4px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}
              >
                💾 Save {liveVolume}%
              </button>
              <button
                type="button"
                onClick={() => saveLiveVolumeOnly(0)}
                style={{ padding: "4px 7px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}
              >
                Mute
              </button>
              <button
                type="button"
                onClick={() => saveLiveVolumeOnly(5)}
                style={{ padding: "4px 7px", background: "#dcfce7", color: "#15803d", border: "none", borderRadius: "4px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}
              >
                5% Default
              </button>
            </div>
            {volSavedMsg && <div style={{ fontSize: "10px", color: "#15803d", fontWeight: "bold", marginTop: "4px" }}>{volSavedMsg}</div>}
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}>
            <input type="checkbox" checked={isPiPMode} onChange={e => setIsPiPMode(e.target.checked)} />
            <span>📺 PiP Split-Screen Mode</span>
          </label>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={startInstantLive}
            style={{ padding: "10px 18px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}
          >
            🔴 Go Instant Live Now
          </button>
          <button
            type="button"
            onClick={stopInstantLive}
            style={{ padding: "10px 18px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}
          >
            ⏹ Stop Live (Resume Ads)
          </button>
          <button
            type="button"
            onClick={saveLivePreset}
            style={{ padding: "10px 18px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}
          >
            + Add to Saved Live Links
          </button>
        </div>

        {presets.length > 0 && (
          <div style={{ marginTop: "14px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {presets.map(pr => (
              <div key={pr.id} style={{ background: "#f1f5f9", padding: "6px 10px", borderRadius: "8px", border: "1px solid #cbd5e1", display: "flex", alignItems: "center", gap: "8px", fontSize: "12px" }}>
                <b>{pr.title}</b>
                <button
                  type="button"
                  onClick={() => { setLiveTitle(pr.title); setLiveUrl(pr.url); if (pr.volume !== undefined) setLiveVolume(Number(pr.volume)); }}
                  style={{ padding: "2px 8px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}
                >
                  Load
                </button>
                <button
                  type="button"
                  onClick={() => deleteLivePreset(pr.id)}
                  style={{ padding: "2px 6px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. EMERGENCY TEXT BANNER, SAVED TEMPLATES & QR CODE ALERT */}
      <div style={{ background: "#fff", border: "2px solid #fdba74", borderRadius: "12px", padding: "18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
          <h3 style={{ margin: 0, color: "#c2410c", fontSize: "16px" }}>
            🚨 Emergency Text Banner, Saved Templates & QR Code Alert
          </h3>
          {bs.emergencyActive && (
            <span style={{ background: "#ea580c", color: "#fff", padding: "4px 12px", borderRadius: "20px", fontSize: "11px", fontWeight: "bold" }}>
              🚨 ALERT ACTIVE ON TVs
            </span>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px", marginBottom: "12px" }}>
          <input
            type="text"
            value={emTitle}
            onChange={e => setEmTitle(e.target.value)}
            placeholder="Template Name (ఉదా: Mega Sale / Breaking)"
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
          />
          <input
            type="text"
            value={emText}
            onChange={e => setEmText(e.target.value)}
            placeholder="అలర్ట్ మెసేజ్: బంపర్ ఆఫర్! ఈ రోజు మాత్రమే 70% తగ్గింపు..."
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
          />
          <input
            type="text"
            value={emQrUrl}
            onChange={e => setEmQrUrl(e.target.value)}
            placeholder="QR Code Link (Optional - స్క్రీన్ మూలలో QR కోడ్)"
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
          />
        </div>

        <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center", marginBottom: "14px", fontSize: "13px" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span>Banner Color:</span>
            <input type="color" value={emBg} onChange={e => setEmBg(e.target.value)} />
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span>Scroll Speed:</span>
            <select value={emSpeed} onChange={e => setEmSpeed(e.target.value)} style={{ padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="SLOW">Slow</option>
              <option value="MEDIUM">Medium</option>
              <option value="FAST">Fast</option>
            </select>
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
            <input type="checkbox" checked={emSiren} onChange={e => setEmSiren(e.target.checked)} />
            <span>🔔 Play Alert Chime / Beep on TV</span>
          </label>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={startEmergencyBanner}
            style={{ padding: "10px 18px", background: "#ea580c", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}
          >
            🚨 Start Text Alert
          </button>
          <button
            type="button"
            onClick={stopEmergencyBanner}
            style={{ padding: "10px 18px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}
          >
            ⏹ Stop Alert
          </button>
          <button
            type="button"
            onClick={saveEmergencyTemplate}
            style={{ padding: "10px 18px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}
          >
            + Add Alert Template
          </button>
        </div>

        {emTemplates.length > 0 && (
          <div style={{ marginTop: "12px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {emTemplates.map(t => (
              <div key={t.id} style={{ background: "#fff7ed", border: "1px solid #fed7aa", padding: "6px 10px", borderRadius: "8px", fontSize: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <b>{t.name}:</b> <span>{t.text}</span>
                <button type="button" onClick={() => { setEmText(t.text); setEmBg(t.bg || "#dc2626"); }} style={{ padding: "2px 8px", background: "#ea580c", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>Use</button>
                <button type="button" onClick={() => deleteEmergencyTemplate(t.id)} style={{ padding: "2px 6px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>✕</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. ANY DEVICE & SCREEN BROADCAST */}
      <div style={{ background: "#fff", border: "2px solid #93c5fd", borderRadius: "12px", padding: "18px" }}>
        <h3 style={{ margin: "0 0 12px", color: "#1e3a8a", fontSize: "16px" }}>
          📺 Any Device & Screen Broadcast (All TV Models, LED Walls, Theaters, DTH & Set-Top Box)
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px", marginBottom: "10px" }}>
          <select value={anyDeviceType} onChange={e => setAnyDeviceType(e.target.value)} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}>
            <option>Any Smart TV / Android TV / Fire TV Stick</option>
            <option>Outdoor LED Wall / Giant Display</option>
            <option>Theater Screen / Projector</option>
            <option>DTH / Set-Top Box Overlay</option>
          </select>
          <select value={anyStreamType} onChange={e => setAnyStreamType(e.target.value)} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}>
            <option>JioTV / IPTV Stream (.m3u8 / .mp4)</option>
            <option>YouTube Live / Video URL</option>
            <option>TFT Ads Playlist Feed</option>
          </select>
          <input
            type="text"
            value={anyStreamTitle}
            onChange={e => setAnyStreamTitle(e.target.value)}
            placeholder="Broadcast Title (ఉదా: Theater Lobby Ads)"
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
          />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px", marginBottom: "12px" }}>
          <input
            type="text"
            value={anyStreamUrl}
            onChange={e => setAnyStreamUrl(e.target.value)}
            placeholder={`${getServerOrigin()}/player లేదా https://...m3u8 / YouTube URL`}
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
          />
          <input
            type="text"
            value={anyOverlayTicker}
            onChange={e => setAnyOverlayTicker(e.target.value)}
            placeholder="Overlay Ticker Banner (Optional)"
            style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13px" }}
          />
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button type="button" onClick={pushAnyDeviceBroadcast} style={{ padding: "10px 18px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}>
            📡 Push to Device / Screen Feed
          </button>
          <button type="button" onClick={() => window.open(`${getServerOrigin()}/player`, "_blank", "noopener,noreferrer")} style={{ padding: "10px 18px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}>
            🌐 Open Universal Browser Player
          </button>
        </div>
      </div>

      {/* 4. SOCIAL PAGES / CHANNELS SYNDICATION */}
      <div style={{ background: "#fff", border: "1px solid #cbd5e1", borderRadius: "12px", padding: "18px" }}>
        <h3 style={{ margin: "0 0 12px", color: "#0f172a", fontSize: "16px" }}>
          📱 Social Pages, Groups & Channels Broadcast ({socialChannels.length})
        </h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "8px", marginBottom: "12px" }}>
          <select value={chPlatform} onChange={e => setChPlatform(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <option>YouTube Channel / Live</option>
            <option>Facebook Page / Group</option>
            <option>Instagram Page</option>
            <option>WhatsApp Channel</option>
            <option>Telegram Channel</option>
          </select>
          <input type="text" value={chName} onChange={e => setChName(e.target.value)} placeholder="Page / Channel Name" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          <input type="text" value={chHandle} onChange={e => setChHandle(e.target.value)} placeholder="@handle or Link" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          <input type="text" value={chWebhook} onChange={e => setChWebhook(e.target.value)} placeholder="Webhook URL (Optional)" style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
          <button type="button" onClick={addSocialChannel} style={{ padding: "8px 14px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            + Add Channel
          </button>
        </div>

        {socialChannels.length > 0 && (
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center", background: "#f8fafc", padding: "10px", borderRadius: "8px" }}>
            <select value={syndicateChannelId} onChange={e => setSyndicateChannelId(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="">-- Select Channel --</option>
              {socialChannels.map(c => <option key={c.id} value={c.id}>{c.name} ({c.platform})</option>)}
            </select>
            <select value={syndicateAdId} onChange={e => setSyndicateAdId(e.target.value)} style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="">-- Select Ad to Push --</option>
              {ads.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <input type="text" value={syndicateCaption} onChange={e => setSyndicateCaption(e.target.value)} placeholder="Caption..." style={{ padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", flex: 1 }} />
            <button type="button" onClick={pushToSocialPage} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
              🚀 Push Now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}