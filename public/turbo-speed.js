/* === TFT ADS MANAGER PRO: MULTI-AD STUDIO + CLOCK PLACEMENT CUSTOMIZER + <5s SYNC === */
(function () {
  if (window.__TFT_MULTI_STUDIO_V8__) return;
  window.__TFT_MULTI_STUDIO_V8__ = true;

  function getAuthToken() {
    return localStorage.getItem("token") || sessionStorage.getItem("token") || "";
  }

  function showToast(msg, bg = "#0f172a") {
    let el = document.getElementById("tftTurboToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "tftTurboToast";
      el.style.cssText =
        "position:fixed;bottom:18px;right:18px;background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;font-weight:700;z-index:999999;box-shadow:0 6px 20px rgba(0,0,0,0.3);transition:opacity 0.2s;pointer-events:none;";
      document.body.appendChild(el);
    }
    el.style.background = bg;
    el.textContent = msg;
    el.style.opacity = "1";
    clearTimeout(el._tm);
    el._tm = setTimeout(() => { el.style.opacity = "0"; }, 2800);
  }

  function applyBgRemovalUrl(rawUrl, mode, isVideo) {
    if (!rawUrl || !mode || mode === "none") return rawUrl;
    if (!rawUrl.includes("res.cloudinary.com")) return rawUrl;
    if (mode === "greenscreen") {
      return isVideo
        ? rawUrl.replace("/video/upload/", "/video/upload/e_make_transparent:20:00ff00/")
        : rawUrl.replace("/image/upload/", "/image/upload/e_make_transparent:20:00ff00/");
    }
    if (mode === "ai_bg_remove") {
      return isVideo
        ? rawUrl.replace("/video/upload/", "/video/upload/e_background_removal/")
        : rawUrl.replace("/image/upload/", "/image/upload/e_background_removal/");
    }
    return rawUrl;
  }

  async function uploadSingleToCloud(file) {
    const sigResp = await fetch("/api/cloudinary/sign");
    const sig = await sigResp.json();
    if (!sig.ok) throw new Error(sig.error || "Cloudinary keys missing");

    const fd = new FormData();
    fd.append("file", file);
    fd.append("api_key", sig.apiKey);
    fd.append("timestamp", sig.timestamp);
    fd.append("signature", sig.signature);
    fd.append("folder", sig.folder);

    const upRes = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`, {
      method: "POST",
      body: fd
    });
    const upJson = await upRes.json();
    if (!upJson.secure_url) throw new Error("Upload failed");
    return upJson;
  }

  // Date & Time Custom Placement Box (10. Brand & Layout & 19. Player లో కనిపిస్తుంది)
  function injectClockPlacementControl() {
    if (document.getElementById("tftClockPlacementCard")) return;
    const heading = Array.from(document.querySelectorAll("h1, h2, h3")).find(el =>
      /Brand & Layout|Telugu Focus TV Ads Player/i.test(el.textContent || "")
    );
    if (!heading || !heading.parentElement) return;

    const savedPos = localStorage.getItem("tft_clock_position") || "top-left";
    const box = document.createElement("div");
    box.id = "tftClockPlacementCard";
    box.style.cssText =
      "background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:10px 14px;margin:8px 0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;";
    box.innerHTML = `
      <div style="font-size:13px;font-weight:700;color:#1e3a8a;">
        🕒 Player Date &amp; Time Placement (No Black Bar):
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <select id="tftClockPosSelect" style="padding:6px 10px;border-radius:6px;border:1px solid #3b82f6;font-weight:700;font-size:12px;">
          <option value="top-left" ${savedPos === "top-left" ? "selected" : ""}>Top Left Corner</option>
          <option value="top-right" ${savedPos === "top-right" ? "selected" : ""}>Top Right Corner</option>
          <option value="top-center" ${savedPos === "top-center" ? "selected" : ""}>Top Center</option>
          <option value="bottom-left" ${savedPos === "bottom-left" ? "selected" : ""}>Bottom Left (Above Ticker)</option>
          <option value="bottom-right" ${savedPos === "bottom-right" ? "selected" : ""}>Bottom Right (Above Ticker)</option>
        </select>
        <button id="saveClockPosBtn" type="button" style="background:#16a34a;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">
          💾 Apply to All TVs (<5s)
        </button>
      </div>
    `;
    heading.parentElement.appendChild(box);

    document.getElementById("saveClockPosBtn").onclick = async () => {
      const pos = document.getElementById("tftClockPosSelect").value;
      localStorage.setItem("tft_clock_position", pos);
      const token = getAuthToken();
      await fetch("/api/system-settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ clockPosition: pos })
      });
      showToast(`✓ Date & Time moved to ${pos} on all TVs (<5s)!`, "#15803d");
    };
  }

  // Multi-Ad Full-Detail Modal
  async function openMultiAdFullStudio() {
    const existing = document.getElementById("tftMultiAdModal");
    if (existing) existing.remove();

    const token = getAuthToken();
    const stateRes = await fetch("/api/state", {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    const stateData = await stateRes.json();
    const screens = stateData.screens || [];
    const playlists = stateData.playlists || [];
    const existingAds = stateData.ads || [];

    const redappaScreen = screens.find(s => /redappa|redeppa|tirupathi|tirupati/i.test(s.name || "")) || screens[0];

    let draftRows = [
      {
        uid: "row_" + Date.now(),
        name: "",
        client: "",
        hrs: 0,
        mins: 0,
        secs: 15,
        bgRemoval: "none",
        file: null,
        mediaUrl: "",
        previewUrl: "",
        isVideo: true
      }
    ];

    const modal = document.createElement("div");
    modal.id = "tftMultiAdModal";
    modal.style.cssText =
      "position:fixed;inset:0;background:rgba(15,23,42,0.75);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(3px);";

    modal.innerHTML = `
      <div style="background:#fff;width:100%;max-width:1080px;max-height:92vh;border-radius:16px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.4);">
        <div style="background:#1e3a8a;color:#fff;padding:14px 20px;display:flex;align-items:center;justify-content:space-between;">
          <div>
            <h2 style="margin:0;font-size:18px;">📺 Multi-Ad Full-Detail Upload &amp; TV Assign Studio (10+ Ads)</h2>
            <p style="margin:2px 0 0;font-size:12px;color:#bfdbfe;">Title, Client, Hrs:Min:Sec, Green Screen / BG Removal, Option A / Option B, Live Preview &amp; Target TV</p>
          </div>
          <button id="closeMultiModal" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer;">✕ Close</button>
        </div>

        <div style="background:#eff6ff;padding:12px 20px;border-bottom:1px solid #dbeafe;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;">
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
            <label style="font-size:13px;font-weight:700;color:#1e3a8a;">📍 Target TV / Shop:</label>
            <select id="targetScreenSelect" style="padding:7px 12px;border-radius:8px;border:1px solid #93c5fd;font-weight:700;font-size:13px;">
              ${screens.map(sc => `<option value="${sc.id}" ${redappaScreen && sc.id === redappaScreen.id ? "selected" : ""}>${sc.name} (Code: ${sc.shortCode || "1"})</option>`).join("")}
              <option value="ALL">ALL TVs (అన్ని టీవీలలో ప్లే అవ్వాలి)</option>
            </select>
            <label style="font-size:12px;color:#1e40af;display:flex;align-items:center;gap:5px;font-weight:600;">
              <input type="checkbox" id="keepExistingAdsChk" checked /> పాత యాడ్స్‌తో పాటు ఇవన్నీ వరుసగా ప్లే అవ్వాలి
            </label>
          </div>
          <div style="display:flex;gap:8px;">
            <label style="background:#0284c7;color:#fff;padding:7px 12px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">
              📁 Select 10+ Files at Once
              <input type="file" id="multiPickInput" multiple accept="video/*,image/*" style="display:none;" />
            </label>
            <button id="addBlankAdRowBtn" style="background:#16a34a;color:#fff;border:none;padding:7px 12px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;">+ Add Another Ad Row</button>
          </div>
        </div>

        <div id="multiAdRowsContainer" style="padding:16px 20px;overflow-y:auto;flex:1;display:flex;flex-direction:column;gap:14px;background:#f8fafc;"></div>

        <div style="padding:12px 20px;background:#fff;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
          <span id="multiAdCountLabel" style="font-size:13px;font-weight:700;color:#334155;">Total Ads Ready: 1</span>
          <button id="saveAllMultiAdsBtn" style="background:#2563eb;color:#fff;border:none;padding:10px 22px;border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;">
            💾 Save All Ads &amp; Sync to Selected TV (<5s Live)
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    function renderRows() {
      const container = document.getElementById("multiAdRowsContainer");
      document.getElementById("multiAdCountLabel").textContent = `Total Ads Ready: ${draftRows.length}`;
      container.innerHTML = draftRows
        .map(
          (r, idx) => `
        <div style="background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;border-bottom:1px solid #f1f5f9;padding-bottom:6px;">
            <strong style="color:#1e3a8a;font-size:14px;">Ad #${idx + 1} Details</strong>
            <div style="display:flex;gap:6px;">
              <button class="rowClearBtn" data-idx="${idx}" style="background:#f59e0b;color:#fff;border:none;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">↺ Change / Reset</button>
              ${draftRows.length > 1 ? `<button class="rowDelBtn" data-idx="${idx}" style="background:#ef4444;color:#fff;border:none;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">🗑 Delete</button>` : ""}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:14px;">
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                  <label style="font-size:11px;font-weight:700;color:#475569;">Ad Title *</label>
                  <input type="text" class="inpTitle" data-idx="${idx}" value="${r.name}" placeholder="Ad Title" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;" />
                </div>
                <div>
                  <label style="font-size:11px;font-weight:700;color:#475569;">Advertiser / Client Name (Optional)</label>
                  <input type="text" class="inpClient" data-idx="${idx}" value="${r.client}" placeholder="Client Name" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;" />
                </div>
              </div>

              <div>
                <label style="font-size:11px;font-weight:700;color:#475569;">⏱ Video / Ad Duration — Hours : Minutes : Seconds</label>
                <div style="display:flex;gap:8px;align-items:center;margin-top:3px;">
                  <input type="number" min="0" max="23" class="inpHrs" data-idx="${idx}" value="${r.hrs}" style="width:65px;padding:6px;text-align:center;border:1px solid #cbd5e1;border-radius:6px;" /> <span>Hrs</span>
                  <input type="number" min="0" max="59" class="inpMins" data-idx="${idx}" value="${r.mins}" style="width:65px;padding:6px;text-align:center;border:1px solid #cbd5e1;border-radius:6px;" /> <span>Min</span>
                  <input type="number" min="1" max="59" class="inpSecs" data-idx="${idx}" value="${r.secs}" style="width:65px;padding:6px;text-align:center;border:1px solid #cbd5e1;border-radius:6px;" /> <span>Sec</span>
                </div>
              </div>

              <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:8px;border-radius:8px;">
                <label style="font-size:11px;font-weight:700;color:#166534;">🟢 Green Screen &amp; Photo/Video Background Removal:</label>
                <select class="inpBg" data-idx="${idx}" style="width:100%;padding:6px 8px;margin-top:4px;border:1px solid #86efac;border-radius:6px;font-size:12px;">
                  <option value="none" ${r.bgRemoval === "none" ? "selected" : ""}>Normal (No Background Removal)</option>
                  <option value="greenscreen" ${r.bgRemoval === "greenscreen" ? "selected" : ""}>🟢 Chroma Key Green Screen Removal</option>
                  <option value="ai_bg_remove" ${r.bgRemoval === "ai_bg_remove" ? "selected" : ""}>✨ AI Auto Background Removal</option>
                </select>
              </div>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div>
                  <label style="font-size:11px;font-weight:700;color:#1e3a8a;">Option A: Upload / Replace Video or Image</label>
                  <input type="file" class="inpFile" data-idx="${idx}" accept="video/*,image/*" style="width:100%;font-size:11px;margin-top:3px;" />
                  ${r.file ? `<div style="font-size:11px;color:#16a34a;margin-top:2px;">✓ ${r.file.name}</div>` : ""}
                </div>
                <div>
                  <label style="font-size:11px;font-weight:700;color:#1e3a8a;">Option B: Paste Social Media / Video URL</label>
                  <input type="text" class="inpUrl" data-idx="${idx}" value="${r.mediaUrl}" placeholder="YouTube, Instagram, MP4..." style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;margin-top:3px;" />
                </div>
              </div>
            </div>

            <div style="background:#0f172a;border-radius:10px;padding:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:175px;">
              <div style="font-size:11px;color:#94a3b8;margin-bottom:4px;">👁 Live Media Preview</div>
              ${
                r.previewUrl
                  ? r.isVideo
                    ? `<video src="${r.previewUrl}" controls muted playsinline style="max-height:150px;width:100%;border-radius:6px;background:#000;"></video>`
                    : `<img src="${r.previewUrl}" style="max-height:150px;width:auto;border-radius:6px;" />`
                  : `<div style="color:#64748b;font-size:12px;text-align:center;">Select File (Option A) or Paste URL (Option B)</div>`
              }
            </div>
          </div>
        </div>
      `
        )
        .join("");

      container.querySelectorAll(".inpTitle").forEach(el => (el.oninput = e => (draftRows[e.target.dataset.idx].name = e.target.value)));
      container.querySelectorAll(".inpClient").forEach(el => (el.oninput = e => (draftRows[e.target.dataset.idx].client = e.target.value)));
      container.querySelectorAll(".inpHrs").forEach(el => (el.oninput = e => (draftRows[e.target.dataset.idx].hrs = Number(e.target.value || 0))));
      container.querySelectorAll(".inpMins").forEach(el => (el.oninput = e => (draftRows[e.target.dataset.idx].mins = Number(e.target.value || 0))));
      container.querySelectorAll(".inpSecs").forEach(el => (el.oninput = e => (draftRows[e.target.dataset.idx].secs = Number(e.target.value || 15))));
      container.querySelectorAll(".inpBg").forEach(el => (el.onchange = e => (draftRows[e.target.dataset.idx].bgRemoval = e.target.value)));

      container.querySelectorAll(".inpFile").forEach(el => {
        el.onchange = e => {
          const i = Number(e.target.dataset.idx);
          const f = e.target.files[0];
          if (!f) return;
          draftRows[i].file = f;
          draftRows[i].isVideo = f.type.startsWith("video/") || /\.(mp4|mov|mkv|avi|webm|3gp)$/i.test(f.name);
          draftRows[i].previewUrl = URL.createObjectURL(f);
          if (!draftRows[i].name) draftRows[i].name = f.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
          renderRows();
        };
      });

      container.querySelectorAll(".inpUrl").forEach(el => {
        el.onchange = e => {
          const i = Number(e.target.dataset.idx);
          const val = e.target.value.trim();
          draftRows[i].mediaUrl = val;
          draftRows[i].previewUrl = val;
          draftRows[i].isVideo = !/\.(jpg|jpeg|png|webp|gif)$/i.test(val);
          renderRows();
        };
      });

      container.querySelectorAll(".rowClearBtn").forEach(el => {
        el.onclick = e => {
          const i = Number(e.target.dataset.idx);
          draftRows[i] = { uid: "row_" + Date.now(), name: "", client: "", hrs: 0, mins: 0, secs: 15, bgRemoval: "none", file: null, mediaUrl: "", previewUrl: "", isVideo: true };
          renderRows();
        };
      });

      container.querySelectorAll(".rowDelBtn").forEach(el => {
        el.onclick = e => {
          const i = Number(e.target.dataset.idx);
          draftRows.splice(i, 1);
          renderRows();
        };
      });
    }

    renderRows();

    document.getElementById("closeMultiModal").onclick = () => modal.remove();
    document.getElementById("addBlankAdRowBtn").onclick = () => {
      draftRows.push({ uid: "row_" + Date.now(), name: "", client: "", hrs: 0, mins: 0, secs: 15, bgRemoval: "none", file: null, mediaUrl: "", previewUrl: "", isVideo: true });
      renderRows();
    };

    document.getElementById("multiPickInput").onchange = e => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      if (draftRows.length === 1 && !draftRows[0].file && !draftRows[0].mediaUrl && !draftRows[0].name) {
        draftRows = [];
      }
      files.forEach((f, idx) => {
        const isVid = f.type.startsWith("video/") || /\.(mp4|mov|mkv|avi|webm|3gp)$/i.test(f.name);
        draftRows.push({
          uid: `row_${Date.now()}_${idx}`,
          name: f.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " "),
          client: "Redappa Shop Tirupathi",
          hrs: 0,
          mins: 0,
          secs: 15,
          bgRemoval: "none",
          file: f,
          mediaUrl: "",
          previewUrl: URL.createObjectURL(f),
          isVideo: isVid
        });
      });
      renderRows();
    };

    document.getElementById("saveAllMultiAdsBtn").onclick = async () => {
      const validRows = draftRows.filter(r => r.file || r.mediaUrl);
      if (!validRows.length) return alert("కనీసం ఒక Ad కు File (Option A) లేదా URL (Option B) ఇవ్వండి.");

      const btn = document.getElementById("saveAllMultiAdsBtn");
      btn.disabled = true;
      btn.textContent = "⏳ Uploading & Syncing All Ads...";

      const newlyCreatedIds = [];
      const newAdObjects = [];

      for (let i = 0; i < validRows.length; i++) {
        const r = validRows[i];
        const totalSec = Math.max(1, r.hrs * 3600 + r.mins * 60 + r.secs);
        showToast(`⚡ Saving Ad ${i + 1} / ${validRows.length}: ${r.name || "Ad"}...`, "#1d4ed8");

        let finalUrl = r.mediaUrl;
        let fileKey = "";
        let fileSize = 0;
        let isSocial = false;

        if (r.file) {
          const cloud = await uploadSingleToCloud(r.file);
          finalUrl = applyBgRemovalUrl(cloud.secure_url, r.bgRemoval, r.isVideo);
          fileKey = cloud.public_id;
          fileSize = r.file.size;
        } else if (finalUrl) {
          const resMedia = await fetch(`/api/resolve-media?url=${encodeURIComponent(finalUrl)}`).then(x => x.json()).catch(() => ({ url: finalUrl }));
          finalUrl = applyBgRemovalUrl(resMedia.url || finalUrl, r.bgRemoval, r.isVideo);
          isSocial = resMedia.type === "youtube" || resMedia.type === "iframe";
        }

        const adObj = {
          id: `ad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: r.name || `Tirupathi Ad ${i + 1}`,
          client: r.client || "Redappa Shop Tirupathi",
          duration: totalSec,
          bgRemoval: r.bgRemoval,
          fileUrl: finalUrl,
          fileKey,
          fileType: r.isVideo ? "video/mp4" : "image/png",
          fileSize,
          isSocial,
          enabled: true,
          createdAt: new Date().toISOString()
        };
        newAdObjects.push(adObj);
        newlyCreatedIds.push(adObj.id);
      }

      const updatedAdsList = [...newAdObjects, ...existingAds];
      await fetch("/api/ads", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(updatedAdsList)
      });

      const targetScreenId = document.getElementById("targetScreenSelect").value;
      const keepOld = document.getElementById("keepExistingAdsChk").checked;

      if (targetScreenId !== "ALL") {
        const targetScr = screens.find(s => String(s.id) === String(targetScreenId));
        if (targetScr) {
          let pl = playlists.find(p => String(p.id) === String(targetScr.playlistId));
          if (!pl) {
            pl = { id: `pl_${Date.now()}`, name: `${targetScr.name} Playlist`, adIds: [] };
            playlists.push(pl);
          }
          pl.adIds = keepOld ? Array.from(new Set([...(pl.adIds || []), ...newlyCreatedIds])) : newlyCreatedIds;

          await fetch("/api/playlists", {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(playlists)
          });

          const nextScreens = screens.map(s => (String(s.id) === String(targetScr.id) ? { ...s, playlistId: pl.id } : s));
          await fetch("/api/screens", {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(nextScreens)
          });
        }
      }

      showToast(`✓ ${newlyCreatedIds.length} Ads Added & Live on TV (<5s)!`, "#15803d");
      setTimeout(() => location.reload(), 700);
    };
  }

  function injectStudioButton() {
    injectClockPlacementControl();
    if (document.getElementById("openMultiStudioBtn")) return;
    const bulkHeading = Array.from(document.querySelectorAll("*")).find(
      el => el.children.length === 0 && (el.textContent || "").includes("Bulk Upload")
    );
    if (bulkHeading && bulkHeading.parentElement) {
      const btn = document.createElement("button");
      btn.id = "openMultiStudioBtn";
      btn.type = "button";
      btn.textContent = "➕ Multi-Ad Full Editor (10+ Ads with Title, Duration, BG Removal & TV Assign)";
      btn.style.cssText =
        "margin-left:12px;background:#16a34a;color:#fff;border:none;padding:7px 14px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(22,163,74,0.3);";
      btn.onclick = openMultiAdFullStudio;
      bulkHeading.parentElement.appendChild(btn);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectStudioButton();
    new MutationObserver(injectStudioButton).observe(document.body, { childList: true, subtree: true });
  });
})();
