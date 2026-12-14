// Off-Road Maps (Database) tab: Texas beta.
(function () {
  const $ = id => document.getElementById(id);
  const DATA = window.GRIP_MAPSDB || [];
  const TYPES = { np: 'National Park Service', nf: 'National Forest', ng: 'National Grassland', sp: 'State Park', sf: 'State Forest', or: 'Off-Road Park / OHV Area' };
  const COL = { np: '#4f9d57', nf: '#7f8f3a', ng: '#c9a93a', sp: '#3d87c9', sf: '#2aa08f', or: '#e8650f' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  // ---------- offline PDFs (IndexedDB) ----------
  let dbp;
  const idb = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('grip-maps', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pdfs');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('pdfs', mode); const out = fn(t.objectStore('pdfs')); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); };
  let offline = {}; // id -> [{key,name,size}]
  async function loadOffline() {
    offline = {};
    try {
      const d = await idb();
      await new Promise(res => { const c = d.transaction('pdfs').objectStore('pdfs').openCursor(); c.onsuccess = () => { const cur = c.result; if (!cur) return res(); const v = cur.value; (offline[v.id] = offline[v.id] || []).push({ key: cur.key, name: v.name, size: v.blob.size }); cur.continue(); }; c.onerror = () => res(); });
    } catch (e) {}
  }

  // ---------- state ----------
  let fav = new Set(ls.get('grip-mapfav', []));
  const st = Object.assign({ v: 'all', q: '', type: '', city: '', sort: 'near', ohv: false }, ls.get('grip-dbstate', {}));
  let here = null, map, layer, built = false, shown = 60, focusId = null;
  const save = () => ls.set('grip-dbstate', { v: st.v, type: st.type, city: st.city, sort: st.sort, ohv: st.ohv });

  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 6371 * 2 * Math.asin(Math.sqrt(x)); };
  const miles = p => here ? km(here[0], here[1], p.la, p.lo) * 0.621371 : null;

  function list() {
    const q = st.q.trim().toLowerCase();
    let r = DATA.filter(p =>
      (st.v === 'all' || (st.v === 'fav' ? fav.has(p.id) : offline[p.id])) &&
      (!st.type || p.t === st.type) && (!st.city || p.c === st.city) && (!st.ohv || p.ohv) &&
      (!q || (p.n + ' ' + p.c + ' ' + p.co + ' ' + TYPES[p.t]).toLowerCase().includes(q)));
    if (st.sort === 'near' && here) r.sort((a, b) => miles(a) - miles(b)); else r.sort((a, b) => a.n.localeCompare(b.n));
    return r;
  }

  // ---------- rendering ----------
  const star = p => `<button type="button" class="db-star${fav.has(p.id) ? ' on' : ''}" data-fav="${p.id}" aria-pressed="${fav.has(p.id)}" aria-label="${fav.has(p.id) ? 'Remove from' : 'Add to'} favorites">${fav.has(p.id) ? '★' : '☆'}</button>`;
  function mapsHtml(p) {
    const off = (offline[p.id] || []).map(o => `<button type="button" class="db-pdf off" data-open="${esc(o.key)}"><span class="ic">PDF</span>${esc(o.name)}<span class="ok">Offline ✓</span></button><button type="button" class="db-x" data-del="${esc(o.key)}" aria-label="Remove offline copy of ${esc(o.name)}">✕</button>`).join('');
    const on = p.m.map(([t, u, k]) => `<a class="db-pdf" href="${esc(u)}" target="_blank" rel="noopener">${k === 'pdf' ? '<span class="ic">PDF</span>' : '<span class="ic web">WEB</span>'}${esc(t)}</a>`).join('');
    return `<div class="db-pdfs">${off}${on}<button type="button" class="db-add" data-add="${p.id}">+ Save a PDF offline</button></div>`;
  }
  function card(p) {
    const d = miles(p);
    return `<article class="db-card${p.id === focusId ? ' focus' : ''}" data-id="${p.id}">
      <div class="db-top"><div><span class="db-badge" style="--c:${COL[p.t]}">${TYPES[p.t]}</span>${p.ohv ? '<span class="db-badge ohv">Off-road driving</span>' : ''}
      <h3><button type="button" class="db-name" data-go="${p.id}">${esc(p.n)}</button></h3>
      <p class="db-meta">${esc(p.c)}, TX${p.co ? ' · ' + esc(p.co) + ' County' : ''}${d != null ? ' · ' + Math.round(d) + ' mi away' : ''}</p></div>${star(p)}</div>
      ${p.note ? `<p class="db-note">${esc(p.note)}</p>` : ''}
      ${mapsHtml(p)}
      <p class="db-src">Source: ${esc(p.s)}${p.approx ? ' · pin is approximate' : ''}</p></article>`;
  }
  function render() {
    const r = list();
    const nf = DATA.filter(p => fav.has(p.id)).length, no = DATA.filter(p => offline[p.id]).length;
    $('db-n-fav').textContent = nf; $('db-n-off').textContent = no;
    document.querySelectorAll('#db-sub button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.v));
    const what = st.v === 'fav' ? 'favorite' : st.v === 'off' ? 'offline' : '';
    $('db-count').textContent = r.length ? `${r.length} ${what ? what + ' ' : ''}place${r.length === 1 ? '' : 's'} in Texas${st.sort === 'near' && here ? ' · nearest first' : ''}` : '';
    $('db-res').innerHTML = r.length ? r.slice(0, shown).map(card).join('') + (r.length > shown ? `<button type="button" class="db-more" id="db-more">Show ${Math.min(60, r.length - shown)} more</button>` : '')
      : `<div class="db-empty">${st.v === 'fav' ? 'No favorites yet. Tap ☆ on any place to save it here.' : st.v === 'off' ? 'No offline maps yet. Open a place, download its PDF, then tap “+ Save a PDF offline” and pick the file.' : 'Nothing matches. Try clearing a filter.'}</div>`;
    drawPins(r);
  }

  // ---------- map ----------
  function starIcon(p) { return L.divIcon({ className: 'db-staricon', html: `<span style="color:${COL[p.t]}">★</span>`, iconSize: [30, 30], iconAnchor: [15, 16] }); }
  function popup(p) { return `<div class="db-pop"><span class="db-badge" style="--c:${COL[p.t]}">${TYPES[p.t]}</span>${star(p)}<h3>${esc(p.n)}</h3><p class="db-meta">${esc(p.c)}, TX${miles(p) != null ? ' · ' + Math.round(miles(p)) + ' mi' : ''}</p>${mapsHtml(p)}</div>`; }
  function drawPins(r) {
    if (!map) return;
    layer.clearLayers();
    const pts = [];
    for (const p of r) {
      const m = fav.has(p.id) ? L.marker([p.la, p.lo], { icon: starIcon(p), title: p.n, zIndexOffset: 500 })
        : L.circleMarker([p.la, p.lo], { radius: 7, color: '#111', weight: 1.5, fillColor: COL[p.t], fillOpacity: 1 });
      m.bindPopup(() => popup(p), { maxWidth: 290 }); m.on('click', () => { focusId = p.id; });
      m.addTo(layer); pts.push([p.la, p.lo]);
    }
    if (st.v !== 'all' && pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 9 });
  }
  function buildMap() {
    if (built || !window.L) return; built = true;
    map = L.map('db-map', { preferCanvas: true, zoomControl: true, attributionControl: true }).setView([31.2, -99.3], 5);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Map © Esri, HERE, Garmin, USGS' }).addTo(map);
    layer = L.layerGroup().addTo(map);
    const lg = L.control({ position: 'bottomleft' });
    lg.onAdd = () => { const d = L.DomUtil.create('div', 'db-legend'); d.innerHTML = Object.keys(TYPES).map(k => `<span><i style="background:${COL[k]}"></i>${TYPES[k]}</span>`).join('') + '<span><b>★</b> Favorite</span>'; return d; };
    lg.addTo(map);
  }
  function goTo(id) {
    const p = DATA.find(x => x.id === id); if (!p || !map) return;
    focusId = id; map.setView([p.la, p.lo], Math.max(map.getZoom(), 9));
    layer.eachLayer(m => { const ll = m.getLatLng(); if (ll.lat === p.la && ll.lng === p.lo) m.openPopup(); });
    $('db-map').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---------- events ----------
  function toggleFav(id) { fav.has(id) ? fav.delete(id) : fav.add(id); ls.set('grip-mapfav', [...fav]); const keep = map && map.getCenter(), z = map && map.getZoom(); render(); if (keep && st.v === 'all') map.setView(keep, z, { animate: false }); }
  let addFor = null;
  async function openKey(key) {
    try { const v = await tx('readonly', s => s.get(key)); if (!v) return; const u = URL.createObjectURL(v.blob); const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); } catch (e) { alertMsg('Could not open that file.'); }
  }
  function alertMsg(t) { const el = $('db-toast'); el.textContent = t; el.hidden = false; clearTimeout(alertMsg.t); alertMsg.t = setTimeout(() => el.hidden = true, 3500); }
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-fav],[data-go],[data-add],[data-open],[data-del],#db-more');
    if (!t || !t.closest('#tab-db')) return;
    if (t.dataset.fav) toggleFav(t.dataset.fav);
    else if (t.dataset.go) goTo(t.dataset.go);
    else if (t.dataset.add) { addFor = t.dataset.add; $('db-file').value = ''; $('db-file').click(); }
    else if (t.dataset.open) openKey(t.dataset.open);
    else if (t.dataset.del) { await tx('readwrite', s => s.delete(t.dataset.del)); await loadOffline(); render(); alertMsg('Offline copy removed.'); }
    else if (t.id === 'db-more') { shown += 60; render(); }
  });
  $('db-file').addEventListener('change', async () => {
    const f = $('db-file').files[0]; if (!f || !addFor) return;
    const key = addFor + '|' + Date.now();
    try { await tx('readwrite', s => s.put({ id: addFor, name: f.name.replace(/\.[^.]+$/, ''), blob: f, saved: Date.now() }, key)); await loadOffline(); render(); alertMsg('Saved for offline use.'); }
    catch (e) { alertMsg('Could not save the file (storage may be full).'); }
  });
  $('db-sub').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.v = b.dataset.v; shown = 60; save(); render(); if (st.v === 'all' && map) map.setView([31.2, -99.3], 5); });
  $('db-q').addEventListener('input', () => { st.q = $('db-q').value; shown = 60; render(); });
  for (const [id, k] of [['db-type', 'type'], ['db-city', 'city'], ['db-sort', 'sort']]) $(id).addEventListener('change', () => { st[k] = $(id).value; shown = 60; save(); render(); });
  $('db-ohv').addEventListener('change', () => { st.ohv = $('db-ohv').checked; save(); render(); });

  // filter options
  $('db-type').innerHTML = '<option value="">All types</option>' + Object.keys(TYPES).map(k => `<option value="${k}">${TYPES[k]}</option>`).join('');
  $('db-city').innerHTML = '<option value="">Any city</option>' + [...new Set(DATA.map(p => p.c))].sort().map(c => `<option>${esc(c)}</option>`).join('');
  $('db-type').value = st.type; $('db-city').value = st.city; $('db-sort').value = st.sort; $('db-ohv').checked = st.ohv;

  let located = false;
  function locate() {
    if (located || !navigator.geolocation) return; located = true;
    navigator.geolocation.getCurrentPosition(p => { here = [p.coords.latitude, p.coords.longitude]; render(); }, () => {}, { maximumAge: 600000, timeout: 10000 });
  }
  window.TM_dbTab = on => { if (!on) return; buildMap(); locate(); setTimeout(() => { map && map.invalidateSize(); render(); }, 0); };
  loadOffline().then(() => { if ($('tab-db').classList.contains('active')) window.TM_dbTab(true); });
})();
