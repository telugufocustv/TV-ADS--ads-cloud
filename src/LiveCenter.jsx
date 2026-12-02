import { useState } from "react";

export default function LiveCenter({ data, reload, api, getServerOrigin }) {
  const bs = data.brandSettings || {};
  const isInstantLiveOn = Boolean(bs.instantLiveActive);
  const screens = data.screens || [];
  const areas = data.areas || [];
  const ads = data.ads || [];
  const playlists = data.playlists || [];
  const uniqueGroups = [...new Set(screens.map(s => s.groupTag).filter(Boolean))];

  // 1. Instant Live & Saved Live Presets State
  const [liveModeSource, setLiveModeSource] = useState("url");
  const [editingPresetId, setEditingPresetId] = useState(null);
  const [liveTitle, setLiveTitle] = useState(bs.instantLiveTitle || "");
  const [liveUrl, setLiveUrl] = useState(bs.instantLiveUrl || "");
  const [liveAdId, setLiveAdId] = useState("");
  const [liveTarget, setLiveTarget] = useState(bs.instantLiveTarget || "ALL");
  const [liveSelectedScreens, setLiveSelectedScreens] = useState(bs.instantLiveScreenIds || []);
  const [durationMinutes, setDurationMinutes] = useState(bs.instantLiveDurationMinutes || 0);
  const [liveVolume, setLiveVolume] = useState(bs.instantLiveVolume ?? 85);
  const [isPiPMode, setIsPiPMode] = useState(Boolean(bs.instantLivePiP));
  const [fallbackPlaylistId, setFallbackPlaylistId] = useState(bs.instantLiveFallbackPlaylistId || "");
  const [showLiveTestPreview, setShowLiveTestPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  // 2. Emergency Alert Banner & Templates State
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [templateName, setTemplateName] = useState("");
  const [emergencyText, setEmergencyText] = useState(bs.emergencyTitle || "");
  const [emergencyBg, setEmergencyBg] = useState(bs.emergencyBg || "#dc2626");
  const [emergencyQrUrl, setEmergencyQrUrl] = useState(bs.emergencyQrUrl || "");
  const [emergencySpeed, setEmergencySpeed] = useState(bs.emergencySpeed || "MEDIUM");
  const [emergencySiren, setEmergencySiren] = useState(Boolean(bs.emergencySiren));

  // 3. Universal Any-Device & LED / DTH / Theater / Set-Top Box State
  const [deviceCategory, setDeviceCategory] = useState("All TVs / Android TV / Fire TV");
  const [dthPlatform, setDthPlatform] = useState("JioTV / IPTV Live (.m3u8)");
  const [channelName, setChannelName] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [target, setTarget] = useState("ALL");
  const [selectedScreens, setSelectedScreens] = useState([]);
  const [tickerBanner, setTickerBanner] = useState("");

  // 4. High-Follower Popular Social Pages / Groups / Channels (No Player App Required)
  const socialChannels = data.socialChannels || [];
  const [openChModal, setOpenChModal] = useState(false);
  const [editChId, setEditChId] = useState(null);
  const [chForm, setChForm] = useState({
    name: "",
    platform: "Facebook Page / Group",
    followers: "100000",
    pageUrl: "",
    webhookUrl: "",
    defaultCaption: ""
  });
  const [syndicateAdId, setSyndicateAdId] = useState("");
  const [syndicateCaption, setSyndicateCaption] = useState("");

  // 5. Playlist Broadcast & Screen Monitor Filter
  const [selectedPlaylistId, setSelectedPlaylistId] = useState("");
  const [groupTag, setGroupTag] = useState("");
  const [screenFilter, setScreenFilter] = useState("ALL");

  const livePresets = data.livePresets || [];
  const emergencyTemplates = data.emergencyTemplates || [];
  const broadcastLogs = data.broadcastLogs || [];

  // ================= LIVE STREAM HANDLERS =================
  async function startInstantLive(overridePreset = null) {
    setBusy(true);
    try {
      const payload = overridePreset
        ? {
            active: true,
            title: overridePreset.title,
            url: overridePreset.url,
            target: overridePreset.target || "ALL",
            screenIds: overridePreset.screenIds || [],
            durationMinutes: overridePreset.durationMinutes || 0,
            liveVolume: overridePreset.liveVolume ?? 85,
            isPiPMode: Boolean(overridePreset.isPiPMode),
            fallbackPlaylistId: overridePreset.fallbackPlaylistId || ""
          }
        : {
            active: true,
            title: liveTitle.trim() || "INSTANT LIVE STREAM",
            url: liveModeSource === "url" ? liveUrl.trim() : "",
            adId: liveModeSource === "ad" ? liveAdId : "",
            target: liveTarget,
            screenIds: liveSelectedScreens,
            durationMinutes: Number(durationMinutes) || 0,
            liveVolume: Number(liveVolume),
            isPiPMode: Boolean(isPiPMode),
            fallbackPlaylistId
          };

      await api("/instant-live", { method: "POST", body: JSON.stringify(payload) });
      alert("🔴 లైవ్ ప్రసారం ప్రారంభమైంది! ఎంచుకున్న టీవీలలో వెంటనే లైవ్ ప్లే అవుతోంది.");
      await reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function stopInstantLive() {
    setBusy(true);
    try {
      await api("/instant-live", { method: "POST", body: JSON.stringify({ active: false }) });
      setShowLiveTestPreview(false);
      alert("⏹️ లైవ్ ఆపివేయబడింది! అన్ని టీవీలలో తిరిగి సాధారణ ప్లేలిస్ట్ ప్రారంభమైంది.");
      await reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveLivePreset() {
    let finalUrl = liveUrl.trim();
    let finalTitle = liveTitle.trim();
    if (liveModeSource === "ad" && liveAdId) {
      const ad = ads.find(a => String(a.id) === String(liveAdId));
      if (ad) {
        finalUrl = ad.fileUrl;
        if (!finalTitle) finalTitle = ad.name;
      }
    }
    if (!finalTitle || !finalUrl) return alert("దయచేసి Live Title మరియు Stream URL ఇవ్వండి.");

    const presetObj = {
      id: editingPresetId || `lp_${Date.now()}`,
      title: finalTitle,
      url: finalUrl,
      target: liveTarget,
      screenIds: liveSelectedScreens,
      durationMinutes: Number(durationMinutes) || 0,
      liveVolume: Number(liveVolume),
      isPiPMode: Boolean(isPiPMode),
      fallbackPlaylistId
    };

    const next = editingPresetId
      ? livePresets.map(p => (p.id === editingPresetId ? presetObj : p))
      : [...livePresets, presetObj];

    await api("/livePresets", { method: "PUT", body: JSON.stringify(next) });
    setEditingPresetId(null);
    alert(editingPresetId ? "✏️ లైవ్ ప్రీసెట్ అప్‌డేట్ అయింది!" : "💾 కొత్త లైవ్ ప్రీసెట్ సేవ్ అయింది!");
    await reload();
  }

  function editLivePreset(p) {
    setEditingPresetId(p.id);
    setLiveModeSource("url");
    setLiveTitle(p.title || "");
    setLiveUrl(p.url || "");
    setLiveTarget(p.target || "ALL");
    setLiveSelectedScreens(p.screenIds || []);
    setDurationMinutes(p.durationMinutes || 0);
    setLiveVolume(p.liveVolume ?? 85);
    setIsPiPMode(Boolean(p.isPiPMode));
    setFallbackPlaylistId(p.fallbackPlaylistId || "");
  }

  async function deleteLivePreset(id) {
    if (!confirm("ఈ సేవ్ చేసిన లైవ్ లింక్‌ను తొలగించాలా?")) return;
    await api("/livePresets", { method: "PUT", body: JSON.stringify(livePresets.filter(p => p.id !== id)) });
    if (editingPresetId === id) setEditingPresetId(null);
    await reload();
  }

  // ================= EMERGENCY ALERT HANDLERS =================
  async function toggleEmergency(active, overrideTpl = null) {
    const textToUse = overrideTpl ? overrideTpl.messageText : emergencyText.trim();
    const bgToUse = overrideTpl ? overrideTpl.bgColor : emergencyBg;
    const qrToUse = overrideTpl ? overrideTpl.qrUrl : emergencyQrUrl.trim();
    const speedToUse = overrideTpl ? overrideTpl.speed : emergencySpeed;
    const sirenToUse = overrideTpl ? overrideTpl.siren : emergencySiren;

    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify({
        emergencyActive: active,
        emergencyTitle: textToUse || "BREAKING ALERT",
        emergencyText: textToUse || "BREAKING ALERT",
        emergencyBg: bgToUse,
        emergencyQrUrl: qrToUse,
        emergencySpeed: speedToUse,
        emergencySiren: sirenToUse
      })
    });

    const nextLogs = [
      {
        id: `log_${Date.now()}`,
        actionType: active ? "ALERT_STARTED" : "ALERT_STOPPED",
        title: textToUse || "Emergency Text Alert",
        target: "ALL",
        time: new Date().toISOString()
      },
      ...broadcastLogs
    ].slice(0, 300);
    await api("/broadcastLogs", { method: "PUT", body: JSON.stringify(nextLogs) });

    alert(active ? "🚨 ఎమర్జెన్సీ అలర్ట్ అన్ని టీవీలలో మొదలైంది!" : "⏹️ ఎమర్జెన్సీ అలర్ట్ ఆపివేయబడింది.");
    await reload();
  }

  async function saveEmergencyTemplate() {
    if (!emergencyText.trim()) return alert("ఎమర్జెన్సీ అలర్ట్ టెక్స్ట్ ఇవ్వండి.");
    const tpl = {
      id: editingTemplateId || `et_${Date.now()}`,
      templateName: templateName.trim() || emergencyText.trim().slice(0, 22),
      messageText: emergencyText.trim(),
      bgColor: emergencyBg,
      qrUrl: emergencyQrUrl.trim(),
      speed: emergencySpeed,
      siren: emergencySiren
    };
    const next = editingTemplateId
      ? emergencyTemplates.map(t => (t.id === editingTemplateId ? tpl : t))
      : [...emergencyTemplates, tpl];

    await api("/emergencyTemplates", { method: "PUT", body: JSON.stringify(next) });
    setEditingTemplateId(null);
    setTemplateName("");
    alert(editingTemplateId ? "✏️ అలర్ట్ టెంప్లేట్ అప్‌డేట్ అయింది!" : "➕ కొత్త అలర్ట్ టెంప్లేట్ సేవ్ అయింది!");
    await reload();
  }

  function editEmergencyTemplate(t) {
    setEditingTemplateId(t.id);
    setTemplateName(t.templateName || "");
    setEmergencyText(t.messageText || "");
    setEmergencyBg(t.bgColor || "#dc2626");
    setEmergencyQrUrl(t.qrUrl || "");
    setEmergencySpeed(t.speed || "MEDIUM");
    setEmergencySiren(Boolean(t.siren));
  }

  async function deleteEmergencyTemplate(id) {
    if (!confirm("ఈ అలర్ట్ టెంప్లేట్‌ను తొలగించాలా?")) return;
    await api("/emergencyTemplates", { method: "PUT", body: JSON.stringify(emergencyTemplates.filter(t => t.id !== id)) });
    if (editingTemplateId === id) setEditingTemplateId(null);
    await reload();
  }

  // ================= UNIVERSAL DEVICE & DTH / LED HANDLERS =================
  async function launchDthOrLedStream() {
    if (!streamUrl.trim()) return alert("Stream Link (.m3u8 / YouTube Live / Web / Player URL) ఇవ్వండి.");
    setBusy(true);
    try {
      await api("/broadcast-dth-led", {
        method: "POST",
        body: JSON.stringify({
          title: channelName.trim() || `${deviceCategory} • ${dthPlatform}`,
          streamUrl: streamUrl.trim(),
          channelType: `${deviceCategory} (${dthPlatform})`,
          target,
          screenIds: selectedScreens,
          tickerOverride: tickerBanner.trim()
        })
      });
      alert(`📡 "${channelName.trim() || dthPlatform}" ప్రసారం ఎంచుకున్న డివైజ్‌లు / స్క్రీన్‌లలో ప్రారంభమైంది!`);
      await reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  // ================= HIGH-FOLLOWER SOCIAL PAGES / GROUPS (NO PLAYER APP) =================
  function openNewSocialChannel() {
    setEditChId(null);
    setChForm({ name: "", platform: "Facebook Page / Group", followers: "100000", pageUrl: "", webhookUrl: "", defaultCaption: "" });
    setOpenChModal(true);
  }

  function openEditSocialChannel(ch) {
    setEditChId(ch.id);
    setChForm({
      name: ch.name || "",
      platform: ch.platform || "Facebook Page / Group",
      followers: String(ch.followers || "100000"),
      pageUrl: ch.pageUrl || "",
      webhookUrl: ch.webhookUrl || "",
      defaultCaption: ch.defaultCaption || ""
    });
    setOpenChModal(true);
  }

  async function saveSocialChannel() {
    if (!chForm.name.trim()) return alert("Page / Group / Channel పేరు ఇవ్వండి.");
    const payload = {
      name: chForm.name.trim(),
      platform: chForm.platform,
      followers: Number(chForm.followers) || 0,
      pageUrl: chForm.pageUrl.trim(),
      webhookUrl: chForm.webhookUrl.trim(),
      defaultCaption: chForm.defaultCaption.trim()
    };
    const next = editChId
      ? socialChannels.map(c => (c.id === editChId ? { ...c, ...payload } : c))
      : [...socialChannels, { id: `socch_${Date.now()}`, ...payload, pushCount: 0, createdAt: new Date().toISOString() }];
    await api("/socialChannels", { method: "PUT", body: JSON.stringify(next) });
    setOpenChModal(false);
    await reload();
  }

  async function deleteSocialChannel(id) {
    if (!confirm("ఈ Social Page / Group ను తొలగించాలా?")) return;
    await api("/socialChannels", { method: "PUT", body: JSON.stringify(socialChannels.filter(c => c.id !== id)) });
    await reload();
  }

  async function pushAdToSocialChannel(ch) {
    const chosenAdId = syndicateAdId || ads[0]?.id || "";
    const chosenAd = ads.find(a => String(a.id) === String(chosenAdId));
    const captionText = (syndicateCaption || ch.defaultCaption || `${chosenAd?.name || "Featured Ad"} — ${ch.name}`).trim();

    const res = await api("/social-syndicate", {
      method: "POST",
      body: JSON.stringify({
        channelId: ch.id,
        adId: chosenAdId,
        customCaption: captionText
      })
    });

    try {
      await navigator.clipboard.writeText(`${captionText}${res.mediaUrl ? `
${res.mediaUrl}` : ""}`);
    } catch {}

    if (ch.pageUrl && /^https?:\/\//i.test(ch.pageUrl)) {
      window.open(ch.pageUrl, "_blank", "noopener,noreferrer");
    }

    alert(
      `✅ "${res.mediaTitle}" → "${ch.name}" (${Number(ch.followers || 0).toLocaleString()} followers) కు పంపబడింది!
` +
      `📋 Caption & Link క్లిప్‌బోర్డ్‌లో కాపీ అయింది; పేజీ/గ్రూప్ ఓపెన్ అయింది.`
    );
    await reload();
  }

  // ================= PLAYLIST & REMOTE SCREEN COMMANDS =================
  async function pushToTVs() {
    if (!selectedPlaylistId) return alert("ముందుగా ఒక Playlist ఎంచుకోండి.");
    setBusy(true);
    try {
      const res = await api("/broadcast-all", { method: "POST", body: JSON.stringify({ playlistId: selectedPlaylistId, groupTag }) });
      alert(`విజయవంతం! ${res.count} టీవీలకు ఒకేసారి ప్లేలిస్ట్ అప్‌డేట్ వెళ్లింది.`);
      await reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendScreenCommand(screen, cmd) {
    if (!confirm(`"${screen.name}" టీవీకి ${cmd} కమాండ్ పంపాలా?`)) return;
    await api(`/screens/${screen.id}/command`, { method: "POST", body: JSON.stringify({ command: cmd }) });
    alert(`✅ "${screen.name}" టీవీకి ${cmd} ఆదేశం పంపబడింది!`);
    await reload();
  }

  async function changeSingleScreenPlaylist(screenId, newPlaylistId) {
    const nextScreens = screens.map(sc =>
      String(sc.id) === String(screenId) ? { ...sc, playlistId: newPlaylistId || null } : sc
    );
    await api("/screens", { method: "PUT", body: JSON.stringify(nextScreens) });
    await reload();
  }

  async function clearBroadcastLogs() {
    if (!confirm("బ్రాడ్‌కాస్ట్ హిస్టరీ లాగ్స్ అన్నీ క్లియర్ చేయాలా?")) return;
    await api("/broadcastLogs", { method: "PUT", body: JSON.stringify([]) });
    await reload();
  }

  const filteredScreens = screens.filter(sc => {
    if (screenFilter === "ALL") return true;
    if (screenFilter === "ONLINE") return sc.status === "online";
    if (screenFilter === "OFFLINE") return sc.status !== "online";
    return sc.groupTag === screenFilter;
  });

  const activePreviewUrl = liveModeSource === "url"
    ? liveUrl.trim()
    : (ads.find(a => String(a.id) === String(liveAdId))?.fileUrl || "");

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <h2 style={{ margin: "0 0 15px" }}>🔴 Instant Live, Emergency, Any-Device & Social Pages Broadcast</h2>

      {/* ==================== SECTION 1: INSTANT LIVE, STOP LIVE & PRESETS ==================== */}
      <div style={{ background: "#fef2f2", border: "2px solid #dc2626", padding: "18px", borderRadius: "10px", marginBottom: "22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>
          <h3 style={{ margin: 0, color: "#991b1b", fontSize: "17px" }}>
            📡 INSTANT LIVE & STOP LIVE (తక్షణ లైవ్ ప్రసారం + ఆటో-రిటర్న్ టైమర్ + PiP)
          </h3>
          {isInstantLiveOn && (
            <span style={{ background: "#dc2626", color: "#fff", padding: "5px 14px", borderRadius: "20px", fontSize: "12px", fontWeight: "bold" }}>
              ● LIVE ON AIR: {bs.instantLiveTitle} {bs.instantLivePiP ? "[PiP]" : ""}
            </span>
          )}
        </div>

        <div style={{ display: "flex", gap: "10px", marginBottom: "12px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setLiveModeSource("url")}
            style={{ padding: "6px 14px", borderRadius: "6px", border: "none", cursor: "pointer", fontWeight: "600", background: liveModeSource === "url" ? "#dc2626" : "#fee2e2", color: liveModeSource === "url" ? "#fff" : "#991b1b" }}
          >
            🔗 Social Media / Live Stream Link (.m3u8 / YouTube / FB / Insta)
          </button>
          <button
            type="button"
            onClick={() => setLiveModeSource("ad")}
            style={{ padding: "6px 14px", borderRadius: "6px", border: "none", cursor: "pointer", fontWeight: "600", background: liveModeSource === "ad" ? "#dc2626" : "#fee2e2", color: liveModeSource === "ad" ? "#fff" : "#991b1b" }}
          >
            🎞 Saved Ad / Social Link ఎంచుకోండి
          </button>
          <button
            type="button"
            onClick={() => setShowLiveTestPreview(v => !v)}
            style={{ padding: "6px 14px", borderRadius: "6px", border: "1px solid #fca5a5", cursor: "pointer", fontWeight: "600", background: "#fff", color: "#991b1b" }}
          >
            {showLiveTestPreview ? "🙈 Hide Stream Preview" : "🧪 Test Stream Link"}
          </button>
        </div>

        {showLiveTestPreview && activePreviewUrl && (
          <div style={{ marginBottom: "12px", background: "#000", padding: "10px", borderRadius: "8px", color: "#fff", fontSize: "12px" }}>
            <div style={{ marginBottom: "6px", color: "#facc15", fontWeight: "bold" }}>🧪 Live Link Test: {activePreviewUrl}</div>
            {/\.(mp4|webm|ogg|m3u8)(\?|$)/i.test(activePreviewUrl) ? (
              <video src={activePreviewUrl} controls autoPlay muted style={{ width: "100%", maxHeight: "200px", borderRadius: "6px" }} />
            ) : (
              <div style={{ color: "#cbd5e1" }}>External / Stream URL ready for TV & Player playback.</div>
            )}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "10px", marginBottom: "10px" }}>
          <input
            type="text"
            value={liveTitle}
            onChange={e => setLiveTitle(e.target.value)}
            placeholder="Live Title (ఉదా: Telugu Focus TV Live)"
            style={{ padding: "10px", borderRadius: "6px", border: "1px solid #fca5a5" }}
          />
          {liveModeSource === "url" ? (
            <input
              type="text"
              value={liveUrl}
              onChange={e => setLiveUrl(e.target.value)}
              placeholder="YouTube Live / FB / Insta / .m3u8 Link"
              style={{ padding: "10px", borderRadius: "6px", border: "1px solid #fca5a5" }}
            />
          ) : (
            <select value={liveAdId} onChange={e => setLiveAdId(e.target.value)} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #fca5a5" }}>
              <option value="">-- Select Saved Ad / Social Link --</option>
              {ads.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          )}
          <select value={liveTarget} onChange={e => setLiveTarget(e.target.value)} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #fca5a5" }}>
            <option value="ALL">📡 All TVs ({screens.length} Screens)</option>
            {uniqueGroups.map(g => <option key={g} value={`GROUP:${g}`}>Group: {g}</option>)}
            <option value="SELECTED">📺 Specific Selected TVs</option>
          </select>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "10px", background: "#fff", padding: "12px", borderRadius: "8px", border: "1px solid #fecaca", marginBottom: "12px", alignItems: "center" }}>
          <div>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "bold", color: "#991b1b", marginBottom: "3px" }}>
              ⏱ Auto-Revert Timer (నిమిషాలు - 0 = Manual Stop)
            </label>
            <input
              type="number"
              min="0"
              value={durationMinutes}
              onChange={e => setDurationMinutes(e.target.value)}
              placeholder="0 (Unlimited)"
              style={{ width: "100%", padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "bold", color: "#991b1b", marginBottom: "3px" }}>
              🔄 Fallback Playlist (లింక్ ఆగితే బ్యాకప్)
            </label>
            <select value={fallbackPlaylistId} onChange={e => setFallbackPlaylistId(e.target.value)} style={{ width: "100%", padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="">Default Screen Playlist</option>
              {playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "bold", color: "#991b1b", marginBottom: "3px" }}>
              🔊 Live Volume: {liveVolume}%
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={liveVolume}
              onChange={e => setLiveVolume(Number(e.target.value))}
              style={{ width: "100%" }}
            />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "bold", color: "#0f172a", cursor: "pointer" }}>
            <input type="checkbox" checked={isPiPMode} onChange={e => setIsPiPMode(e.target.checked)} />
            <span>🖼 PiP Split-Screen Mode</span>
          </label>
        </div>

        {liveTarget === "SELECTED" && (
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", background: "#fff", padding: "10px", borderRadius: "6px", border: "1px solid #fecaca", marginBottom: "12px" }}>
            {screens.map(s => (
              <label key={s.id} style={{ fontSize: "13px", display: "flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={liveSelectedScreens.includes(s.id)}
                  onChange={e => setLiveSelectedScreens(curr => e.target.checked ? [...curr, s.id] : curr.filter(id => id !== s.id))}
                />
                {s.name}
              </label>
            ))}
          </div>
        )}

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button disabled={busy} onClick={() => startInstantLive()} style={{ padding: "10px 22px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            🔴 Go Instant Live Now
          </button>
          <button disabled={busy} onClick={stopInstantLive} style={{ padding: "10px 22px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            ⏹️ Stop Live (Resume Ads)
          </button>
          <button disabled={busy} onClick={saveLivePreset} style={{ padding: "10px 18px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            {editingPresetId ? "💾 Update Live Preset" : "➕ Add to Saved Live Links"}
          </button>
          {editingPresetId && (
            <button type="button" onClick={() => { setEditingPresetId(null); setLiveTitle(""); setLiveUrl(""); }} style={{ padding: "10px 14px", background: "#e2e8f0", border: "none", borderRadius: "6px", cursor: "pointer" }}>
              Cancel Edit
            </button>
          )}
        </div>

        {livePresets.length > 0 && (
          <div style={{ marginTop: "15px", background: "#fff", padding: "12px", borderRadius: "8px", border: "1px solid #fecaca" }}>
            <div style={{ fontSize: "13px", fontWeight: "bold", color: "#991b1b", marginBottom: "8px" }}>
              📋 Saved Live Channels & Stream Links ({livePresets.length}):
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))", gap: "10px" }}>
              {livePresets.map(p => (
                <div key={p.id} style={{ border: "1px solid #e2e8f0", padding: "10px", borderRadius: "8px", background: "#f8fafc" }}>
                  <div style={{ fontWeight: "bold", fontSize: "14px", color: "#0f172a" }}>{p.title}</div>
                  <div style={{ fontSize: "11px", color: "#2563eb", wordBreak: "break-all", margin: "3px 0" }}>{p.url}</div>
                  <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "8px" }}>
                    Target: {p.target} • Vol: {p.liveVolume}% {p.durationMinutes > 0 ? `• Timer: ${p.durationMinutes}m` : ""} {p.isPiPMode ? "• PiP" : ""}
                  </div>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <button onClick={() => startInstantLive(p)} style={{ flex: 1, padding: "5px 8px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "4px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>
                      🔄 Change / Play Live
                    </button>
                    <button onClick={() => editLivePreset(p)} style={{ padding: "5px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", fontSize: "11px", cursor: "pointer" }}>
                      ✏️ Edit
                    </button>
                    <button onClick={() => deleteLivePreset(p.id)} style={{ padding: "5px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", fontSize: "11px", cursor: "pointer" }}>
                      🗑
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ==================== SECTION 2: EMERGENCY TEXT BANNER, TEMPLATES & QR ALERT ==================== */}
      <div style={{ background: "#fff7ed", border: "2px solid #f97316", padding: "18px", borderRadius: "10px", marginBottom: "22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
          <h3 style={{ margin: 0, color: "#9a3412", fontSize: "16px" }}>
            🚨 Emergency Text Banner, Saved Templates & QR Code Alert
          </h3>
          {bs.emergencyActive && (
            <span style={{ background: "#ea580c", color: "#fff", padding: "4px 12px", borderRadius: "20px", fontSize: "12px", fontWeight: "bold" }}>
              🚨 ALERT ACTIVE ON TVs
            </span>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px", marginBottom: "10px" }}>
          <input
            type="text"
            value={templateName}
            onChange={e => setTemplateName(e.target.value)}
            placeholder="Template Name (ఉదా: Mega Sale / Breaking)"
            style={{ padding: "9px", borderRadius: "6px", border: "1px solid #fdba74" }}
          />
          <input
            type="text"
            value={emergencyText}
            onChange={e => setEmergencyText(e.target.value)}
            placeholder="అలర్ట్ మెసేజ్: బంపర్ ఆఫర్! ఈ రోజు మాత్రమే 70% తగ్గింపు..."
            style={{ padding: "9px", borderRadius: "6px", border: "1px solid #fdba74" }}
          />
          <input
            type="text"
            value={emergencyQrUrl}
            onChange={e => setEmergencyQrUrl(e.target.value)}
            placeholder="QR Code Link (Optional - స్క్రీన్ మూలలో QR కోడ్)"
            style={{ padding: "9px", borderRadius: "6px", border: "1px solid #fdba74" }}
          />
        </div>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center", marginBottom: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <label style={{ fontSize: "12px", fontWeight: "bold", color: "#9a3412" }}>Banner Color:</label>
            <input type="color" value={emergencyBg} onChange={e => setEmergencyBg(e.target.value)} style={{ width: "38px", height: "32px", border: "none", cursor: "pointer" }} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <label style={{ fontSize: "12px", fontWeight: "bold", color: "#9a3412" }}>Scroll Speed:</label>
            <select value={emergencySpeed} onChange={e => setEmergencySpeed(e.target.value)} style={{ padding: "6px", borderRadius: "6px", border: "1px solid #fdba74" }}>
              <option value="SLOW">Slow</option>
              <option value="MEDIUM">Medium</option>
              <option value="FAST">Fast (Breaking)</option>
            </select>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: "bold", color: "#9a3412", cursor: "pointer" }}>
            <input type="checkbox" checked={emergencySiren} onChange={e => setEmergencySiren(e.target.checked)} />
            <span>🔔 Play Alert Chime / Beep on TV</span>
          </label>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button onClick={() => toggleEmergency(true)} style={{ padding: "10px 18px", background: "#ea580c", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            🚨 Start Text Alert
          </button>
          <button onClick={() => toggleEmergency(false)} style={{ padding: "10px 18px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            ⏹️ Stop Alert
          </button>
          <button onClick={saveEmergencyTemplate} style={{ padding: "10px 18px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            {editingTemplateId ? "💾 Update Template" : "➕ Add Alert Template"}
          </button>
          {editingTemplateId && (
            <button type="button" onClick={() => { setEditingTemplateId(null); setTemplateName(""); setEmergencyText(""); }} style={{ padding: "10px 14px", background: "#e2e8f0", border: "none", borderRadius: "6px", cursor: "pointer" }}>
              Cancel
            </button>
          )}
        </div>

        {emergencyTemplates.length > 0 && (
          <div style={{ marginTop: "14px", background: "#fff", padding: "12px", borderRadius: "8px", border: "1px solid #fdba74" }}>
            <div style={{ fontSize: "13px", fontWeight: "bold", color: "#9a3412", marginBottom: "8px" }}>
              ⚡ Quick Emergency Alert Templates ({emergencyTemplates.length}):
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "10px" }}>
              {emergencyTemplates.map(t => (
                <div key={t.id} style={{ border: "1px solid #fed7aa", padding: "10px", borderRadius: "8px", background: "#fffbeb" }}>
                  <div style={{ fontWeight: "bold", fontSize: "13px", color: "#9a3412" }}>{t.templateName}</div>
                  <div style={{ fontSize: "12px", color: "#334155", margin: "4px 0" }}>{t.messageText}</div>
                  {t.qrUrl && <div style={{ fontSize: "11px", color: "#0284c7" }}>QR: {t.qrUrl}</div>}
                  <div style={{ display: "flex", gap: "6px", marginTop: "8px" }}>
                    <button onClick={() => toggleEmergency(true, t)} style={{ flex: 1, padding: "5px 8px", background: "#ea580c", color: "#fff", border: "none", borderRadius: "4px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>
                      🚨 Launch
                    </button>
                    <button onClick={() => editEmergencyTemplate(t)} style={{ padding: "5px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "4px", fontSize: "11px", cursor: "pointer" }}>
                      ✏️ Edit
                    </button>
                    <button onClick={() => deleteEmergencyTemplate(t.id)} style={{ padding: "5px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", fontSize: "11px", cursor: "pointer" }}>
                      🗑
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ==================== SECTION 3: ANY DEVICE (TV MODELS, LED WALLS, THEATERS, DTH, SET-TOP BOX) ==================== */}
      <div style={{ background: "#eff6ff", border: "2px solid #2563eb", padding: "18px", borderRadius: "10px", marginBottom: "22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" }}>
          <h3 style={{ margin: 0, color: "#1e3a8a", fontSize: "16px" }}>
            🏟 Any Device & Screen Broadcast (All TV Models, LED Walls, Theaters, DTH & Set-Top Box)
          </h3>
          <span style={{ fontSize: "11px", background: "#dbeafe", color: "#1d4ed8", padding: "4px 10px", borderRadius: "12px", fontWeight: "bold" }}>
            Universal Web / Player / Stream Output
          </span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px", marginBottom: "12px" }}>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Target Device / Venue Model</label>
            <select value={deviceCategory} onChange={e => setDeviceCategory(e.target.value)} style={{ width: "100%", padding: "9px", borderRadius: "6px", border: "1px solid #93c5fd" }}>
              <option value="All TVs / Android TV / Fire TV">📺 Any Smart TV / Android TV / Fire TV Stick</option>
              <option value="Outdoor Giant LED Wall">🏟 Outdoor Giant LED Wall (Highway / Airport / Bunk)</option>
              <option value="Cinema Theater / Auditorium Screen">🎬 Cinema Theater / Auditorium / Lobby Screen</option>
              <option value="DTH / Set-Top Box / JioTV">📡 DTH / Set-Top Box / JioTV / Cable Channel</option>
              <option value="Digital Standee / Kiosk / Mall TV">🛍 Mall / Hospital / Showroom Standee TV</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Source Type</label>
            <select value={dthPlatform} onChange={e => setDthPlatform(e.target.value)} style={{ width: "100%", padding: "9px", borderRadius: "6px", border: "1px solid #93c5fd" }}>
              <option value="JioTV / IPTV Live (.m3u8)">📱 JioTV / IPTV Stream (.m3u8 / .mp4)</option>
              <option value="TFT Player Direct Link">📺 TFT Ads Player / Web Link</option>
              <option value="YouTube Live / Video">▶️ YouTube Live / Channel Stream</option>
              <option value="DTH / Set-Top Box Stream">📡 DTH / Set-Top Box Feed</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Broadcast Title</label>
            <input
              type="text"
              value={channelName}
              onChange={e => setChannelName(e.target.value)}
              placeholder="ఉదా: Theater Lobby Ads / DTH Channel Feed"
              style={{ width: "100%", padding: "9px", borderRadius: "6px", border: "1px solid #93c5fd", boxSizing: "border-box" }}
            />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "12px", marginBottom: "12px" }}>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Stream / Player URL</label>
            <input
              type="text"
              value={streamUrl}
              onChange={e => setStreamUrl(e.target.value)}
              placeholder={`${getServerOrigin()}/player లేదా https://...m3u8 / YouTube URL`}
              style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #93c5fd", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Overlay Ticker Banner (Optional)</label>
            <input
              type="text"
              value={tickerBanner}
              onChange={e => setTickerBanner(e.target.value)}
              placeholder="ఉదా: ఈ స్క్రీన్ పై ప్రకటనల కోసం సంప్రదించండి..."
              style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #93c5fd", boxSizing: "border-box" }}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <button disabled={busy} onClick={launchDthOrLedStream} style={{ padding: "10px 20px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            🚀 Push to Device / Screen Feed
          </button>
          <button
            type="button"
            onClick={() => window.open(`${getServerOrigin()}/player`, "_blank", "noopener,noreferrer")}
            style={{ padding: "10px 16px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}
          >
            🌐 Open Universal Browser Player
          </button>
          {isInstantLiveOn && (
            <button disabled={busy} onClick={stopInstantLive} style={{ padding: "10px 18px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
              ⏹ Stop & Resume Playlist
            </button>
          )}
        </div>
      </div>

      {/* ==================== SECTION 4: POPULAR SOCIAL PAGES & GROUPS (WITHOUT PLAYER APP) ==================== */}
      <div style={{ background: "#f5f3ff", border: "2px solid #7c3aed", padding: "18px", borderRadius: "10px", marginBottom: "22px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
          <div>
            <h3 style={{ margin: 0, color: "#4c1d95", fontSize: "16px" }}>
              🌐 Popular Social Media Pages & Groups Syndication (No Player App Required)
            </h3>
            <small style={{ color: "#6d28d9" }}>
              ఎక్కువ ఫోలోవర్స్ ఉన్న Facebook Pages/Groups, YouTube Channels, Instagram, Telegram, WhatsApp, X లకు TFT ADS MANAGER నుండే డైరెక్ట్‌గా యాడ్స్ పంపండి.
            </small>
          </div>
          <button onClick={openNewSocialChannel} style={{ padding: "8px 14px", background: "#7c3aed", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>
            + Add Page / Group / Channel
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px", marginBottom: "14px", background: "#fff", padding: "10px", borderRadius: "8px", border: "1px solid #ddd6fe" }}>
          <div>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "bold", color: "#4c1d95", marginBottom: "3px" }}>Select Ad to Push:</label>
            <select value={syndicateAdId} onChange={e => setSyndicateAdId(e.target.value)} style={{ width: "100%", padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}>
              <option value="">-- Latest / First Saved Ad --</option>
              {ads.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontSize: "11px", fontWeight: "bold", color: "#4c1d95", marginBottom: "3px" }}>Custom Post / Promo Caption:</label>
            <input
              type="text"
              value={syndicateCaption}
              onChange={e => setSyndicateCaption(e.target.value)}
              placeholder="పేజీ/గ్రూప్‌లో పోస్ట్ చేయడానికి క్యాప్షన్ (Optional)"
              style={{ width: "100%", padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px", boxSizing: "border-box" }}
            />
          </div>
        </div>

        {socialChannels.length === 0 ? (
          <div style={{ fontSize: "12px", color: "#5b21b6", background: "#fff", padding: "12px", borderRadius: "8px", border: "1px dashed #c4b5fd" }}>
            ఇంకా ఏ సోషల్ మీడియా పేజీ/గ్రూప్ జత చేయలేదు. <b>"+ Add Page / Group / Channel"</b> బటన్ క్లిక్ చేసి మీ ఎక్కువ ఫోలోవర్స్ ఉన్న పేజీలు/గ్రూపులను యాడ్ చేసుకోండి.
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "12px" }}>
            {socialChannels.map(ch => (
              <div key={ch.id} style={{ background: "#fff", border: "1px solid #ddd6fe", padding: "12px", borderRadius: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: "6px" }}>
                  <div style={{ fontWeight: "bold", fontSize: "14px", color: "#0f172a" }}>{ch.name}</div>
                  <span style={{ fontSize: "10px", background: "#ede9fe", color: "#5b21b6", padding: "2px 8px", borderRadius: "10px", fontWeight: "bold" }}>
                    👥 {Number(ch.followers || 0).toLocaleString()}
                  </span>
                </div>
                <div style={{ fontSize: "11px", color: "#6d28d9", marginTop: "3px" }}>{ch.platform}</div>
                {ch.lastPushedAd && (
                  <div style={{ fontSize: "11px", color: "#15803d", marginTop: "4px" }}>
                    ✓ Last Pushed: <b>{ch.lastPushedAd}</b> ({ch.pushCount || 1}x)
                  </div>
                )}
                <div style={{ display: "flex", gap: "6px", marginTop: "10px", flexWrap: "wrap" }}>
                  <button onClick={() => pushAdToSocialChannel(ch)} style={{ flex: 1, padding: "6px 10px", background: "#7c3aed", color: "#fff", border: "none", borderRadius: "5px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}>
                    🚀 Push Ad Now
                  </button>
                  <button onClick={() => openEditSocialChannel(ch)} style={{ padding: "6px 8px", background: "#e0f2fe", color: "#0369a1", border: "none", borderRadius: "5px", fontSize: "11px", cursor: "pointer" }}>
                    ✏️
                  </button>
                  <button onClick={() => deleteSocialChannel(ch.id)} style={{ padding: "6px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "5px", fontSize: "11px", cursor: "pointer" }}>
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ==================== SECTION 5: PUSH PLAYLIST TO GROUP / ALL TVs ==================== */}
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "15px", borderRadius: "10px", marginBottom: "22px" }}>
        <h3 style={{ margin: "0 0 8px", color: "#0f172a", fontSize: "15px" }}>📺 Push Ordered Playlist to All TVs or Group</h3>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <select value={groupTag} onChange={e => setGroupTag(e.target.value)} style={{ padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <option value="">All TVs ({screens.length})</option>
            {uniqueGroups.map(g => <option key={g} value={g}>Group: {g}</option>)}
          </select>
          <select value={selectedPlaylistId} onChange={e => setSelectedPlaylistId(e.target.value)} style={{ flex: 1, minWidth: "220px", padding: "10px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
            <option value="">Select Playlist to Broadcast</option>
            {playlists.map(p => <option key={p.id} value={p.id}>{p.name} ({p.adIds.length} Ads)</option>)}
          </select>
          <button disabled={busy} onClick={pushToTVs} style={{ padding: "10px 20px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            {busy ? "Sending..." : "📡 Broadcast Playlist"}
          </button>
        </div>
      </div>

      {/* ==================== SECTION 6: REMOTE SCREEN MONITOR & LOGS ==================== */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "12px" }}>
        <h3 style={{ margin: 0, color: "#0f172a", fontSize: "16px" }}>🖥️ Live Remote Screen Monitor ({filteredScreens.length})</h3>
        <select value={screenFilter} onChange={e => setScreenFilter(e.target.value)} style={{ padding: "7px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
          <option value="ALL">Show All Screens ({screens.length})</option>
          <option value="ONLINE">🟢 Online Only</option>
          <option value="OFFLINE">🔴 Offline Only</option>
          {uniqueGroups.map(g => <option key={g} value={g}>Group: {g}</option>)}
        </select>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "15px", marginBottom: "22px" }}>
        {filteredScreens.map((screen, idx) => {
          const shortUrl = `${getServerOrigin()}/tv/${screen.shortCode || idx + 1}`;
          return (
            <div key={screen.id} style={{ border: "1px solid #e2e8f0", padding: "15px", borderRadius: "10px", background: screen.status === "online" ? "#f0fdf4" : "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h4 style={{ margin: 0 }}>{screen.name}</h4>
                <span style={{ fontSize: "11px", color: screen.status === "online" ? "#15803d" : "#991b1b", fontWeight: "bold" }}>
                  {screen.status === "online" ? "● LIVE" : "○ OFFLINE"}
                </span>
              </div>
              <p style={{ fontSize: "12px", color: "#64748b", margin: "6px 0" }}>
                Code: <b>{screen.shortCode || idx + 1}</b> • Vol: <b>{screen.volume ?? 85}%</b> {screen.groupTag ? `• ${screen.groupTag}` : ""}
              </p>

              <div style={{ marginBottom: "10px" }}>
                <label style={{ fontSize: "11px", fontWeight: "bold", color: "#475569", display: "block", marginBottom: "3px" }}>
                  Change Assigned Playlist:
                </label>
                <select
                  value={screen.playlistId || ""}
                  onChange={e => changeSingleScreenPlaylist(screen.id, e.target.value)}
                  style={{ width: "100%", padding: "6px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}
                >
                  <option value="">-- No Playlist --</option>
                  {playlists.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                <button onClick={() => window.open(shortUrl, "_blank")} style={{ flex: 1, padding: "7px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}>
                  🖥 Monitor
                </button>
                <button onClick={() => sendScreenCommand(screen, "RESTART")} style={{ padding: "7px 10px", background: "#f59e0b", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}>
                  🔄 Reboot
                </button>
                <button onClick={() => sendScreenCommand(screen, "CLEAR_CACHE")} style={{ padding: "7px 10px", background: "#64748b", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "bold" }}>
                  🧹 Cache
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Broadcast Logs */}
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "15px", borderRadius: "10px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
          <h4 style={{ margin: 0, fontSize: "14px", color: "#0f172a" }}>📜 Broadcast & Social Push Logs ({broadcastLogs.length})</h4>
          {broadcastLogs.length > 0 && (
            <button onClick={clearBroadcastLogs} style={{ padding: "5px 10px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "6px", fontSize: "11px", cursor: "pointer" }}>
              🗑 Clear Logs
            </button>
          )}
        </div>
        {broadcastLogs.length === 0 ? (
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>No broadcasts recorded yet.</div>
        ) : (
          <div style={{ maxHeight: "170px", overflowY: "auto", fontSize: "12px" }}>
            {broadcastLogs.slice(0, 30).map(log => (
              <div key={log.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 8px", borderBottom: "1px solid #e2e8f0" }}>
                <span>
                  <b>[{log.actionType}]</b> {log.title}
                </span>
                <span style={{ color: "#64748b" }}>{new Date(log.time).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Social Page or Group Modal */}
      {openChModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.65)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: "16px" }}>
          <div style={{ background: "#fff", padding: "22px", borderRadius: "12px", width: "100%", maxWidth: "450px", maxHeight: "90vh", overflowY: "auto" }}>
            <h3 style={{ margin: "0 0 12px" }}>{editChId ? "✏️ Edit Social Page / Group" : "+ Add High-Follower Page / Group / Channel"}</h3>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Page / Group / Channel Name</label>
              <input type="text" value={chForm.name} onChange={e => setChForm({ ...chForm, name: e.target.value })} placeholder="ఉదా: Tirupati Updates / Telugu Viral Group" style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Platform</label>
              <select value={chForm.platform} onChange={e => setChForm({ ...chForm, platform: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                <option value="Facebook Page / Group">Facebook Page / Group</option>
                <option value="YouTube Channel">YouTube Channel</option>
                <option value="Instagram Page">Instagram Page</option>
                <option value="Telegram Channel / Group">Telegram Channel / Group</option>
                <option value="WhatsApp Channel / Community">WhatsApp Channel / Community</option>
                <option value="X (Twitter) Account">X (Twitter) Account</option>
              </select>
            </div>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Followers / Members Count</label>
              <input type="number" value={chForm.followers} onChange={e => setChForm({ ...chForm, followers: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Page / Group Link (Opens on Push)</label>
              <input type="text" value={chForm.pageUrl} onChange={e => setChForm({ ...chForm, pageUrl: e.target.value })} placeholder="https://facebook.com/..." style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div style={{ marginBottom: "10px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Auto-Post Webhook URL (Optional — Make/Zapier/n8n/Bot)</label>
              <input type="text" value={chForm.webhookUrl} onChange={e => setChForm({ ...chForm, webhookUrl: e.target.value })} placeholder="https://hook.make.com/..." style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div style={{ marginBottom: "14px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Default Caption</label>
              <input type="text" value={chForm.defaultCaption} onChange={e => setChForm({ ...chForm, defaultCaption: e.target.value })} placeholder="డిఫాల్ట్ ప్రమోషన్ మెసేజ్..." style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button onClick={saveSocialChannel} style={{ flex: 1, padding: "10px", background: "#7c3aed", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>💾 Save Page / Group</button>
              <button onClick={() => setOpenChModal(false)} style={{ padding: "10px 14px", background: "#e2e8f0", border: "none", borderRadius: "6px", cursor: "pointer" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
