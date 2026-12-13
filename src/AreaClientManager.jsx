import React, { useState, useEffect } from 'react';

const API_BASE = '/api/area-client';

const formatDuration = (sec) => {
  const s = parseInt(sec || 0, 10);
  const hrs = String(Math.floor(s / 3600)).padStart(2, '0');
  const mins = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
};

const formatMB = (bytes) => `${((bytes || 0) / (1024 * 1024)).toFixed(2)} MB`;

async function apiJson(url, options = {}) {
  const token = localStorage.getItem('tam_token');
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  return res.json();
}

export default function AreaClientManager() {
  const [tvList, setTvList] = useState([]);
  const [selectedTv, setSelectedTv] = useState(null);
  const [ads, setAds] = useState([]);
  const [selectedAdIds, setSelectedAdIds] = useState([]);
  const [serverReport, setServerReport] = useState(null);
  const [activeTab, setActiveTab] = useState('ADS');

  const [replaceModalAd, setReplaceModalAd] = useState(null);
  const [editModalAd, setEditModalAd] = useState(null);
  const [previewAd, setPreviewAd] = useState(null);

  const [showAddTv, setShowAddTv] = useState(false);
  const [newTv, setNewTv] = useState({ tv_title: '', tv_device_id: '', area_name: '', city: '', state: '' });

  const createEmptyAdForm = () => ({
    id: Date.now() + Math.random(),
    file: null,
    previewUrl: '',
    ad_title: '',
    client_name: '',
    social_url: '',
    audio_volume: 100,
    total_amount: 0,
    paid_amount: 0,
    pending_amount: 0,
    add_date: new Date().toISOString().split('T')[0],
    upload_date: new Date().toLocaleString(),
    expiry_date: '',
    duration_seconds: 15,
    schedule_type: 'NONE',
    start_date: '',
    end_date: '',
    start_time: '',
    end_time: '',
    specific_days: '',
    status: 'IDLE',
    progress: 0
  });

  const [uploadForms, setUploadForms] = useState([createEmptyAdForm()]);

  useEffect(() => {
    fetchTvs();
  }, []);

  const fetchTvs = async () => {
    try {
      const data = await apiJson(`${API_BASE}/tvs`);
      if (data.success) setTvList(data.data || []);
    } catch {}
  };

  const handleSelectTv = async (tv) => {
    setSelectedTv(tv);
    setSelectedAdIds([]);
    setActiveTab('ADS');
    try {
      const [adsData, repData] = await Promise.all([
        apiJson(`${API_BASE}/tvs/${tv.id}/ads`),
        apiJson(`${API_BASE}/tvs/${tv.id}/server-report`)
      ]);
      if (adsData.success) setAds(adsData.data || []);
      if (repData.success) setServerReport(repData.report || null);
    } catch {}
  };

  const handleFileChange = (index, file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const updated = [...uploadForms];
    updated[index].file = file;
    updated[index].previewUrl = url;
    updated[index].ad_title = updated[index].ad_title || file.name.replace(/\.[^/.]+$/, '');
    updated[index].upload_date = new Date().toLocaleString();

    if (file.type.startsWith('video/')) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        updated[index].duration_seconds = Math.round(video.duration) || 15;
        setUploadForms([...updated]);
      };
      video.src = url;
    } else {
      updated[index].duration_seconds = 10;
      setUploadForms([...updated]);
    }
  };

  const updatePaymentField = (index, field, value) => {
    const updated = [...uploadForms];
    const numVal = Math.max(0, parseFloat(value) || 0);
    if (field === 'total_amount') {
      updated[index].total_amount = numVal;
      if (updated[index].paid_amount > numVal) updated[index].paid_amount = numVal;
    } else if (field === 'paid_amount') {
      updated[index].paid_amount = Math.min(updated[index].total_amount, numVal);
    }
    updated[index].pending_amount = Number((updated[index].total_amount - updated[index].paid_amount).toFixed(2));
    setUploadForms(updated);
  };

  const handleSaveSingleAd = async (index) => {
    const form = uploadForms[index];
    if (!form.ad_title || !form.client_name || !form.expiry_date) {
      alert('Please fill Ad Title, Client Name, and Expiry Date.');
      return;
    }

    const updated = [...uploadForms];
    updated[index].status = 'UPLOADING';
    setUploadForms(updated);

    const formData = new FormData();
    if (form.file) formData.append('media_file', form.file);
    formData.append('tv_id', selectedTv.id);
    formData.append('ad_title', form.ad_title);
    formData.append('client_name', form.client_name);
    formData.append('social_url', form.social_url);
    formData.append('audio_volume', form.audio_volume);
    formData.append('total_amount', form.total_amount);
    formData.append('paid_amount', form.paid_amount);
    formData.append('add_date', form.add_date);
    formData.append('expiry_date', form.expiry_date);
    formData.append('duration_seconds', form.duration_seconds);
    formData.append('schedule_type', form.schedule_type);
    formData.append('start_date', form.start_date);
    formData.append('end_date', form.end_date);
    formData.append('start_time', form.start_time);
    formData.append('end_time', form.end_time);
    formData.append('specific_days', form.specific_days);

    try {
      const res = await apiJson(`${API_BASE}/ads/upload`, { method: 'POST', body: formData });
      const copy = [...uploadForms];
      if (res.success) {
        copy[index].status = 'SAVED';
        copy[index].progress = 100;
        setUploadForms(copy);
        handleSelectTv(selectedTv);
        fetchTvs();
      } else {
        copy[index].status = 'ERROR';
        setUploadForms(copy);
      }
    } catch {
      const errCopy = [...uploadForms];
      errCopy[index].status = 'ERROR';
      setUploadForms(errCopy);
    }
  };

  const handleTogglePlayback = async (ad) => {
    const action = ad.is_enabled ? 'DISABLE' : 'ENABLE';
    await apiJson(`${API_BASE}/ads/bulk-action`, {
      method: 'POST',
      body: JSON.stringify({ ad_ids: [ad.id], action, tv_id: selectedTv.id })
    });
    handleSelectTv(selectedTv);
    fetchTvs();
  };

  const handleBulkAction = async (action) => {
    if (!selectedAdIds.length) return;
    if (action === 'DELETE' && !window.confirm(`Permanently delete ${selectedAdIds.length} advertisement(s)?`)) return;
    await apiJson(`${API_BASE}/ads/bulk-action`, {
      method: 'POST',
      body: JSON.stringify({ ad_ids: selectedAdIds, action, tv_id: selectedTv.id })
    });
    setSelectedAdIds([]);
    handleSelectTv(selectedTv);
    fetchTvs();
  };

  const exportCsvReport = () => {
    if (!serverReport) return;
    const r = serverReport;
    const csvContent = [
      ['TV Title', 'Area', 'City', 'State', 'Original Storage (MB)', 'Optimized Storage (MB)', 'Savings (MB)', 'Remaining (MB)', 'Total Ads', 'Active Ads', 'Disabled Ads', 'Expired Ads', 'Sync Status'],
      [r.tv.tv_title, r.tv.area_name, r.tv.city, r.tv.state, r.total_original_storage_mb, r.optimized_storage_mb, r.compression_savings_mb, r.remaining_storage_mb, r.total_ads, r.active_ads, r.disabled_ads, r.expired_ads, r.tv_player_sync_status]
    ].map(e => e.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${r.tv.tv_title}_Server_Report.csv`;
    link.click();
  };

  return (
    <div className="p-4 bg-slate-950 text-slate-100 min-h-screen font-sans">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <span>📍</span> Area & Client Name — TV Advertisement Manager
          </h1>
          <p className="text-xs text-slate-400">Side-by-Side Area, TV, Client, Payment, Compression & Real-Time Sync</p>
        </div>
        <button onClick={() => setShowAddTv(!showAddTv)} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-semibold">
          + Add New Area / TV
        </button>
      </div>

      {showAddTv && (
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 mb-5 bg-slate-900 border border-slate-800 rounded-xl">
          <input placeholder="TV Title (e.g. Pandu TV)" className="bg-slate-800 px-3 py-2 rounded text-sm" value={newTv.tv_title} onChange={e => setNewTv({ ...newTv, tv_title: e.target.value })} />
          <input placeholder="TV Device ID (e.g. TV-AP-01)" className="bg-slate-800 px-3 py-2 rounded text-sm" value={newTv.tv_device_id} onChange={e => setNewTv({ ...newTv, tv_device_id: e.target.value })} />
          <input placeholder="Area Name (e.g. Chavatagunta)" className="bg-slate-800 px-3 py-2 rounded text-sm" value={newTv.area_name} onChange={e => setNewTv({ ...newTv, area_name: e.target.value })} />
          <input placeholder="City" className="bg-slate-800 px-3 py-2 rounded text-sm" value={newTv.city} onChange={e => setNewTv({ ...newTv, city: e.target.value })} />
          <input placeholder="State (e.g. Andhra Pradesh)" className="bg-slate-800 px-3 py-2 rounded text-sm" value={newTv.state} onChange={e => setNewTv({ ...newTv, state: e.target.value })} />
          <button
            onClick={async () => {
              if (!newTv.tv_title || !newTv.tv_device_id || !newTv.area_name) return alert('Fill TV Title, Device ID & Area');
              await apiJson(`${API_BASE}/tvs`, { method: 'POST', body: JSON.stringify(newTv) });
              setShowAddTv(false);
              setNewTv({ tv_title: '', tv_device_id: '', area_name: '', city: '', state: '' });
              fetchTvs();
            }}
            className="bg-emerald-600 hover:bg-emerald-500 rounded font-semibold text-sm py-2"
          >
            Save TV
          </button>
        </div>
      )}

      {!selectedTv ? (
        <div className="space-y-3">
          {tvList.length === 0 && (
            <div className="text-center p-8 bg-slate-900 rounded-xl border border-slate-800 text-slate-400 text-sm">
              No TVs added yet. Click <b>+ Add New Area / TV</b> above to start.
            </div>
          )}
          {tvList.map((tv) => (
            <div key={tv.id} className="grid grid-cols-2 md:grid-cols-12 items-center gap-3 p-3.5 bg-slate-900 border border-slate-800 hover:border-indigo-500/60 rounded-xl">
              <div className="col-span-2 md:col-span-3">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${tv.sync_status === 'ONLINE' ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                  <h3 className="font-bold text-white text-base">{tv.tv_title}</h3>
                  <span className="text-[11px] px-2 py-0.5 bg-slate-800 rounded text-slate-300">{tv.tv_device_id}</span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{tv.area_name}, {tv.city}, {tv.state}</p>
              </div>

              <div className="col-span-2 md:col-span-4 grid grid-cols-4 gap-2 text-center bg-slate-950/70 p-2 rounded-lg border border-slate-800/80">
                <div><div className="text-[10px] text-slate-400">Total Ads</div><div className="font-bold text-white">{tv.total_ads || 0}</div></div>
                <div><div className="text-[10px] text-emerald-400">Active</div><div className="font-bold text-emerald-400">{tv.active_ads || 0}</div></div>
                <div><div className="text-[10px] text-amber-400">Disabled</div><div className="font-bold text-amber-400">{tv.disabled_ads || 0}</div></div>
                <div><div className="text-[10px] text-rose-400">Expired</div><div className="font-bold text-rose-400">{tv.expired_ads || 0}</div></div>
              </div>

              <div className="col-span-2 md:col-span-3 grid grid-cols-3 gap-2 text-center bg-slate-950/70 p-2 rounded-lg border border-slate-800/80">
                <div><div className="text-[10px] text-slate-400">Total</div><div className="font-semibold text-white text-xs">₹{Number(tv.total_payment).toLocaleString()}</div></div>
                <div><div className="text-[10px] text-emerald-400">Paid</div><div className="font-semibold text-emerald-400 text-xs">₹{Number(tv.paid_amount).toLocaleString()}</div></div>
                <div><div className="text-[10px] text-rose-400">Pending</div><div className="font-semibold text-rose-400 text-xs">₹{Number(tv.pending_amount).toLocaleString()}</div></div>
              </div>

              <div className="col-span-2 md:col-span-2 flex justify-end">
                <button onClick={() => handleSelectTv(tv)} className="w-full md:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg">
                  Manage Ads →
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 mb-4 bg-slate-900 border border-slate-800 rounded-xl">
            <div className="flex items-center gap-3">
              <button onClick={() => setSelectedTv(null)} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs">← Back to Areas</button>
              <div>
                <span className="font-bold text-white">{selectedTv.tv_title}</span>
                <span className="text-xs text-slate-400 ml-2">({selectedTv.area_name}, {selectedTv.city}, {selectedTv.state})</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button onClick={() => setActiveTab('ADS')} className={`px-3 py-1.5 rounded text-xs font-semibold ${activeTab === 'ADS' ? 'bg-indigo-600' : 'bg-slate-800'}`}>
                Advertisements ({ads.length})
              </button>
              <button onClick={() => setActiveTab('UPLOAD_MORE')} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded text-xs font-semibold">
                + Upload More Videos
              </button>
              <button onClick={() => setActiveTab('REPORT')} className={`px-3 py-1.5 rounded text-xs font-semibold ${activeTab === 'REPORT' ? 'bg-indigo-600' : 'bg-slate-800'}`}>
                Server Report
              </button>
            </div>
          </div>

          {activeTab === 'ADS' && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-950 border-b border-slate-800 text-xs">
                <div className="flex items-center gap-2">
                  <button onClick={() => setSelectedAdIds(ads.map(a => a.id))} className="px-2.5 py-1 bg-slate-800 rounded">Select All</button>
                  <button onClick={() => setSelectedAdIds([])} className="px-2.5 py-1 bg-slate-800 rounded">Unselect All</button>
                  <span className="text-slate-400">{selectedAdIds.length} selected</span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleBulkAction('ENABLE')} className="px-3 py-1 bg-emerald-700 hover:bg-emerald-600 rounded">Enable Selected</button>
                  <button onClick={() => handleBulkAction('DISABLE')} className="px-3 py-1 bg-amber-700 hover:bg-amber-600 rounded">Disable Selected</button>
                  <button onClick={() => handleBulkAction('DELETE')} className="px-3 py-1 bg-rose-700 hover:bg-rose-600 rounded">Delete Selected</button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="p-3">Select / Play</th>
                      <th className="p-3">Ad Title & Client</th>
                      <th className="p-3">Size & Compression</th>
                      <th className="p-3">Duration & Vol</th>
                      <th className="p-3">Upload / Expiry</th>
                      <th className="p-3">Payment (Tot/Paid/Pend)</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {ads.map((ad) => (
                      <tr key={ad.id} className="hover:bg-slate-800/40">
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedAdIds.includes(ad.id)}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedAdIds([...selectedAdIds, ad.id]);
                                else setSelectedAdIds(selectedAdIds.filter(id => id !== ad.id));
                              }}
                            />
                            <button
                              onClick={() => handleTogglePlayback(ad)}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${ad.is_enabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-300'}`}
                            >
                              {ad.is_enabled ? 'ON' : 'OFF'}
                            </button>
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-white">{ad.ad_title}</div>
                          <div className="text-slate-400">Client: {ad.client_name}</div>
                        </td>
                        <td className="p-3">
                          <div>Orig: {formatMB(ad.original_size_bytes)}</div>
                          <div className="text-emerald-400">Opt: {formatMB(ad.optimized_size_bytes)} ({ad.compression_percent}% saved)</div>
                        </td>
                        <td className="p-3">
                          <div className="font-mono">{formatDuration(ad.duration_seconds)}</div>
                          <div className="text-slate-400">Vol: {ad.audio_volume}%</div>
                        </td>
                        <td className="p-3">
                          <div>Up: {new Date(ad.upload_date).toLocaleDateString()}</div>
                          <div className={ad.is_expired ? 'text-rose-400 font-bold' : 'text-slate-300'}>Exp: {new Date(ad.expiry_date).toLocaleDateString()}</div>
                        </td>
                        <td className="p-3">
                          <div>₹{ad.total_amount} / <span className="text-emerald-400">₹{ad.paid_amount}</span> / <span className="text-rose-400">₹{ad.pending_amount}</span></div>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800">{ad.payment_status}</span>
                        </td>
                        <td className="p-3">
                          {ad.is_expired ? <span className="px-2 py-0.5 bg-rose-500/20 text-rose-400 rounded">Expired</span> :
                           ad.is_enabled ? <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded">Playing</span> :
                           <span className="px-2 py-0.5 bg-amber-500/20 text-amber-400 rounded">Disabled</span>}
                        </td>
                        <td className="p-3 text-right space-x-1">
                          <button onClick={() => setPreviewAd(ad)} className="px-2 py-1 bg-slate-700 hover:bg-slate-600 rounded">Preview</button>
                          <button onClick={() => setEditModalAd(ad)} className="px-2 py-1 bg-amber-600/80 hover:bg-amber-600 rounded">Edit</button>
                          <button onClick={() => setReplaceModalAd(ad)} className="px-2 py-1 bg-indigo-600/80 hover:bg-indigo-600 rounded">Replace</button>
                          <button
                            onClick={async () => {
                              if (window.confirm('Delete this advertisement permanently?')) {
                                await apiJson(`${API_BASE}/ads/bulk-action`, {
                                  method: 'POST',
                                  body: JSON.stringify({ ad_ids: [ad.id], action: 'DELETE', tv_id: selectedTv.id })
                                });
                                handleSelectTv(selectedTv);
                              }
                            }}
                            className="px-2 py-1 bg-rose-600/80 hover:bg-rose-600 rounded"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'UPLOAD_MORE' && (
            <div className="space-y-4">
              {uploadForms.map((form, idx) => (
                <div key={form.id} className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
                  <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-800">
                    <span className="font-bold text-sm text-indigo-400">Advertisement #{idx + 1} — {selectedTv.tv_title} ({selectedTv.area_name})</span>
                    <span className="text-xs text-slate-400">Status: {form.status} ({form.progress}%)</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                    <div className="space-y-2 bg-slate-950 p-3 rounded-lg border border-slate-800">
                      <label className="block font-semibold text-slate-300">Video / Image File</label>
                      <input type="file" accept="video/*,image/*" onChange={e => handleFileChange(idx, e.target.files[0])} className="w-full text-slate-300" />
                      <input
                        placeholder="Or Social Media URL (Option B)"
                        value={form.social_url}
                        onChange={e => { const u = [...uploadForms]; u[idx].social_url = e.target.value; setUploadForms(u); }}
                        className="w-full bg-slate-800 px-2.5 py-1.5 rounded"
                      />
                      <div>
                        <label className="text-slate-400">Audio Volume: {form.audio_volume}%</label>
                        <input
                          type="range" min="0" max="100" value={form.audio_volume}
                          onChange={e => { const u = [...uploadForms]; u[idx].audio_volume = e.target.value; setUploadForms(u); }}
                          className="w-full"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 bg-slate-950 p-3 rounded-lg border border-slate-800">
                      <label className="block font-semibold text-slate-300">Ad & Client Info</label>
                      <input
                        placeholder="Ad Video / Image Title *"
                        value={form.ad_title}
                        onChange={e => { const u = [...uploadForms]; u[idx].ad_title = e.target.value; setUploadForms(u); }}
                        className="w-full bg-slate-800 px-2.5 py-1.5 rounded"
                      />
                      <input
                        placeholder="Advertiser / Client Name *"
                        value={form.client_name}
                        onChange={e => { const u = [...uploadForms]; u[idx].client_name = e.target.value; setUploadForms(u); }}
                        className="w-full bg-slate-800 px-2.5 py-1.5 rounded"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Duration (Sec):</span>
                        <input
                          type="number" min="1" value={form.duration_seconds}
                          onChange={e => { const u = [...uploadForms]; u[idx].duration_seconds = e.target.value; setUploadForms(u); }}
                          className="w-24 bg-slate-800 px-2 py-1 rounded text-right"
                        />
                        <span className="font-mono text-emerald-400">{formatDuration(form.duration_seconds)}</span>
                      </div>
                    </div>

                    <div className="space-y-2 bg-slate-950 p-3 rounded-lg border border-slate-800">
                      <label className="block font-semibold text-slate-300">Payment (Auto Pending)</label>
                      <div className="grid grid-cols-3 gap-1.5">
                        <div>
                          <span className="text-[10px] text-slate-400">Total ₹</span>
                          <input type="number" value={form.total_amount} onChange={e => updatePaymentField(idx, 'total_amount', e.target.value)} className="w-full bg-slate-800 px-2 py-1 rounded" />
                        </div>
                        <div>
                          <span className="text-[10px] text-emerald-400">Paid ₹</span>
                          <input type="number" value={form.paid_amount} onChange={e => updatePaymentField(idx, 'paid_amount', e.target.value)} className="w-full bg-slate-800 px-2 py-1 rounded" />
                        </div>
                        <div>
                          <span className="text-[10px] text-rose-400">Pending ₹</span>
                          <input type="number" readOnly value={form.pending_amount} className="w-full bg-slate-900 border border-slate-700 px-2 py-1 rounded text-rose-400 font-bold" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <div>
                          <span className="text-[10px] text-slate-400">Add Date</span>
                          <input type="date" value={form.add_date} onChange={e => { const u = [...uploadForms]; u[idx].add_date = e.target.value; setUploadForms(u); }} className="w-full bg-slate-800 px-2 py-1 rounded" />
                        </div>
                        <div>
                          <span className="text-[10px] text-rose-400">Expiry Date *</span>
                          <input type="date" value={form.expiry_date} onChange={e => { const u = [...uploadForms]; u[idx].expiry_date = e.target.value; setUploadForms(u); }} className="w-full bg-slate-800 px-2 py-1 rounded" />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 bg-slate-950 p-3 rounded-lg border border-slate-800 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <label className="block font-semibold text-slate-300">Automated Schedule</label>
                        <select
                          value={form.schedule_type}
                          onChange={e => { const u = [...uploadForms]; u[idx].schedule_type = e.target.value; setUploadForms(u); }}
                          className="w-full bg-slate-800 px-2 py-1.5 rounded"
                        >
                          <option value="NONE">NONE (Normal Playlist)</option>
                          <option value="DAILY">Daily Schedule</option>
                          <option value="SPECIFIC_DAYS">Specific Days</option>
                          <option value="CUSTOM_SLOTS">Custom Time Slots</option>
                        </select>
                        {form.schedule_type !== 'NONE' && (
                          <div className="grid grid-cols-2 gap-1">
                            <input type="time" value={form.start_time} onChange={e => { const u = [...uploadForms]; u[idx].start_time = e.target.value; setUploadForms(u); }} className="bg-slate-800 px-1.5 py-1 rounded" />
                            <input type="time" value={form.end_time} onChange={e => { const u = [...uploadForms]; u[idx].end_time = e.target.value; setUploadForms(u); }} className="bg-slate-800 px-1.5 py-1 rounded" />
                          </div>
                        )}
                      </div>

                      <button onClick={() => handleSaveSingleAd(idx)} disabled={form.status === 'UPLOADING'} className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 rounded font-bold text-white">
                        {form.status === 'SAVED' ? '✓ Saved & Synced' : 'Save Advertisement'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <button onClick={() => setUploadForms([...uploadForms, createEmptyAdForm()])} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-bold">
                + Upload More Videos (Add Another Independent Form)
              </button>
            </div>
          )}

          {activeTab === 'REPORT' && serverReport && (
            <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-base">Server Storage & Sync Report — {serverReport.tv.tv_title}</h2>
                <div className="space-x-2">
                  <button onClick={exportCsvReport} className="px-3 py-1.5 bg-emerald-600 rounded text-xs font-semibold">Export CSV</button>
                  <button onClick={() => window.print()} className="px-3 py-1.5 bg-indigo-600 rounded text-xs font-semibold">Export / Print PDF</button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-center">
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800"><div className="text-xs text-slate-400">Original Storage</div><div className="font-bold text-lg">{serverReport.total_original_storage_mb} MB</div></div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800"><div className="text-xs text-slate-400">Optimized Used</div><div className="font-bold text-lg text-indigo-400">{serverReport.optimized_storage_mb} MB</div></div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800"><div className="text-xs text-slate-400">Compression Savings</div><div className="font-bold text-lg text-emerald-400">{serverReport.compression_savings_mb} MB</div></div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800"><div className="text-xs text-slate-400">Remaining Storage</div><div className="font-bold text-lg">{serverReport.remaining_storage_mb} MB</div></div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800"><div className="text-xs text-slate-400">Sync Status</div><div className="font-bold text-lg text-emerald-400">{serverReport.tv_player_sync_status}</div></div>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800"><div className="text-xs text-slate-400">Last Synced</div><div className="font-semibold text-xs mt-1">{serverReport.last_sync_time ? new Date(serverReport.last_sync_time).toLocaleString() : 'Never'}</div></div>
              </div>
            </div>
          )}
        </div>
      )}

      {editModalAd && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.target);
              await apiJson(`${API_BASE}/ads/${editModalAd.id}`, {
                method: 'PUT',
                body: JSON.stringify(Object.fromEntries(fd))
              });
              setEditModalAd(null);
              handleSelectTv(selectedTv);
              fetchTvs();
            }}
            className="bg-slate-900 border border-slate-700 p-5 rounded-xl max-w-md w-full space-y-3 text-xs"
          >
            <h3 className="font-bold text-base text-white">Edit Advertisement Details</h3>
            <input name="ad_title" defaultValue={editModalAd.ad_title} placeholder="Ad Title" className="w-full bg-slate-800 px-3 py-2 rounded" required />
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-slate-400">Volume %</label><input type="number" name="audio_volume" defaultValue={editModalAd.audio_volume} min="0" max="100" className="w-full bg-slate-800 px-3 py-2 rounded" /></div>
              <div><label className="text-slate-400">Duration (sec)</label><input type="number" name="duration_seconds" defaultValue={editModalAd.duration_seconds} min="1" className="w-full bg-slate-800 px-3 py-2 rounded" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-slate-400">Total ₹</label><input type="number" name="total_amount" defaultValue={editModalAd.total_amount} className="w-full bg-slate-800 px-3 py-2 rounded" /></div>
              <div><label className="text-slate-400">Paid ₹</label><input type="number" name="paid_amount" defaultValue={editModalAd.paid_amount} className="w-full bg-slate-800 px-3 py-2 rounded" /></div>
            </div>
            <div><label className="text-slate-400">Expiry Date</label><input type="date" name="expiry_date" defaultValue={editModalAd.expiry_date?.split('T')[0]} className="w-full bg-slate-800 px-3 py-2 rounded" required /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditModalAd(null)} className="px-3 py-1.5 bg-slate-700 rounded">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-emerald-600 rounded font-bold">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {replaceModalAd && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const fd = new FormData(e.target);
              await apiJson(`${API_BASE}/ads/${replaceModalAd.id}/replace`, { method: 'POST', body: fd });
              setReplaceModalAd(null);
              handleSelectTv(selectedTv);
            }}
            className="bg-slate-900 border border-slate-700 p-5 rounded-xl max-w-md w-full space-y-3 text-xs"
          >
            <h3 className="font-bold text-base text-white">Replace Advertisement: {replaceModalAd.ad_title}</h3>
            <input type="file" name="media_file" accept="video/*,image/*" required className="w-full bg-slate-800 p-2 rounded" />
            <input name="ad_title" defaultValue={replaceModalAd.ad_title} placeholder="Ad Title" className="w-full bg-slate-800 px-3 py-2 rounded" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" name="audio_volume" defaultValue={replaceModalAd.audio_volume} min="0" max="100" placeholder="Volume %" className="bg-slate-800 px-3 py-2 rounded" />
              <input type="number" name="duration_seconds" defaultValue={replaceModalAd.duration_seconds} min="1" placeholder="Duration (sec)" className="bg-slate-800 px-3 py-2 rounded" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReplaceModalAd(null)} className="px-3 py-1.5 bg-slate-700 rounded">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-emerald-600 rounded font-bold">Confirm Replace</button>
            </div>
          </form>
        </div>
      )}

      {previewAd && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 p-4 rounded-xl max-w-lg w-full space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm">{previewAd.ad_title} ({previewAd.client_name})</h3>
              <button onClick={() => setPreviewAd(null)} className="px-2 py-1 bg-rose-600 rounded text-xs">Close</button>
            </div>
            {previewAd.ad_type === 'VIDEO' && (
              <video src={previewAd.optimized_file_url || previewAd.original_file_url} controls autoPlay className="w-full rounded max-h-64 bg-black" />
            )}
            {previewAd.ad_type === 'IMAGE' && (
              <img src={previewAd.optimized_file_url || previewAd.original_file_url} alt={previewAd.ad_title} className="w-full rounded max-h-64 object-contain bg-black" />
            )}
            <div className="text-xs text-slate-300 space-y-1">
              <p><b>File:</b> {previewAd.original_file_name || previewAd.social_url}</p>
              <p><b>Volume:</b> {previewAd.audio_volume}% | <b>Duration:</b> {formatDuration(previewAd.duration_seconds)}</p>
              <p><b>Schedule:</b> {previewAd.schedule_type}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
