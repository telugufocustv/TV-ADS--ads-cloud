// Custom Date & Time Placement Control in 10. Brand & Layout
  function injectClockCustomizer() {
    if (document.getElementById("tftClockCustomBox")) return;
    const brandHeading = Array.from(document.querySelectorAll("h1, h2, h3")).find(
      el => (el.textContent || "").includes("Brand & Layout")
    );
    if (!brandHeading) return;

    const box = document.createElement("div");
    box.id = "tftClockCustomBox";
    box.style.cssText =
      "background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:12px 16px;margin:10px 0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;";
    box.innerHTML = `
      <div>
        <strong style="color:#1e3a8a;font-size:13px;">🕒 Player Date &amp; Time Placement (No Black Bar)</strong>
        <div style="font-size:11px;color:#475569;">ప్లేయర్ స్క్రీన్‌లో తేదీ &amp; సమయం ఏ మూల కనిపించాలో ఎంచుకోండి</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <select id="tftClockPosSel" style="padding:6px 10px;border-radius:6px;border:1px solid #93c5fd;font-weight:700;font-size:12px;">
          <option value="top-right">Top Right (కుడి పై మూల)</option>
          <option value="top-left">Top Left (ఎడమ పై మూల)</option>
          <option value="bottom-right">Bottom Right (కుడి కింది మూల)</option>
          <option value="bottom-left">Bottom Left (ఎడమ కింది మూల)</option>
        </select>
        <input type="color" id="tftClockColorInp" value="#ffffff" title="Clock Text Color" style="width:34px;height:30px;border:none;cursor:pointer;" />
        <button id="tftSaveClockPosBtn" type="button" style="background:#2563eb;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">Save Clock Style</button>
      </div>
    `;
    brandHeading.parentElement.insertAdjacentElement("afterend", box);

    document.getElementById("tftSaveClockPosBtn").onclick = async () => {
      const token = localStorage.getItem("token") || sessionStorage.getItem("token") || "";
      const clockPosition = document.getElementById("tftClockPosSel").value;
      const clockColor = document.getElementById("tftClockColorInp").value;
      await fetch("/api/system-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ clockPosition, clockColor, showClock: true })
      });
      showToast("✓ Clock Placement Saved & Synced (<5s)!", "#15803d");
    };
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectClockCustomizer();
    new MutationObserver(injectClockCustomizer).observe(document.body, { childList: true, subtree: true });
  });
