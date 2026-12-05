(function() {
  const API_BASE = window.location.origin;
  let activeCode = "";
  let screenShareTimer = null;
  let eventSource = null;

  function connectAdminRealtime() {
    if (eventSource) return;
    try {
      eventSource = new EventSource(`${API_BASE}/api/realtime/stream?code=ADMIN`);
      eventSource.addEventListener("screen_share_frame", (e) => {
        try {
          const data = JSON.parse(e.data);
          if (activeCode && String(data.shortCode) === String(activeCode)) {
            const img = document.getElementById("tftLiveScreenImg");
            const meta = document.getElementById("tftScreenMeta");
            if (img) img.src = data.imageBase64.startsWith("data:") ? data.imageBase64 : `data:image/jpeg;base64,${data.imageBase64}`;
            if (meta) meta.innerText = `🟢 LIVE: ${data.deviceName || "TV #" + activeCode} • Now Playing: ${data.currentAd || "Active Playlist"}`;
          }
        } catch {}
      });
    } catch {}
  }

  function buildModal() {
    if (document.getElementById("tftPlayerCategoryModal")) return;
    const modal = document.createElement("div");
    modal.id = "tftPlayerCategoryModal";
    modal.style.cssText = "display:none; position:fixed; inset:0; background:rgba(15,23,42,0.82); z-index:99999; overflow-y:auto; padding:24px; font-family:system-ui,-apple-system,sans-serif;";
    modal.innerHTML = `
      <div style="max-width:1050px; margin:0 auto; background:#ffffff; color:#0f172a; border-radius:14px; box-shadow:0 20px 60px rgba(0,0,0,0.45); overflow:hidden;">
        <div style="background:#0f172a; color:#fff; padding:18px 24px; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <h2 style="margin:0; font-size:20px; color:#facc15;">📺 Telugu Focus TV Ads Player — Remote Control & Screen Share</h2>
            <p style="margin:4px 0 0; font-size:12px; color:#cbd5e1;">Short Player Code ద్వారా ఏ డివైజ్ సెట్టింగ్స్ అయినా మార్చండి & లైవ్ స్క్రీన్ షేర్ చూడండి (< 5 సెకన్ల ఆటో-సింక్)</p>
          </div>
          <button id="tftCloseModalBtn" style="background:#ef4444; color:#fff; border:none; padding:8px 16px; border-radius:8px; font-weight:bold; cursor:pointer;">Close ✖</button>
        </div>

        <div style="padding:22px;">
          <!-- Short Player Code Search Bar -->
          <div style="background:#f1f5f9; padding:16px; border-radius:10px; border:1px solid #cbd5e1; display:flex; flex-wrap:wrap; gap:12px; align-items:center;">
            <div style="flex:1; min-width:240px;">
              <label style="display:block; font-size:13px; font-weight:bold; margin-bottom:5px;">Short Player Code ఎంటర్ చేయండి (ఉదా: 1, 2, 3...):</label>
              <input id="tftShortCodeInput" type="text" placeholder="Enter Short Player Code (e.g., 1 or 2)" style="width:100%; padding:10px 14px; font-size:16px; border:2px solid #2563eb; border-radius:8px; box-sizing:border-box;" />
            </div>
            <div style="display:flex; gap:10px; padding-top:20px; flex-wrap:wrap;">
              <button id="tftConnectDeviceBtn" style="background:#2563eb; color:#fff; border:none; padding:11px 20px; border-radius:8px; font-weight:bold; cursor:pointer;">🔍 Open Player Settings</button>
              <button id="tftForceSyncAllBtn" style="background:#16a34a; color:#fff; border:none; padding:11px 18px; border-radius:8px; font-weight:bold; cursor:pointer;">⚡ Sync Ads to All TVs Now (< 5s)</button>
            </div>
          </div>

          <!-- Device Settings & Screen Share Panel -->
          <div id="tftDevicePanel" style="display:none; margin-top:20px; border:1px solid #cbd5e1; border-radius:10px; padding:20px; background:#fff;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; border-bottom:1px solid #e2e8f0; padding-bottom:14px;">
              <div>
                <h3 id="tftDeviceTitle" style="margin:0; font-size:18px;">Device #1</h3>
                <span id="tftDeviceStatus" style="font-size:13px; font-weight:bold;"></span>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button id="tftStartScreenShareBtn" style="background:#7c3aed; color:#fff; border:none; padding:10px 16px; border-radius:8px; font-weight:bold; cursor:pointer;">🖥️ Live Screen Share (స్క్రీన్ షేరింగ్)</button>
                <button id="tftRestartPlayerBtn" style="background:#dc2626; color:#fff; border:none; padding:10px 14px; border-radius:8px; font-weight:bold; cursor:pointer;">🔄 Restart Player</button>
                <button id="tftClearCacheBtn" style="background:#d97706; color:#fff; border:none; padding:10px 14px; border-radius:8px; font-weight:bold; cursor:pointer;">🧹 Clear Cache</button>
              </div>
            </div>

            <!-- Live Screen Share Box -->
            <div id="tftScreenShareBox" style="display:none; margin-top:16px; background:#090d16; border-radius:10px; padding:14px; text-align:center;">
              <div style="display:flex; justify-content:space-between; align-items:center; color:#fff; margin-bottom:10px;">
                <span id="tftScreenMeta" style="font-size:13px; font-weight:bold; color:#4ade80;">📡 Connecting to Telugu Focus TV Ads Player screen...</span>
                <button id="tftStopScreenShareBtn" style="background:#ef4444; color:#fff; border:none; padding:5px 12px; border-radius:6px; cursor:pointer; font-size:12px;">Stop Share</button>
              </div>
              <img id="tftLiveScreenImg" src="" alt="Waiting for TV Player Screen..." style="width:100%; max-height:420px; object-fit:contain; background:#000; border-radius:6px;" />
            </div>

            <!-- Player Full Settings Form -->
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:15px; margin-top:18px;">
              <div>
                <label style="font-size:13px; font-weight:bold;">Device / TV Name:</label>
                <input id="tftDevName" type="text" style="width:100%; padding:9px; margin-top:4px; border:1px solid #cbd5e1; border-radius:6px; box-sizing:border-box;" />
              </div>
              <div>
                <label style="font-size:13px; font-weight:bold;">Screen Orientation:</label>
                <select id="tftDevOrientation" style="width:100%; padding:9px; margin-top:4px; border:1px solid #cbd5e1; border-radius:6px;">
                  <option value="landscape">Landscape (అడ్డంగా 16:9)</option>
                  <option value="portrait">Portrait (నిలువుగా 9:16)</option>
                </select>
              </div>
              <div>
                <label style="font-size:13px; font-weight:bold;">Video Fit Mode:</label>
                <select id="tftDevFitMode" style="width:100%; padding:9px; margin-top:4px; border:1px solid #cbd5e1; border-radius:6px;">
                  <option value="contain">Fit Screen (Contain)</option>
                  <option value="cover">Full Stretch (Cover)</option>
                </select>
              </div>
              <div>
                <label style="font-size:13px; font-weight:bold;">Player Volume: <span id="tftVolLabel">85%</span></label>
                <input id="tftDevVolume" type="range" min="0" max="100" value="85" oninput="document.getElementById('tftVolLabel').innerText=this.value+'%'" style="width:100%; margin-top:10px;" />
              </div>
              <div>
                <label style="font-size:13px; font-weight:bold;">Ticker Speed:</label>
                <input id="tftTickerSpeed" type="number" min="5" max="60" value="22" style="width:100%; padding:9px; margin-top:4px; border:1px solid #cbd5e1; border-radius:6px; box-sizing:border-box;" />
              </div>
              <div>
                <label style="font-size:13px; font-weight:bold;">Auto-Boot & Overlays:</label>
                <div style="margin-top:8px; font-size:13px; display:flex; gap:10px; flex-wrap:wrap;">
                  <label><input id="tftAutoBoot" type="checkbox" checked /> Auto-Boot</label>
                  <label><input id="tftShowLogo" type="checkbox" checked /> Watermark</label>
                  <label><input id="tftShowClock" type="checkbox" checked /> Clock</label>
                  <label><input id="tftTickerOn" type="checkbox" checked /> Ticker</label>
                </div>
              </div>
              <div style="grid-column: 1 / -1;">
                <label style="font-size:13px; font-weight:bold;">Emergency / Breaking Alert Banner Text (ఖాళీగా ఉంచితే ఆఫ్ అవుతుంది):</label>
                <input id="tftEmergencyText" type="text" placeholder="Type breaking message to show immediately on TV..." style="width:100%; padding:9px; margin-top:4px; border:1px solid #cbd5e1; border-radius:6px; box-sizing:border-box;" />
              </div>
            </div>

            <div style="margin-top:20px; display:flex; gap:12px;">
              <button id="tftSavePlayerSettingsBtn" style="background:#0f172a; color:#fff; border:none; padding:12px 26px; border-radius:8px; font-weight:bold; cursor:pointer; font-size:15px;">
                💾 Save & Push to Player Now (< 5s)
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("tftCloseModalBtn").onclick = () => {
      stopScreenSharePolling();
      modal.style.display = "none";
    };

    document.getElementById("tftConnectDeviceBtn").onclick = () => loadPlayerSettings();

    document.getElementById("tftForceSyncAllBtn").onclick = async () => {
      await fetch(`${API_BASE}/api/player-code/ALL/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceSync: true })
      });
      alert("⚡ అన్ని Telugu Focus TV Ads Player డివైజ్‌లకు 5 సెకండ్లలోపు అప్‌డేట్ పంపబడింది!");
    };

    document.getElementById("tftSavePlayerSettingsBtn").onclick = async () => {
      if (!activeCode) return;
      const emText = document.getElementById("tftEmergencyText").value.trim();
      const payload = {
        name: document.getElementById("tftDevName").value.trim() || `Telugu Focus TV #${activeCode}`,
        orientation: document.getElementById("tftDevOrientation").value,
        fitMode: document.getElementById("tftDevFitMode").value,
        volume: Number(document.getElementById("tftDevVolume").value),
        tickerSpeed: Number(document.getElementById("tftTickerSpeed").value),
        autoBootEnabled: document.getElementById("tftAutoBoot").checked,
        showLogo: document.getElementById("tftShowLogo").checked,
        showClock: document.getElementById("tftShowClock").checked,
        tickerEnabled: document.getElementById("tftTickerOn").checked,
        emergencyActive: emText.length > 0,
        emergencyText: emText
      };
      const resp = await fetch(`${API_BASE}/api/player-code/${encodeURIComponent(activeCode)}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (resp.ok) {
        alert(`✅ Short Player Code #${activeCode} సెట్టింగ్స్ సేవ్ అయ్యాయి! 5 సెకండ్లలోపు ప్లేయర్‌లో అప్‌డేట్ అవుతాయి.`);
      }
    };

    document.getElementById("tftRestartPlayerBtn").onclick = async () => {
      if (!activeCode) return;
      await fetch(`${API_BASE}/api/player-code/${encodeURIComponent(activeCode)}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remoteCommand: "REBOOT_PLAYER" })
      });
      alert(`🔄 Short Player Code #${activeCode} కు Restart కమాండ్ పంపబడింది!`);
    };

    document.getElementById("tftClearCacheBtn").onclick = async () => {
      if (!activeCode) return;
      await fetch(`${API_BASE}/api/player-code/${encodeURIComponent(activeCode)}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ remoteCommand: "CLEAR_CACHE" })
      });
      alert(`🧹 Short Player Code #${activeCode} కు Clear Cache కమాండ్ పంపబడింది!`);
    };

    document.getElementById("tftStartScreenShareBtn").onclick = async () => {
      if (!activeCode) return;
      document.getElementById("tftScreenShareBox").style.display = "block";
      await fetch(`${API_BASE}/api/player-code/${encodeURIComponent(activeCode)}/screen-share/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: true })
      });
      startScreenSharePolling();
    };

    document.getElementById("tftStopScreenShareBtn").onclick = async () => {
      stopScreenSharePolling();
      document.getElementById("tftScreenShareBox").style.display = "none";
      if (activeCode) {
        await fetch(`${API_BASE}/api/player-code/${encodeURIComponent(activeCode)}/screen-share/request`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ active: false })
        });
      }
    };
  }

  async function loadPlayerSettings() {
    const code = document.getElementById("tftShortCodeInput").value.trim();
    if (!code) return alert("దయచేసి Short Player Code ఎంటర్ చేయండి (ఉదా: 1, 2)");
    activeCode = code;

    const resp = await fetch(`${API_BASE}/api/player-code/${encodeURIComponent(code)}/settings`);
    const data = await resp.json();
    const panel = document.getElementById("tftDevicePanel");
    panel.style.display = "block";

    const sc = data.screen;
    const sys = data.settings || {};
    document.getElementById("tftDeviceTitle").innerText = sc
      ? `${sc.name} (Short Player Code: ${code})`
      : `Short Player Code: ${code} (కొత్త డివైజ్ సెటప్)`;
    document.getElementById("tftDeviceStatus").innerHTML = sc
      ? `<span style="color:#16a34a;">🟢 Connected • Last Seen: ${sc.lastSeen || "Active"}</span>`
      : `<span style="color:#d97706;">🟡 ఈ కోడ్‌తో సెట్టింగ్స్ సేవ్ చేస్తే ప్లేయర్ ఆటోమేటిక్‌గా తీసుకుంటుంది</span>`;

    document.getElementById("tftDevName").value = sc?.name || `Telugu Focus TV #${code}`;
    document.getElementById("tftDevOrientation").value = sc?.orientation || "landscape";
    document.getElementById("tftDevFitMode").value = sc?.fitMode || "contain";
    const vol = sc?.volume ?? sys.masterVolume ?? 85;
    document.getElementById("tftDevVolume").value = vol;
    document.getElementById("tftVolLabel").innerText = vol + "%";
    document.getElementById("tftTickerSpeed").value = sys.tickerSpeed || 22;
    document.getElementById("tftAutoBoot").checked = sys.autoBootEnabled !== false;
    document.getElementById("tftShowLogo").checked = sys.showWatermark !== false;
    document.getElementById("tftShowClock").checked = sys.showClock !== false;
    document.getElementById("tftTickerOn").checked = sys.tickerEnabled !== false;
    document.getElementById("tftEmergencyText").value = sys.emergencyActive ? (sys.emergencyText || "") : "";
  }

  function startScreenSharePolling() {
    stopScreenSharePolling();
    screenShareTimer = setInterval(async () => {
      if (!activeCode) return;
      try {
        const resp = await fetch(`${API_BASE}/api/player-code/${encodeURIComponent(activeCode)}/screen-share/live`);
        const data = await resp.json();
        if (data.frame && data.frame.imageBase64) {
          const img = document.getElementById("tftLiveScreenImg");
          const meta = document.getElementById("tftScreenMeta");
          if (img) img.src = data.frame.imageBase64.startsWith("data:") ? data.frame.imageBase64 : `data:image/jpeg;base64,${data.frame.imageBase64}`;
          if (meta) meta.innerText = `🟢 LIVE: ${data.frame.deviceName} • Now Playing: ${data.frame.currentAd || "Ads"}`;
        }
      } catch {}
    }, 1500);
  }

  function stopScreenSharePolling() {
    if (screenShareTimer) {
      clearInterval(screenShareTimer);
      screenShareTimer = null;
    }
  }

  function injectCategoryButton() {
    buildModal();
    connectAdminRealtime();

    const timer = setInterval(() => {
      if (document.getElementById("tftCategory19Btn")) {
        clearInterval(timer);
        return;
      }
      // Sidebar లోని "Users, Password & Backup" తర్వాత 19వ కేటగిరీగా జత చేయడం
      const navContainer = document.querySelector("aside nav, aside ul, .sidebar nav, .sidebar ul, nav");
      if (navContainer) {
        const btn = document.createElement("button");
        btn.id = "tftCategory19Btn";
        btn.type = "button";
        btn.innerHTML = "📺 Telugu Focus TV Ads Player";
        btn.style.cssText = "width:100%; margin-top:8px; padding:11px 14px; background:linear-gradient(90deg,#1d4ed8,#7c3aed); color:#fff; border:none; border-radius:8px; font-weight:bold; font-size:13px; cursor:pointer; text-align:left; box-shadow:0 4px 12px rgba(37,99,235,0.3);";
        btn.onclick = () => {
          document.getElementById("tftPlayerCategoryModal").style.display = "block";
        };
        navContainer.appendChild(btn);
        clearInterval(timer);
      }
    }, 800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectCategoryButton);
  } else {
    injectCategoryButton();
  }
})();
