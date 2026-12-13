/* === TFT ADS MANAGER PRO: REAL-TIME PLAYER SYNC DASHBOARD & REMOTE CONTROLS === */
(function () {
  if (window.__TFT_SYNC_DASHBOARD_V1__) return;
  window.__TFT_SYNC_DASHBOARD_V1__ = true;

  function getToken() {
    return localStorage.getItem("token") || sessionStorage.getItem("token") || "";
  }

  function statusBadgeHtml(status) {
    const map = {
      Synced: { bg: "#dcfce7", fg: "#166534", dot: "#22c55e" },
      "Sync Pending": { bg: "#fef9c3", fg: "#854d0e", dot: "#eab308" },
      "Downloading Media": { bg: "#dbeafe", fg: "#1e40af", dot: "#3b82f6" },
      "Applying Update": { bg: "#e0e7ff", fg: "#3730a3", dot: "#6366f1" },
      "Sync Failed": { bg: "#fee2e2", fg: "#991b1b", dot: "#ef4444" },
      Offline: { bg: "#f1f5f9", fg: "#475569", dot: "#94a3b8" }
    };
    const st = map[status] || map.Offline;
    return `<span style="display:inline-flex;align-items:center;gap:6px;background:${st.bg};color:${st.fg};padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;">
      <span style="width:7px;height:7px;border-radius:50%;background:${st.dot};"></span>${status}
    </span>`;
  }

  async function sendRemoteCmd(screenCode, command) {
    const token = getToken();
    await fetch(`/api/screens/${encodeURIComponent(screenCode)}/command`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ command })
    });
    refreshSyncDashboardTable();
  }

  async function refreshSyncDashboardTable() {
    const tbody = document.getElementById("tftSyncDashBody");
    const metaEl = document.getElementById("tftSyncDashMeta");
    if (!tbody) return;

    try {
      const token = getToken();
      const res = await fetch(`/api/sync/dashboard?t=${Date.now()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (!data.ok) return;

      if (metaEl) {
        metaEl.textContent = `Global Revision: #${data.latestRevision} • Live SSE Streams: ${data.activeSseConnections} • Total Devices: ${data.devices.length}`;
      }

      tbody.innerHTML = data.devices
        .map(
          d => `
        <tr>
          <td><strong>${d.screenName}</strong> <span style="color:#64748b;font-size:11px;">(Code: ${d.screenCode})</span></td>
          <td>${d.areaName} / ${d.zone}</td>
          <td>${statusBadgeHtml(d.status)}</td>
          <td style="font-size:12px;">${d.lastSyncAt ? new Date(d.lastSyncAt).toLocaleString("en-IN") : "Never"}</td>
          <td style="font-size:12px;font-family:monospace;">v${d.contentVersion || 0} (APK ${d.appVersion})</td>
          <td style="font-size:12px;color:#dc2626;">${d.latestError || "—"}</td>
          <td>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <button data-code="${d.screenCode}" data-cmd="PAUSE" class="tftCmdBtn" style="background:#f59e0b;color:#fff;border:none;padding:3px 8px;border-radius:5px;font-size:11px;cursor:pointer;">⏸ Pause</button>
              <button data-code="${d.screenCode}" data-cmd="RESUME" class="tftCmdBtn" style="background:#16a34a;color:#fff;border:none;padding:3px 8px;border-radius:5px;font-size:11px;cursor:pointer;">▶ Resume</button>
              <button data-code="${d.screenCode}" data-cmd="REFRESH" class="tftCmdBtn" style="background:#2563eb;color:#fff;border:none;padding:3px 8px;border-radius:5px;font-size:11px;cursor:pointer;">🔄 Refresh</button>
              <button data-code="${d.screenCode}" data-cmd="RESTART" class="tftCmdBtn" style="background:#dc2626;color:#fff;border:none;padding:3px 8px;border-radius:5px;font-size:11px;cursor:pointer;">⚡ Restart</button>
            </div>
          </td>
        </tr>
      `
        )
        .join("");

      tbody.querySelectorAll(".tftCmdBtn").forEach(btn => {
        btn.onclick = () => sendRemoteCmd(btn.dataset.code, btn.dataset.cmd);
      });
    } catch {}
  }

  function injectSyncDashboardPanel() {
    if (document.getElementById("tftGlobalSyncPanel")) return;
    const anchor = Array.from(document.querySelectorAll("h1, h2, h3")).find(el =>
      /TV Screen Status Across All Cities|19\. Telugu Focus TV Ads Player/i.test(el.textContent || "")
    );
    if (!anchor || !anchor.parentElement) return;

    const panel = document.createElement("div");
    panel.id = "tftGlobalSyncPanel";
    panel.style.cssText =
      "background:#fff;border:1.5px solid #93c5fd;border-radius:12px;padding:14px 16px;margin:12px 0;box-shadow:0 3px 12px rgba(15,23,42,0.06);";
    panel.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;color:#1e3a8a;font-size:15px;">⚡ Global Real-Time Player Sync Dashboard (10,000-Device Engine)</h3>
          <div id="tftSyncDashMeta" style="font-size:12px;color:#475569;margin-top:2px;">Connecting telemetry...</div>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="tftPushAllSyncBtn" type="button" style="background:#16a34a;color:#fff;border:none;padding:6px 12px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;">🚀 Sync All Devices Now</button>
          <button id="tftRefreshDashBtn" type="button" style="background:#2563eb;color:#fff;border:none;padding:6px 12px;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;">↻ Refresh Status</button>
        </div>
      </div>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>Device / TV</th>
              <th>Area / Zone</th>
              <th>Sync Status</th>
              <th>Last Successful Sync</th>
              <th>Content Version</th>
              <th>Latest Error</th>
              <th>Remote Control</th>
            </tr>
          </thead>
          <tbody id="tftSyncDashBody"></tbody>
        </table>
      </div>
    `;

    anchor.parentElement.appendChild(panel);
    document.getElementById("tftRefreshDashBtn").onclick = refreshSyncDashboardTable;
    document.getElementById("tftPushAllSyncBtn").onclick = async () => {
      const token = getToken();
      await fetch("/api/sync/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ category: "manual_all_sync", scope: "ALL" })
      });
      refreshSyncDashboardTable();
    };

    refreshSyncDashboardTable();
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectSyncDashboardPanel();
    new MutationObserver(injectSyncDashboardPanel).observe(document.body, { childList: true, subtree: true });
    setInterval(refreshSyncDashboardTable, 4000);
  });
})();