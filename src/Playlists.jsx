import { useState } from "react";

export default function Playlists({ data, reload, api, Modal, Field }) {
  const playlists = data.playlists || [];
  const ads = data.ads || [];
  const screens = data.screens || [];
  const areas = data.areas || [];

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: "", adIds: [], shufflePlay: false });
  const [search, setSearch] = useState("");

  const [assignModalPl, setAssignModalPl] = useState(null);
  const [selectedTvIds, setSelectedTvIds] = useState([]);

  const [allTvSelectedAdIds, setAllTvSelectedAdIds] = useState([]);
  const [singleAllTvAdId, setSingleAllTvAdId] = useState("");
  const [busyAllTv, setBusyAllTv] = useState(false);

  function toggleAd(adId, checked) {
    setForm(curr => ({
      ...curr,
      adIds: checked ? [...curr.adIds, adId] : curr.adIds.filter(id => id !== adId),
    }));
  }

  function moveAdOrder(index, direction) {
    setForm(curr => {
      const arr = [...curr.adIds];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= arr.length) return curr;
      const temp = arr[index];
      arr[index] = arr[targetIndex];
      arr[targetIndex] = temp;
      return { ...curr, adIds: arr };
    });
  }

  function setAdPosition(oldIndex, newPos1Based) {
    const pos = Math.max(1, Math.min(form.adIds.length, Number(newPos1Based) || 1)) - 1;
    setForm(curr => {
      const arr = [...curr.adIds];
      const [moved] = arr.splice(oldIndex, 1);
      arr.splice(pos, 0, moved);
      return { ...curr, adIds: arr };
    });
  }

  function openCreateModal() {
    setEditingId(null);
    setForm({ name: "", adIds: [], shufflePlay: false });
    setOpen(true);
  }

  function openEditModal(pl) {
    setEditingId(pl.id);
    setForm({
      name: pl.name,
      adIds: [...(pl.adIds || [])],
      shufflePlay: Boolean(pl.shufflePlay)
    });
    setOpen(true);
  }

  async function duplicatePlaylist(pl) {
    const copyName = prompt("కొత్త డూప్లికేట్ ప్లేలిస్ట్ పేరు ఇవ్వండి:", `${pl.name} (Copy)`);
    if (!copyName || !copyName.trim()) return;
    const cloned = {
      id: `pl_${Date.now()}`,
      name: copyName.trim(),
      adIds: [...(pl.adIds || [])],
      shufflePlay: Boolean(pl.shufflePlay),
      createdAt: new Date().toISOString()
    };
    await api("/playlists", { method: "PUT", body: JSON.stringify([...playlists, cloned]) });
    await reload();
  }

  function openAssignModal(pl) {
    setAssignModalPl(pl);
    const currentlyAssigned = screens.filter(s => String(s.playlistId) === String(pl.id)).map(s => s.id);
    setSelectedTvIds(currentlyAssigned);
  }

  async function saveTvAssignments() {
    if (!assignModalPl) return;
    const nextScreens = screens.map(sc => {
      if (selectedTvIds.includes(sc.id)) {
        return { ...sc, playlistId: assignModalPl.id };
      }
      if (String(sc.playlistId) === String(assignModalPl.id)) {
        return { ...sc, playlistId: null };
      }
      return sc;
    });
    await api("/screens", { method: "PUT", body: JSON.stringify(nextScreens) });
    setAssignModalPl(null);
    alert(`✅ "${assignModalPl.name}" ప్లేలిస్ట్ ${selectedTvIds.length} టీవీలకు అసైన్ చేయబడింది!`);
    await reload();
  }

  async function quickUpdateDuration(ad) {
    const val = prompt(`"${ad.name}" ఎన్ని సెకన్లు ప్లే అవ్వాలి?`, String(ad.duration || 10));
    if (!val || isNaN(Number(val))) return;
    const nextAds = ads.map(item => item.id === ad.id ? { ...item, duration: Number(val) } : item);
    await api("/ads", { method: "PUT", body: JSON.stringify(nextAds) });
    await reload();
  }

  async function quickDeleteAd(ad) {
    if (!confirm(`"${ad.name}" యాడ్‌ను పూర్తిగా డిలీట్ చేయాలా?`)) return;
    await api("/ads", { method: "PUT", body: JSON.stringify(ads.filter(item => item.id !== ad.id)) });
    setForm(curr => ({ ...curr, adIds: curr.adIds.filter(id => id !== ad.id) }));
    await reload();
  }

  async function broadcastPlaylistToAll(pl) {
    if (!confirm(`"${pl.name}" ప్లేలిస్ట్‌ను అన్ని (${screens.length}) టీవీలలో ఒకేసారి ప్లే చేయాలా?`)) return;
    const res = await api("/broadcast-all", { method: "POST", body: JSON.stringify({ playlistId: pl.id }) });
    alert(`విజయవంతం! ${res.count} టీవీలలో ఇప్పుడు "${pl.name}" ప్లేలిస్ట్ రన్ అవుతోంది.`);
    await reload();
  }

  async function applySelectedAdsToAllTVs() {
    if (allTvSelectedAdIds.length === 0) return alert("కనీసం ఒక యాడ్ సెలెక్ట్ చేయండి.");
    setBusyAllTv(true);
    try {
      const newPl = {
        id: `pl_all_${Date.now()}`,
        name: `All TVs Custom Queue (${allTvSelectedAdIds.length} Ads)`,
        adIds: allTvSelectedAdIds,
        shufflePlay: false,
        createdAt: new Date().toISOString()
      };
      await api("/playlists", { method: "PUT", body: JSON.stringify([...playlists, newPl]) });
      const res = await api("/broadcast-all", { method: "POST", body: JSON.stringify({ playlistId: newPl.id }) });
      alert(`విజయవంతం! మీరు ఎంచుకున్న ${allTvSelectedAdIds.length} యాడ్స్ ఆర్డర్ ప్రకారం అన్ని (${res.count}) టీవీలలో ప్లే అవుతున్నాయి!`);
      await reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyAllTv(false);
    }
  }

  async function playSingleAdOnAllTVs() {
    if (!singleAllTvAdId) return alert("ఒక యాడ్ ఎంచుకోండి.");
    const found = ads.find(a => a.id === singleAllTvAdId);
    setBusyAllTv(true);
    try {
      const res = await api("/broadcast-all", { method: "POST", body: JSON.stringify({ adId: singleAllTvAdId }) });
      alert(`విజయవంతం! "${found?.name || "Selected Ad"}" ఒక్కటే అన్ని (${res.count}) టీవీలలో ప్లే అవుతోంది!`);
      await reload();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyAllTv(false);
    }
  }

  async function savePlaylist() {
    if (!form.name.trim()) return alert("Playlist Name ఇవ్వండి.");
    if (form.adIds.length === 0) return alert("కనీసం ఒక Ad ఎంపిక చేయండి.");

    const next = editingId
      ? playlists.map(pl =>
          pl.id === editingId
            ? { ...pl, name: form.name.trim(), adIds: form.adIds, shufflePlay: Boolean(form.shufflePlay), updatedAt: new Date().toISOString() }
            : pl
        )
      : [
          ...playlists,
          {
            id: `pl_${Date.now()}`,
            name: form.name.trim(),
            adIds: form.adIds,
            shufflePlay: Boolean(form.shufflePlay),
            createdAt: new Date().toISOString()
          }
        ];

    await api("/playlists", { method: "PUT", body: JSON.stringify(next) });
    setOpen(false);
    setEditingId(null);
    await reload();
  }

  async function removePlaylist(id) {
    if (!confirm("ఈ Playlist ను తొలగించాలా?")) return;
    await api("/playlists", { method: "PUT", body: JSON.stringify(playlists.filter(p => p.id !== id)) });
    await reload();
  }

  function getPlaylistStats(pl) {
    let totalSecs = 0;
    let videoCount = 0;
    let imageCount = 0;
    let socialCount = 0;

    (pl.adIds || []).forEach(id => {
      const a = ads.find(item => String(item.id) === String(id));
      if (!a) return;
      totalSecs += Number(a.duration) || 10;
      if (a.isSocial) socialCount++;
      else if (a.fileType?.startsWith("video/")) videoCount++;
      else imageCount++;
    });

    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const durationLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
    const assignedTvs = screens.filter(s => String(s.playlistId) === String(pl.id)).length;
    return { durationLabel, videoCount, imageCount, socialCount, assignedTvs };
  }

  const filteredPlaylists = playlists.filter(pl =>
    !search.trim() || String(pl.name || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ background: "#fff", padding: "20px", borderRadius: "12px" }}>
      {/* Top Quick Broadcast Tools */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "15px", marginBottom: "22px" }}>
        <div style={{ background: "#f0fdf4", border: "1px solid #86efac", padding: "15px", borderRadius: "10px" }}>
          <h3 style={{ margin: "0 0 6px", fontSize: "15px", color: "#166534" }}>🎯 ఒకే యాడ్‌ను అన్ని టీవీలలో ప్లే చేయండి (Single Ad → All TVs)</h3>
          <p style={{ margin: "0 0 10px", fontSize: "12px", color: "#15803d" }}>మన దగ్గర ఉన్న అన్ని ({screens.length}) టీవీలలో మనం సెలెక్ట్ చేసిన ఒక్క యాడ్ మాత్రమే లూప్ అవుతుంది.</p>
          <div style={{ display: "flex", gap: "8px" }}>
            <select value={singleAllTvAdId} onChange={e => setSingleAllTvAdId(e.target.value)} style={{ flex: 1, padding: "8px", borderRadius: "6px", border: "1px solid #86efac" }}>
              <option value="">-- Select Single Ad / Social Link --</option>
              {ads.map(a => <option key={a.id} value={a.id}>{a.name} ({a.duration || 10}s)</option>)}
            </select>
            <button disabled={busyAllTv} onClick={playSingleAdOnAllTVs} style={{ padding: "8px 14px", background: "#16a34a", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
              📡 Play All TVs
            </button>
          </div>
        </div>

        <div style={{ background: "#eff6ff", border: "1px solid #93c5fd", padding: "15px", borderRadius: "10px" }}>
          <h3 style={{ margin: "0 0 6px", fontSize: "15px", color: "#1e40af" }}>📺 అన్ని టీవీలలో ఏఏ యాడ్స్ ప్లే అవ్వాలో ఎంచుకోండి</h3>
          <div style={{ maxHeight: "95px", overflowY: "auto", background: "#fff", padding: "6px", borderRadius: "6px", border: "1px solid #bfdbfe", marginBottom: "8px" }}>
            {ads.map(a => (
              <label key={a.id} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", padding: "2px 0", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={allTvSelectedAdIds.includes(a.id)}
                  onChange={e => setAllTvSelectedAdIds(curr => e.target.checked ? [...curr, a.id] : curr.filter(id => id !== a.id))}
                />
                <span>{a.name} ({a.duration || 10}s)</span>
              </label>
            ))}
          </div>
          <button disabled={busyAllTv} onClick={applySelectedAdsToAllTVs} style={{ width: "100%", padding: "8px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer", fontSize: "13px" }}>
            ✅ Set Selected ({allTvSelectedAdIds.length}) Ads on ALL TVs
          </button>
        </div>
      </div>

      {/* Header & Search */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h2 style={{ margin: 0 }}>▶ TV Playlists & Custom Play Order ({filteredPlaylists.length})</h2>
          <small style={{ color: "#64748b" }}>Loop Duration Summary, Shuffle Mode, 1-Click Clone & Direct TV Assignment</small>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <input
            type="text"
            placeholder="Search playlist..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #cbd5e1" }}
          />
          <button onClick={openCreateModal} style={{ padding: "8px 16px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontWeight: "bold" }}>
            + Create Ordered Playlist
          </button>
        </div>
      </div>

      {/* Playlist Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: "15px" }}>
        {filteredPlaylists.map(pl => {
          const stats = getPlaylistStats(pl);
          return (
            <div key={pl.id} style={{ border: "1px solid #e2e8f0", padding: "15px", borderRadius: "10px", background: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: "8px", marginBottom: "6px" }}>
                <h3 style={{ margin: 0, fontSize: "16px", color: "#0f172a" }}>{pl.name}</h3>
                <span style={{ fontSize: "10px", padding: "2px 8px", borderRadius: "10px", fontWeight: "bold", background: pl.shufflePlay ? "#f3e8ff" : "#e0f2fe", color: pl.shufflePlay ? "#6b21a8" : "#0369a1", whiteSpace: "nowrap" }}>
                  {pl.shufflePlay ? "🔀 Shuffle Loop" : "🔢 Ordered Loop"}
                </span>
              </div>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "10px", fontSize: "11px" }}>
                <span style={{ background: "#f1f5f9", padding: "2px 7px", borderRadius: "4px", fontWeight: "bold", color: "#334155" }}>
                  ⏱ Total Loop: {stats.durationLabel}
                </span>
                <span style={{ background: "#f0fdf4", padding: "2px 7px", borderRadius: "4px", fontWeight: "bold", color: "#15803d" }}>
                  📺 On {stats.assignedTvs} TV(s)
                </span>
                <span style={{ background: "#fff7ed", padding: "2px 7px", borderRadius: "4px", color: "#9a3412" }}>
                  🎬 {stats.videoCount}V • 🖼 {stats.imageCount}I • 📱 {stats.socialCount}S
                </span>
              </div>

              <div style={{ fontSize: "12px", background: "#f8fafc", padding: "8px", borderRadius: "6px", marginBottom: "10px", maxHeight: "145px", overflowY: "auto", border: "1px solid #f1f5f9" }}>
                {(pl.adIds || []).map((aid, idx) => {
                  const found = ads.find(a => a.id === aid);
                  return (
                    <div key={`${aid}_${idx}`} style={{ padding: "3px 0", display: "flex", justifyContent: "space-between", borderBottom: "1px dashed #e2e8f0" }}>
                      <span><b>#{idx + 1}</b> {found?.name || "Ad"}</span>
                      <span style={{ color: "#64748b" }}>{found?.duration || 10}s</span>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                <button onClick={() => openEditModal(pl)} style={{ flex: 1, padding: "6px 8px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "600" }}>
                  ↕ Edit Order
                </button>
                <button onClick={() => openAssignModal(pl)} style={{ padding: "6px 8px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "600" }}>
                  📺 Assign TVs
                </button>
                <button onClick={() => broadcastPlaylistToAll(pl)} style={{ padding: "6px 8px", background: "#10b981", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px", fontWeight: "600" }}>
                  📡 All
                </button>
                <button onClick={() => duplicatePlaylist(pl)} title="Clone Playlist" style={{ padding: "6px 8px", background: "#f1f5f9", color: "#334155", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                  📋 Copy
                </button>
                <button onClick={() => removePlaylist(pl.id)} style={{ padding: "6px 8px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer", fontSize: "11px" }}>
                  🗑
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Ordered Playlist Modal */}
      {open && (
        <Modal title={editingId ? "Edit Playlist & Custom Play Order" : "Create Playlist with Exact Play Order"} close={() => { setOpen(false); setEditingId(null); }}>
          <Field label="Playlist Name" value={form.name} set={v => setForm({ ...form, name: v })} />

          <label style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px", background: "#f5f3ff", padding: "10px", borderRadius: "8px", border: "1px solid #ddd6fe", cursor: "pointer", fontSize: "13px", fontWeight: "600", color: "#5b21b6" }}>
            <input
              type="checkbox"
              checked={form.shufflePlay}
              onChange={e => setForm({ ...form, shufflePlay: e.target.checked })}
            />
            <span>🔀 Shuffle Ads Randomly in Each Loop (ర్యాండమ్ షఫుల్ ప్లే మోడ్)</span>
          </label>

          {form.adIds.length > 0 && (
            <div style={{ marginBottom: "15px", background: "#eff6ff", padding: "10px", borderRadius: "8px", border: "1px solid #bfdbfe" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: "bold", color: "#1e40af", marginBottom: "6px" }}>
                🔢 Current Play Sequence (ఈ ఆర్డర్ ప్రకారమే టీవీలో ప్లే అవుతుంది):
              </label>
              <div style={{ maxHeight: "180px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "5px" }}>
                {form.adIds.map((aid, idx) => {
                  const adObj = ads.find(a => a.id === aid);
                  return (
                    <div key={`ord_${aid}_${idx}`} style={{ display: "flex", alignItems: "center", gap: "6px", background: "#fff", padding: "5px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "12px" }}>
                      <input
                        type="number"
                        min="1"
                        max={form.adIds.length}
                        value={idx + 1}
                        onChange={e => setAdPosition(idx, e.target.value)}
                        style={{ width: "42px", padding: "3px", textAlign: "center", fontWeight: "bold", borderRadius: "4px", border: "1px solid #94a3b8" }}
                        title="Order Number"
                      />
                      <span style={{ flex: 1, fontWeight: "600", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{adObj?.name || "Ad"}</span>
                      <button type="button" disabled={idx === 0} onClick={() => moveAdOrder(idx, -1)} style={{ padding: "2px 6px", cursor: "pointer" }} title="Move Up">⬆</button>
                      <button type="button" disabled={idx === form.adIds.length - 1} onClick={() => moveAdOrder(idx, 1)} style={{ padding: "2px 6px", cursor: "pointer" }} title="Move Down">⬇</button>
                      <button type="button" onClick={() => toggleAd(aid, false)} style={{ padding: "2px 6px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer" }}>✕</button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ marginBottom: "15px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
              <label style={{ fontSize: "13px", fontWeight: "600" }}>Add / Remove Ads & Social Links ({form.adIds.length} selected)</label>
              {ads.length > 0 && (
                <button
                  type="button"
                  onClick={() => setForm(curr => ({
                    ...curr,
                    adIds: curr.adIds.length === ads.length ? [] : ads.map(a => a.id)
                  }))}
                  style={{ fontSize: "11px", color: "#2563eb", background: "transparent", border: "none", cursor: "pointer", textDecoration: "underline" }}
                >
                  {form.adIds.length === ads.length ? "Unselect All" : "Select All Ads"}
                </button>
              )}
            </div>

            {ads.length === 0 ? (
              <p style={{ fontSize: "13px", color: "#b91c1c" }}>ముందుగా 'Advertisements' లేదా 'Social Media Sync' లో యాడ్స్ జోడించండి.</p>
            ) : (
              <div style={{ maxHeight: "200px", overflowY: "auto", border: "1px solid #cbd5e1", borderRadius: "6px", padding: "8px" }}>
                {ads.map(ad => (
                  <div key={ad.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 4px", borderBottom: "1px solid #f1f5f9", fontSize: "13px" }}>
                    <input type="checkbox" checked={form.adIds.includes(ad.id)} onChange={e => toggleAd(ad.id, e.target.checked)} />
                    <span style={{ flex: 1 }}>{ad.name}</span>
                    <button type="button" onClick={() => quickUpdateDuration(ad)} style={{ fontSize: "11px", padding: "2px 6px", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: "4px", cursor: "pointer" }}>
                      ⏱ {ad.duration || 10}s
                    </button>
                    <button type="button" onClick={() => quickDeleteAd(ad)} style={{ fontSize: "11px", padding: "2px 6px", background: "#fee2e2", color: "#b91c1c", border: "none", borderRadius: "4px", cursor: "pointer" }}>
                      🗑
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button className="btn" onClick={savePlaylist} style={{ width: "100%", padding: "10px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            {editingId ? "💾 Save Ordered Playlist" : "💾 Save Playlist"}
          </button>
        </Modal>
      )}

      {/* Direct Assign Playlist to Specific TVs Modal */}
      {assignModalPl && (
        <Modal title={`📺 Assign "${assignModalPl.name}" to TV Screens`} close={() => setAssignModalPl(null)}>
          <p style={{ fontSize: "12px", color: "#64748b", marginTop: 0 }}>
            ఈ ప్లేలిస్ట్ ఏయే టీవీలలో ప్లే అవ్వాలో సెలెక్ట్ చేసి సేవ్ చేయండి:
          </p>
          <div style={{ maxHeight: "260px", overflowY: "auto", border: "1px solid #cbd5e1", borderRadius: "8px", padding: "10px", marginBottom: "14px" }}>
            {screens.map(sc => {
              const areaName = areas.find(a => String(a.id) === String(sc.areaId))?.name || "Remote";
              return (
                <label key={sc.id} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "6px 4px", borderBottom: "1px solid #f1f5f9", cursor: "pointer", fontSize: "13px" }}>
                  <input
                    type="checkbox"
                    checked={selectedTvIds.includes(sc.id)}
                    onChange={e => setSelectedTvIds(curr => e.target.checked ? [...curr, sc.id] : curr.filter(id => id !== sc.id))}
                  />
                  <span style={{ flex: 1 }}><b>{sc.name}</b> <small style={{ color: "#64748b" }}>({areaName})</small></span>
                </label>
              );
            })}
          </div>
          <button onClick={saveTvAssignments} style={{ width: "100%", padding: "10px", background: "#0d9488", color: "#fff", border: "none", borderRadius: "6px", fontWeight: "bold", cursor: "pointer" }}>
            💾 Save TV Assignments ({selectedTvIds.length} TVs)
          </button>
        </Modal>
      )}
    </div>
  );
}
