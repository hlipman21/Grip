// Places & directions: save coordinates, type in coordinates, and get live driving directions.
// Routing uses the public OSRM demo server (OpenStreetMap roads); turn-by-turn voice goes to Google/Apple Maps.
(function () {
  const map = window.TM_map; if (!map) return;
  const $ = id => document.getElementById(id);
  const esc = x => String(x ?? '').replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
  const fmt = (lat, lng) => `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  const toast = t => { const el = $('pl-toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2400); };
  const miles = m => { const mi = m / 1609.34; return mi < 0.1 ? Math.round(m * 3.28084) + ' ft' : (mi < 10 ? mi.toFixed(1) : Math.round(mi)) + ' mi'; };
  const dur = s => { const h = Math.floor(s / 3600), mn = Math.round(s % 3600 / 60); return h ? `${h} h ${mn} min` : `${Math.max(1, mn)} min`; };
  const hav = (a, b) => { const R = 6371000, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

  // ---------- coordinate parsing: decimal, N/S/E/W, or degrees-minutes-seconds ----------
  function parseCoords(text) {
    let t = String(text).trim().replace(/[′’]/g, "'").replace(/[″”]/g, '"').replace(/''/g, '"');
    const dms = [...t.matchAll(/(-?\d+(?:\.\d+)?)\s*(?:°|º|d|\s)\s*(?:(\d+(?:\.\d+)?)\s*['m]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:"|s)\s*)?([NSEW])/gi)];
    let lat, lng;
    if (dms.length === 2) {
      const val = m => { let v = Math.abs(+m[1]) + (+m[2] || 0) / 60 + (+m[3] || 0) / 3600; if (/[SW]/i.test(m[4]) || +m[1] < 0) v = -v; return { v, h: m[4].toUpperCase() }; };
      const [a, b] = dms.map(val);
      if (/[NS]/.test(a.h)) { lat = a.v; lng = b.v; } else { lat = b.v; lng = a.v; }
    } else {
      const nums = [...t.matchAll(/(-?\d+(?:\.\d+)?)\s*([NSEW])?/gi)];
      if (nums.length !== 2) return null;
      const v = nums.map(m => { let x = +m[1]; if (m[2] && /[SW]/i.test(m[2])) x = -Math.abs(x); return { x, h: (m[2] || '').toUpperCase() }; });
      if (v[0].h === 'E' || v[0].h === 'W' || v[1].h === 'N' || v[1].h === 'S') { lat = v[1].x; lng = v[0].x; } else { lat = v[0].x; lng = v[1].x; }
      if (Math.abs(lat) > 90 && Math.abs(lng) <= 90) [lat, lng] = [lng, lat];
    }
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat, lng };
  }

  // ---------- pins ----------
  const pinIcon = color => L.divIcon({ className: 'tm-pin', iconSize: [28, 38], iconAnchor: [14, 38], popupAnchor: [0, -34],
    html: `<svg viewBox="0 0 24 32" width="28" height="38"><path d="M12 1C5.9 1 1 5.9 1 12c0 8.3 11 19 11 19s11-10.7 11-19C23 5.9 18.1 1 12 1z" fill="${color}" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="#fff"/></svg>` });
  const SAVED = pinIcon('#7b3fe4'), TARGET = pinIcon('#d93025');
  const savedLayer = L.layerGroup().addTo(map);
  let target = null, targetMarker = null;

  // ---------- saved places (kept in this browser) ----------
  let places = [];
  try { places = JSON.parse(localStorage.getItem('tm-places') || '[]'); } catch (e) { places = []; }
  const persist = () => { try { localStorage.setItem('tm-places', JSON.stringify(places)); } catch (e) { toast('Couldn’t save on this device'); } };
  function addPlace(lat, lng, name) {
    const p = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name || `Saved spot ${places.length + 1}`, lat: +lat.toFixed(6), lng: +lng.toFixed(6), created: Date.now() };
    places.unshift(p); persist(); renderPlaces(); toast('Saved: ' + p.name);
    return p;
  }
  function renderPlaces() {
    savedLayer.clearLayers();
    for (const p of places) L.marker([p.lat, p.lng], { icon: SAVED, title: p.name }).bindPopup(() => popupHtml(p.name, p.lat, p.lng, false)).addTo(savedLayer);
    $('pl-count').textContent = places.length ? `(${places.length})` : '';
    $('pl-list').innerHTML = places.length ? places.map(p => `<li data-id="${esc(p.id)}">
        <input class="pl-name" value="${esc(p.name)}" aria-label="Name for ${esc(p.name)}">
        <span class="pl-c">${fmt(p.lat, p.lng)}</span>
        <div class="pl-acts"><button type="button" data-a="go">Show</button><button type="button" data-a="dir">Directions</button><button type="button" data-a="copy">Copy</button><button type="button" data-a="del" class="del">Delete</button></div></li>`).join('')
      : '<li class="empty mute small">No saved places yet. Save your location, the map center, or a dropped pin.</li>';
  }
  $('pl-list').addEventListener('change', e => {
    if (!e.target.classList.contains('pl-name')) return;
    const p = places.find(x => x.id === e.target.closest('li').dataset.id); if (!p) return;
    p.name = e.target.value.trim() || p.name; persist(); renderPlaces();
  });
  $('pl-list').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = places.find(x => x.id === b.closest('li').dataset.id); if (!p) return;
    if (b.dataset.a === 'go') { map.setView([p.lat, p.lng], Math.max(map.getZoom(), 15)); }
    if (b.dataset.a === 'dir') { setTarget(p.lat, p.lng, p.name, false); directions(); }
    if (b.dataset.a === 'copy') copy(fmt(p.lat, p.lng));
    if (b.dataset.a === 'del') {
      if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tap to confirm'; setTimeout(() => { b.classList.remove('armed'); b.textContent = 'Delete'; }, 3000); return; }
      places = places.filter(x => x.id !== p.id); persist(); renderPlaces(); toast('Deleted');
    }
  });

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast('Copied'); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Copied'); } catch (e2) { toast('Couldn’t copy'); } ta.remove(); }
  }
  $('pl-copy').addEventListener('click', () => places.length ? copy(places.map(p => `${p.name}\t${fmt(p.lat, p.lng)}`).join('\n')) : toast('Nothing saved yet'));
  $('pl-gpx').addEventListener('click', () => {
    if (!places.length) { toast('Nothing saved yet'); return; }
    const x = s => String(s).replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
    const gpx = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Grip: 4x4 Off-Road" xmlns="http://www.topografix.com/GPX/1/1">\n` +
      places.map(p => `  <wpt lat="${p.lat}" lon="${p.lng}"><name>${x(p.name)}</name><time>${new Date(p.created).toISOString()}</time></wpt>`).join('\n') + '\n</gpx>\n';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([gpx], { type: 'application/gpx+xml' })); a.download = 'Grip places.gpx';
    document.body.appendChild(a); a.click(); a.remove();
  });

  // ---------- my location ----------
  let lastFix = null;
  function locate(timeout = 12000) {
    return new Promise(res => {
      if (!navigator.geolocation) return res(null);
      navigator.geolocation.getCurrentPosition(p => { lastFix = [p.coords.latitude, p.coords.longitude]; res(lastFix); }, () => res(null), { enableHighAccuracy: true, timeout, maximumAge: 15000 });
    });
  }
  $('save-me').addEventListener('click', async () => {
    toast('Finding your location…');
    const f = await locate(); if (!f) { toast('Couldn’t get your location'); return; }
    addPlace(f[0], f[1], 'My spot ' + new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
    map.setView(f, Math.max(map.getZoom(), 15));
  });
  $('save-center').addEventListener('click', () => { const c = map.getCenter(); addPlace(c.lat, c.lng); });

  // ---------- target pin + popup ----------
  const popupHtml = (name, lat, lng, isTarget) => `<h4>${esc(name)}</h4><p>${fmt(lat, lng)}</p>
    <div class="links pin-acts"><button type="button" class="pin-dir" data-lat="${lat}" data-lng="${lng}" data-name="${esc(name)}">Directions</button>${isTarget ? `<button type="button" class="pin-save" data-lat="${lat}" data-lng="${lng}">Save</button>` : ''}<button type="button" class="pin-copy" data-c="${fmt(lat, lng)}">Copy</button></div>`;
  function setTarget(lat, lng, name, open = true) {
    target = { lat, lng, name: name || 'Pin' };
    if (targetMarker) map.removeLayer(targetMarker);
    targetMarker = L.marker([lat, lng], { icon: TARGET, title: target.name }).bindPopup(popupHtml(target.name, lat, lng, true)).addTo(map);
    if (open) { map.setView([lat, lng], Math.max(map.getZoom(), 14)); targetMarker.openPopup(); }
    $('target').hidden = false; $('t-name').textContent = target.name; $('t-coords').textContent = fmt(lat, lng);
  }
  map.on('popupopen', e => {
    const el = e.popup.getElement(); if (!el) return;
    el.querySelectorAll('.pin-dir').forEach(b => b.onclick = () => { setTarget(+b.dataset.lat, +b.dataset.lng, b.dataset.name, false); openPanel(); directions(); });
    el.querySelectorAll('.pin-save').forEach(b => b.onclick = () => { addPlace(+b.dataset.lat, +b.dataset.lng, target && target.name !== 'Dropped pin' && target.name !== 'Typed coordinates' ? target.name : undefined); map.closePopup(); });
    el.querySelectorAll('.pin-copy').forEach(b => b.onclick = () => copy(b.dataset.c));
  });
  $('t-dir').addEventListener('click', () => directions());
  $('t-save').addEventListener('click', () => target && addPlace(target.lat, target.lng));
  $('t-copy').addEventListener('click', () => target && copy(fmt(target.lat, target.lng)));

  $('coord-form').addEventListener('submit', e => {
    e.preventDefault();
    const c = parseCoords($('coord-in').value);
    if (!c) { $('coord-err').hidden = false; $('coord-err').textContent = 'Couldn’t read that. Try 30.5104, -95.7650'; return; }
    $('coord-err').hidden = true;
    setTarget(c.lat, c.lng, 'Typed coordinates');
  });
  $('coord-in').addEventListener('input', () => { $('coord-err').hidden = true; });

  // ---------- directions ----------
  const routeLayer = L.layerGroup().addTo(map);
  let route = null, routeFrom = null, following = false, watchId = null, meDot = null, lastRouteAt = 0, wake = null;
  const extLinks = () => {
    if (!target) return;
    $('r-gmap').href = `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}&travelmode=driving`;
    $('r-amap').href = `https://maps.apple.com/?daddr=${target.lat},${target.lng}&dirflg=d`;
  };
  async function fetchRoute(from, to) {
    const url = `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`;
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 15000);
    try {
      const j = await (await fetch(url, { signal: ac.signal })).json();
      if (j.code !== 'Ok' || !j.routes?.length) throw new Error(j.message || 'No road route found');
      const r = j.routes[0];
      return { coords: r.geometry.coordinates.map(p => [p[1], p[0]]), dist: r.distance, time: r.duration };
    } finally { clearTimeout(tm); }
  }
  function drawRoute(fit) {
    routeLayer.clearLayers();
    if (!route) return;
    L.polyline(route.coords, { color: '#fff', weight: 9, opacity: .9 }).addTo(routeLayer);
    L.polyline(route.coords, { color: '#1a73e8', weight: 5, opacity: 1 }).addTo(routeLayer);
    if (fit) map.fitBounds(L.latLngBounds(route.coords), { padding: [40, 40] });
  }
  function showSummary(note) {
    const s = route ? `${miles(route.dist)} · ${dur(route.time)}` : '';
    $('route').hidden = !route; $('route-bar').hidden = !route;
    $('r-sum').textContent = s; $('rb-sum').textContent = s;
    $('r-to').textContent = target ? 'To ' + target.name : ''; $('rb-to').textContent = target ? target.name : '';
    if (note !== undefined) $('r-note').textContent = note;
    $('r-follow').textContent = $('rb-follow').textContent = following ? 'Stop live' : 'Start live';
  }
  async function directions() {
    if (!target) { toast('Pick a destination first'); return; }
    extLinks();
    $('route').hidden = false; $('r-sum').textContent = 'Finding route…'; $('r-note').textContent = '';
    let from = await locate(), note = '';
    if (!from) { const c = map.getCenter(); from = [c.lat, c.lng]; note = 'Your location isn’t available here, so this route starts from the map center.'; }
    try {
      route = await fetchRoute(from, [target.lat, target.lng]); routeFrom = from; lastRouteAt = Date.now();
      const gap = hav(route.coords[route.coords.length - 1], [target.lat, target.lng]);
      if (gap > 200) note = (note ? note + ' ' : '') + `The nearest mapped road ends ${miles(gap)} from the pin; the rest may be a trail or off-road.`;
      drawRoute(true); showSummary(note);
    } catch (err) {
      route = null; drawRoute(); showSummary('');
      $('route').hidden = false; $('r-sum').textContent = 'Couldn’t get a route';
      $('r-note').textContent = (err.name === 'AbortError' ? 'The route service timed out.' : err.message) + ' Try Google Maps or Apple Maps below.';
    }
  }

  // live follow: keep the map on you, update what's left, re-route if you leave the route
  function onPos(p) {
    const here = [p.coords.latitude, p.coords.longitude]; lastFix = here;
    if (!meDot) meDot = L.circleMarker(here, { radius: 9, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(map);
    else meDot.setLatLng(here);
    if (following) map.setView(here, Math.max(map.getZoom(), 15), { animate: true });
    if (!target || !route) return;
    const toGo = hav(here, [target.lat, target.lng]);
    if (toGo < 40) { stopFollow(); showSummary('You’ve arrived.'); toast('You’ve arrived'); return; }
    let near = Infinity, idx = 0;
    route.coords.forEach((c, i) => { const d = hav(here, c); if (d < near) { near = d; idx = i; } });
    let rest = 0; for (let i = idx; i < route.coords.length - 1; i++) rest += hav(route.coords[i], route.coords[i + 1]);
    const t = route.time * (rest / Math.max(1, route.dist));
    $('r-sum').textContent = $('rb-sum').textContent = `${miles(rest + near)} left · ${dur(t)}`;
    if ((near > 150 && Date.now() - lastRouteAt > 15000) || Date.now() - lastRouteAt > 120000) {
      lastRouteAt = Date.now();
      fetchRoute(here, [target.lat, target.lng]).then(r => { route = r; drawRoute(false); }).catch(() => {});
    }
  }
  async function startFollow() {
    if (!navigator.geolocation) { toast('Live location isn’t available here'); return; }
    following = true;
    watchId = navigator.geolocation.watchPosition(onPos, () => toast('Lost GPS signal'), { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
    try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { wake = null; }
    showSummary(); closePanel();
  }
  function stopFollow() {
    following = false;
    if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null;
    try { wake?.release(); } catch (e) {} wake = null;
    showSummary();
  }
  const toggleFollow = () => following ? stopFollow() : startFollow();
  $('r-follow').addEventListener('click', toggleFollow);
  $('rb-follow').addEventListener('click', toggleFollow);
  function clearRoute() { stopFollow(); route = null; routeLayer.clearLayers(); if (meDot) { map.removeLayer(meDot); meDot = null; } showSummary(''); }
  $('r-clear').addEventListener('click', clearRoute);
  $('rb-clear').addEventListener('click', clearRoute);
  $('rb-open').addEventListener('click', openPanel);

  // ---------- panel open/close (shares the side slot with Camping) ----------
  function openPanel() {
    if (document.body.classList.contains('camp-mode')) window.TM_setCamp?.(false);
    document.body.classList.add('places-mode'); $('places-toggle').setAttribute('aria-pressed', 'true');
  }
  function closePanel() { document.body.classList.remove('places-mode'); $('places-toggle').setAttribute('aria-pressed', 'false'); }
  $('places-toggle').addEventListener('click', openPanel);
  $('places-close').addEventListener('click', closePanel);

  window.TM_places = { target: (lat, lng, name) => { setTarget(lat, lng, name); }, close: closePanel, parse: parseCoords };
  renderPlaces(); showSummary('');
})();
