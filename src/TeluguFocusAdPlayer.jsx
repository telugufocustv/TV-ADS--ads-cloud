import { useEffect, useState } from "react";

export default function TeluguFocusAdPlayer({ data, reload, api, getServerOrigin, mediaUrl }) {
  const screens = data.screens || [];
  const playlists = data.playlists || [];
  const ads = data.ads || [];
  const bs = data.brandSettings || {};

  const firstScreen = screens[0] || null;
  const [codeInput, setCodeInput] = useState(firstScreen?.shortCode ? String(firstScreen.shortCode) : "1");
  const [selectedScreenId, setSelectedScreenId] = useState(firstScreen?.id || "");
  const [statusMsg, setStatusMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const [playerForm, setPlayerForm] = useState({
    name: firstScreen?.name || "TV Screen #1",
    shortCode: firstScreen?.shortCode ? String(firstScreen.shortCode) : "1",
    deviceId: firstScreen?.deviceId || "",
    groupTag: firstScreen?.groupTag || firstScreen?.group || "",
    serverUrl: bs.serverUrl || (getServerOrigin ? getServerOrigin() : "https://tv-ads-ads-cloud.onrender.com"),
    playlistId: firstScreen?.playlistId || "",
    orientation: firstScreen?.orientation || "landscape",
    fitMode: firstScreen?.fitMode || "contain",
    volume: firstScreen?.volume !== undefined ? Number(firstScreen.volume) : Number(bs.masterVolume ?? 10),
    autoBootEnabled: bs.autoBootEnabled !== false,
    storagePolicy: bs.storagePolicy || "EXTERNAL_USB_ONLY",
    maxVideoSizeMb: Number(bs.maxVideoSizeMb) || 10,
    tickerEnabled: bs.tickerEnabled !== false,
    tickerSpeed: Number(bs.tickerSpeed) || 22,
    tickerBadge: bs.tickerBadge || "LIVE",
    tickerBgColor: bs.tickerBg || "#b91c1c",
    tickerTextColor: bs.tickerColor || "#ffffff",
    showLogo: bs.showWatermark !== false,
    showClock: bs.showClock !== false,
    clockFormat: bs.clockFormat || "12h",
    logoSize: Number(bs.logoSize) || 64,
    logoPosition: bs.logoPosition || "top-left",
    instantLiveActive: Boolean(bs.instantLiveActive),
    instantLiveTitle: bs.instantLiveTitle || "",
    instantLiveUrl: bs.instantLiveUrl || "",
    instantLivePiP: Boolean(bs.instantLivePiP),
    emergencyActive: Boolean(bs.emergencyActive),
    emergencyText: bs.emergencyText || bs.emergencyTitle || "",
    emergencyBg: bs.emergencyBg || "#dc2626",
    ownerAdName: bs.ownerAdName || "",
    ownerAdUrl: bs.ownerAdUrl || "",
    recoveryPhone1: bs.recoveryPhone1 || "",
    recoveryPhone2: bs.recoveryPhone2 || "",
    recoveryEmail1: bs.recoveryEmail1 || "",
    recoveryEmail2: bs.recoveryEmail2 || ""
  });

  function applyScreenToForm(sc, fallbackCode = "") {
    if (!sc) {
      setSelectedScreenId("");
      setPlayerForm(curr => ({
        ...curr,
        shortCode: fallbackCode || curr.shortCode,
        name: fallbackCode ? `Telugu Focus TV #${fallbackCode}` : curr.name
      }));
      return;
    }
    setSelectedScreenId(sc.id);
    const resolvedCode = String(sc.shortCode || fallbackCode || "");
    setPlayerForm(curr => ({
      ...curr,
      name: sc.name || "",
      shortCode: resolvedCode,
      deviceId: sc.deviceId || "",
      groupTag: sc.groupTag || sc.group || "",
      orientation: sc.orientation || "landscape",
      fitMode: sc.fitMode || "contain",
      volume: sc.volume !== undefined ? Number(sc.volume) : Number(bs.masterVolume ?? 10),
      playlistId: sc.playlistId || "",
      serverUrl: bs.serverUrl || curr.serverUrl,
      autoBootEnabled: bs.autoBootEnabled !== false,
      storagePolicy: bs.storagePolicy || "EXTERNAL_USB_ONLY",
      maxVideoSizeMb: Number(bs.maxVideoSizeMb) || 10,
      tickerEnabled: bs.tickerEnabled !== false,
      tickerSpeed: Number(bs.tickerSpeed) || 22,
      tickerBadge: bs.tickerBadge || "LIVE",
      tickerBgColor: bs.tickerBg || "#b91c1c",
      tickerTextColor: bs.tickerColor || "#ffffff",
      showLogo: bs.showWatermark !== false,
      showClock: bs.showClock !== false,
      clockFormat: bs.clockFormat || "12h",
      logoSize: Number(bs.logoSize) || 64,
      logoPosition: bs.logoPosition || "top-left",
      instantLiveActive: Boolean(bs.instantLiveActive),
      instantLiveTitle: bs.instantLiveTitle || "",
      instantLiveUrl: bs.instantLiveUrl || "",
      instantLivePiP: Boolean(bs.instantLivePiP),
      emergencyActive: Boolean(bs.emergencyActive),
      emergencyText: bs.emergencyText || bs.emergencyTitle || "",
      emergencyBg: bs.emergencyBg || "#dc2626",
      ownerAdName: bs.ownerAdName || "",
      ownerAdUrl: bs.ownerAdUrl || "",
      recoveryPhone1: bs.recoveryPhone1 || "",
      recoveryPhone2: bs.recoveryPhone2 || "",
      recoveryEmail1: bs.recoveryEmail1 || "",
      recoveryEmail2: bs.recoveryEmail2 || ""
    }));
  }

  useEffect(() => {
    if (screens.length > 0 && !selectedScreenId) {
      applyScreenToForm(screens[0], String(screens[0].shortCode || "1"));
    }
  }, [screens.length]);

  function findScreenByCode(rawVal) {
    const q = String(rawVal || "").trim().toLowerCase();
    if (!q) return null;
    return (
      screens.find((s, idx) => String(s.shortCode || idx + 1).toLowerCase() === q) ||
      screens.find(s => String(s.id || "").toLowerCase() === q) ||
      screens.find(s => String(s.deviceId || "").toLowerCase() === q) ||
      screens.find(s => String(s.name || "").toLowerCase().includes(q)) ||
      null
    );
  }

  function handleCodeChange(val) {
    setCodeInput(val);
    const trimmed = val.trim();
    const matched = findScreenByCode(trimmed);
    if (matched) {
      applyScreenToForm(matched, trimmed);
      setStatusMsg(`✅ Short Player Code "${trimmed}" → "${matched.name}" Player Settings ఓపెన్ అయ్యాయి.`);
    } else {
      applyScreenToForm(null, trimmed);
      setStatusMsg(`ℹ️ Short Player Code "${trimmed}" — సెట్టింగ్స్ సెట్ చేసి Save చేస్తే ఈ డివైజ్/కోడ్ వెంటనే అప్‌డేట్ అవుతుంది.`);
    }
  }

  const activeScreen =
    screens.find(s => String(s.id) === String(selectedScreenId)) ||
    findScreenByCode(codeInput) ||
    null;

  async function saveAndAutoUpdatePlayer() {
    const targetCode = String(playerForm.shortCode || codeInput || "").trim();
    if (!targetCode) {
      return alert("దయచేసి Short Player Code (ఉదా: 1, 2, 3...) ఎంటర్ చేయండి.");
    }
    setSaving(true);
    try {
      await api(`/player-code/${encodeURIComponent(targetCode)}/settings`, {
        method: "POST",
        body: JSON.stringify({
          ...playerForm,
          screenId: activeScreen?.id || "",
          shortCode: targetCode,
          volume: Number(playerForm.volume),
          maxVideoSizeMb: Number(playerForm.maxVideoSizeMb) || 10,
          tickerSpeed: Number(playerForm.tickerSpeed) || 22
        })
      });
      setStatusMsg(`✅ Short Player Code #${targetCode} ("${playerForm.name}") సెట్టింగ్స్ సేవ్ అయ్యాయి & అన్ని డివైజ్‌లకు Auto-Update సిగ్నల్ వెళ్లింది!`);
      alert(`✅ Short Player Code #${targetCode} Player Settings సేవ్ అయ్యాయి! అన్ని డివైజ్‌లలో వెంటనే అప్‌డేట్ అవుతాయి.`);
      await reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function sendRemoteCommand(cmd) {
    const targetCode = String(playerForm.shortCode || codeInput || "").trim();
    if (!targetCode) return alert("ముందుగా Short Player Code (1, 2, 3...) ఎంటర్ చేయండి.");
    if (activeScreen) {
      await api(`/screens/${activeScreen.id}/command`, {
        method: "POST",
        body: JSON.stringify({ command: cmd, shortCode: targetCode })
      });
    } else {
      await api(`/player-code/${encodeURIComponent(targetCode)}/settings`, {
        method: "POST",
        body: JSON.stringify({ ...playerForm, shortCode: targetCode, remoteCommand: cmd })
      });
    }
    alert(`📡 Code #${targetCode} (${playerForm.name}) ప్లేయర్‌కు "${cmd}" కమాండ్ పంపబడింది!`);
    await reload();
  }

  async function pushImmediateAdUpdateAllDevices() {
    await api("/system-settings", {
      method: "PUT",
      body: JSON.stringify({
        reloadToken: Date.now(),
        forceSyncAt: new Date().toISOString()
      })
    });
    alert("⚡ అన్ని డివైజ్‌లలోని Telugu Focus TV Ads Player లకు తక్షణ Auto-Update సిగ్నల్ పంపబడింది!");
    await reload();
  }

  const assignedPlaylist = playlists.find(p => String(p.id) === String(playerForm.playlistId));
  const assignedAds = (assignedPlaylist?.adIds || [])
    .map(id => ads.find(a => String(a.id) === String(id)))
    .filter(Boolean);

  const launchUrl = `${getServerOrigin()}/tv/${targetOrFallbackCode(playerForm.shortCode, codeInput)}`;

  function targetOrFallbackCode(a, b) {
    const v = String(a || b || "1").trim();
    return v || "1";
  }

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
        <div>
          <h2 style={{ margin: 0 }}>🎬 Telugu Focus TV ad player</h2>
          <small style={{ color: "#64748b" }}>
            ఏ టీవీ/డివైజ్‌లో ఉన్నా దాని Short Player Code (1, 2, 3...) ఎంటర్ చేసి ఆ డివైజ్ Player Settings & Playback ను ఇక్కడి నుండే పూర్తిగా ఆపరేట్ చేయండి. ఏ యాడ్ అప్‌డేట్ చేసినా అన్ని డివైజ్‌లలో వెంటనే ఆటోమెటిక్‌గా అప్‌డేట్ అవుతుంది.
          </small>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={pushImmediateAdUpdateAllDevices}
            style={{ padding: "8px 14px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}
          >
            ⚡ Instant Auto-Update All Devices
          </button>
          <button
            type="button"
            onClick={() => window.open(launchUrl, "_blank", "noopener,noreferrer")}
            style={{ padding: "8px 14px", background: "#0f172a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}
          >
            ▶ Open Player ({launchUrl})
          </button>
        </div>
      </div>

      {/* Short Player Code / Device Lookup & Remote Playback Commands */}
      <div style={{ background: "#eff6ff", border: "2px solid #2563eb", padding: "16px", borderRadius: "10px", marginBottom: "20px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px", alignItems: "end" }}>
          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", color: "#1e3a8a", marginBottom: "5px" }}>
              🔢 Enter Short Player Code (1, 2, 3...) / Device ID
            </label>
            <input
              type="text"
              value={codeInput}
              onChange={e => handleCodeChange(e.target.value)}
              placeholder="1 లేదా 2 లేదా 3..."
              style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "2px solid #2563eb", fontSize: "16px", fontWeight: "bold", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", color: "#1e3a8a", marginBottom: "5px" }}>
              📺 లేదా డివైజ్ / టీవీ ఎంచుకోండి ({screens.length})
            </label>
            <select
              value={activeScreen?.id || ""}
              onChange={e => {
                const found = screens.find(s => String(s.id) === String(e.target.value));
                if (found) {
                  const c = String(found.shortCode || "");
                  setCodeInput(c || String(found.id));
                  applyScreenToForm(found, c);
                  setStatusMsg(`✅ "${found.name}" (Short Player Code #${c || "-"}) Settings లోడ్ అయ్యాయి.`);
                }
              }}
              style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #93c5fd", fontSize: "13px" }}
            >
              <option value="">-- Select Device or Enter Short Code --</option>
              {screens.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  Code #{s.shortCode || idx + 1} — {s.name} ({s.status === "online" ? "Online" : "Offline"})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button type="button" onClick={() => sendRemoteCommand("PLAY")} style={{ padding: "9px 10px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>▶ Play</button>
            <button type="button" onClick={() => sendRemoteCommand("PAUSE")} style={{ padding: "9px 10px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>⏸ Pause</button>
            <button type="button" onClick={() => sendRemoteCommand("PREVIOUS")} style={{ padding: "9px 10px", background: "#0284c7", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>⏮ Prev</button>
            <button type="button" onClick={() => sendRemoteCommand("NEXT")} style={{ padding: "9px 10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>⏭ Next</button>
            <button type="button" onClick={() => sendRemoteCommand("RESTART")} style={{ padding: "9px 10px", background: "#f59e0b", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>🔄 Reboot</button>
            <button type="button" onClick={() => sendRemoteCommand("CLEAR_CACHE")} style={{ padding: "9px 10px", background: "#475569", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "12px" }}>🧹 Cache</button>
          </div>
        </div>

        {statusMsg && (
          <div style={{ marginTop: "10px", fontSize: "12px", fontWeight: "600", color: "#1e40af" }}>
            {statusMsg}
          </div>
        )}
      </div>

      {/* All Player Settings for Selected Device / Short Code */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "18px", marginBottom: "20px" }}>
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "16px", borderRadius: "10px" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: "15px" }}>⚙️ Player Device, Playlist, Volume, Boot & Storage (Code #{playerForm.shortCode || codeInput})</h3>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Short Player Code</label>
              <input type="text" value={playerForm.shortCode} onChange={e => { setPlayerForm({ ...playerForm, shortCode: e.target.value }); setCodeInput(e.target.value); }} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Device ID (Optional)</label>
              <input type="text" value={playerForm.deviceId} onChange={e => setPlayerForm({ ...playerForm, deviceId: e.target.value })} placeholder="TFT-..." style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
          </div>

          <div style={{ marginBottom: "10px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>TV / Device Name</label>
            <input type="text" value={playerForm.name} onChange={e => setPlayerForm({ ...playerForm, name: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
          </div>

          <div style={{ marginBottom: "10px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Assigned Ad Playlist</label>
            <select value={playerForm.playlistId} onChange={e => setPlayerForm({ ...playerForm, playlistId: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
              <option value="">-- No Playlist --</option>
              {playlists.map(p => <option key={p.id} value={p.id}>{p.name} ({(p.adIds || []).length} Ads)</option>)}
            </select>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Storage Policy</label>
              <select value={playerForm.storagePolicy} onChange={e => setPlayerForm({ ...playerForm, storagePolicy: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                <option value="EXTERNAL_USB_ONLY">External USB / HDD Only</option>
                <option value="OWNER_MANUAL_INTERNAL">Owner Manual Internal</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Max Video Size (MB)</label>
              <input type="number" min="2" max="10" value={playerForm.maxVideoSizeMb} onChange={e => setPlayerForm({ ...playerForm, maxVideoSizeMb: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1", boxSizing: "border-box" }} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "10px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>Screen Orientation</label>
              <select value={playerForm.orientation} onChange={e => setPlayerForm({ ...playerForm, orientation: e.target.value })} style={{ width: "100%", padding: "8px", borderRadius: "6px", border: "1px solid #cbd5e1" }}>
                <option value="landscape">Landscape</option>
                <option value="portrait">Portrait</option>
                <option value="auto">Auto</option>
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "bold", marginBottom: "4px" }}>
                🔊 Default Volume: {playerForm.volume}%
              </label>
              <input type="range" min="0" max="100" value={playerForm.volume} onChange={e => setPlayerForm({ ...playerForm, volume: Number(e.target.value) })} style={{ width: "100%" }} />
            </div>
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>
            <input type="checkbox" checked={playerForm.autoBootEnabled} onChange={e => setPlayerForm({ ...playerForm, autoBootEnabled: e.target.checked })} />
            <span>⚡ Auto-Boot Launch on TV Power-On</span>
          </label>
        </div>

        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "16px", borderRadius: "10px" }}>
          <h3 style={{ margin: "0 0 12px", fontSize: "15px" }}>📡 Live, Emergency, Ticker, Logo/Clock, Fallback Ad & Recovery</h3>

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "bold", marginBottom: "8px", cursor: "pointer" }}>
            <input type="checkbox" checked={playerForm.instantLiveActive} onChange={e => setPlayerForm({ ...playerForm, instantLiveActive: e.target.checked })} />
            <span>🔴 Instant Live Stream Override</span>
          </label>
          {playerForm.instantLiveActive && (
            <div style={{ marginBottom: "10px", display: "flex", flexDirection: "column", gap: "6px" }}>
              <input type="text" placeholder="Live Title" value={playerForm.instantLiveTitle} onChange={e => setPlayerForm({ ...playerForm, instantLiveTitle: e.target.value })} style={{ padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
              <input type="text" placeholder="Live / YouTube / .m3u8 URL" value={playerForm.instantLiveUrl} onChange={e => setPlayerForm({ ...playerForm, instantLiveUrl: e.target.value })} style={{ padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
              <label style={{ fontSize: "12px", cursor: "pointer" }}>
                <input type="checkbox" checked={playerForm.instantLivePiP} onChange={e => setPlayerForm({ ...playerForm, instantLivePiP: e.target.checked })} /> PiP Split-Screen Mode
              </label>
            </div>
          )}

          <label style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "bold", marginBottom: "8px", cursor: "pointer" }}>
            <input type="checkbox" checked={playerForm.emergencyActive} onChange={e => setPlayerForm({ ...playerForm, emergencyActive: e.target.checked })} />
            <span>🚨 Emergency Alert Banner</span>
          </label>
          {playerForm.emergencyActive && (
            <div style={{ marginBottom: "10px", display: "flex", gap: "8px" }}>
              <input type="text" placeholder="Emergency Alert Message" value={playerForm.emergencyText} onChange={e => setPlayerForm({ ...playerForm, emergencyText: e.target.value })} style={{ flex: 1, padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1" }} />
              <input type="color" value={playerForm.emergencyBg} onChange={e => setPlayerForm({ ...playerForm, emergencyBg: e.target.value })} style={{ width: "42px", height: "34px", cursor: "pointer" }} />
            </div>
          )}

          <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", marginTop: "8px", marginBottom: "10px", fontSize: "13px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
              <input type="checkbox" checked={playerForm.tickerEnabled} onChange={e => setPlayerForm({ ...playerForm, tickerEnabled: e.target.checked })} />
              <span>Ticker</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
              <input type="checkbox" checked={playerForm.showLogo} onChange={e => setPlayerForm({ ...playerForm, showLogo: e.target.checked })} />
              <span>Logo</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "5px", cursor: "pointer" }}>
              <input type="checkbox" checked={playerForm.showClock} onChange={e => setPlayerForm({ ...playerForm, showClock: e.target.checked })} />
              <span>Clock</span>
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "8px" }}>
            <input type="text" placeholder="Owner Fallback Ad Name" value={playerForm.ownerAdName} onChange={e => setPlayerForm({ ...playerForm, ownerAdName: e.target.value })} style={{ padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }} />
            <input type="text" placeholder="Owner Fallback Ad URL" value={playerForm.ownerAdUrl} onChange={e => setPlayerForm({ ...playerForm, ownerAdUrl: e.target.value })} style={{ padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "8px" }}>
            <input type="text" placeholder="Recovery Phone 1" value={playerForm.recoveryPhone1} onChange={e => setPlayerForm({ ...playerForm, recoveryPhone1: e.target.value })} style={{ padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }} />
            <input type="text" placeholder="Recovery Phone 2" value={playerForm.recoveryPhone2} onChange={e => setPlayerForm({ ...playerForm, recoveryPhone2: e.target.value })} style={{ padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <input type="email" placeholder="Recovery Email 1" value={playerForm.recoveryEmail1} onChange={e => setPlayerForm({ ...playerForm, recoveryEmail1: e.target.value })} style={{ padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }} />
            <input type="email" placeholder="Recovery Email 2" value={playerForm.recoveryEmail2} onChange={e => setPlayerForm({ ...playerForm, recoveryEmail2: e.target.value })} style={{ padding: "7px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }} />
          </div>
        </div>
      </div>

      {/* Queue Preview */}
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", padding: "12px 14px", borderRadius: "10px", marginBottom: "16px" }}>
        <div style={{ fontSize: "13px", fontWeight: "bold", color: "#0f172a", marginBottom: "6px" }}>
          🎞 Queue on Code #{playerForm.shortCode || codeInput}: {assignedPlaylist ? `${assignedPlaylist.name} (${assignedAds.length} Ads)` : "No Playlist Assigned"}
        </div>
        {assignedAds.length > 0 && (
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {assignedAds.map((a, idx) => (
              <span key={`${a.id}_${idx}`} style={{ background: "#fff", border: "1px solid #cbd5e1", padding: "4px 10px", borderRadius: "6px", fontSize: "12px" }}>
                #{idx + 1} <b>{a.name}</b> ({a.duration || 10}s)
              </span>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={saveAndAutoUpdatePlayer}
        style={{ padding: "11px 24px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer", fontSize: "14px", marginBottom: "22px" }}
      >
        {saving ? "Saving & Syncing..." : `💾 Save & Auto-Update Code #${playerForm.shortCode || codeInput} Player`}
      </button>

      {/* Connected Devices & Short Codes Directory */}
      <div>
        <h3 style={{ margin: "0 0 10px", fontSize: "15px" }}>📋 Connected Devices & Short Codes ({screens.length})</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "12px" }}>
          {screens.map((sc, idx) => {
            const c = String(sc.shortCode || idx + 1);
            const isSel = activeScreen && String(activeScreen.id) === String(sc.id);
            return (
              <div key={sc.id} style={{ border: isSel ? "2px solid #2563eb" : "1px solid #e2e8f0", padding: "12px", borderRadius: "8px", background: isSel ? "#eff6ff" : "#f8fafc" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <b>Code #{c}</b>
                  <span style={{ fontSize: "11px", fontWeight: "bold", color: sc.status === "online" ? "#15803d" : "#b91c1c" }}>
                    {sc.status === "online" ? "● Online" : "○ Offline"}
                  </span>
                </div>
                <div style={{ fontSize: "13px", marginTop: "4px" }}>{sc.name}</div>
                <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                  Vol: {sc.volume ?? 10}% • {sc.orientation || "landscape"}
                </div>
                <button
                  type="button"
                  onClick={() => { setCodeInput(c); applyScreenToForm(sc, c); setStatusMsg(`✅ Code #${c} (${sc.name}) Settings లోడ్ అయ్యాయి.`); }}
                  style={{ marginTop: "8px", width: "100%", padding: "6px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "5px", fontSize: "11px", fontWeight: "bold", cursor: "pointer" }}
                >
                  🎛 Open Code #{c} Settings
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
