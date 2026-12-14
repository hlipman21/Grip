// Map + camping. Leaflet with free public tile and data services:
//  - Satellite: Esri World Imagery (+ Esri reference labels)
//  - Street: OpenStreetMap   - Topo: USGS The National Map
//  - Public land: BLM Surface Management Agency (who manages each parcel)
//  - Camping: US Forest Service Recreation Opportunities (campgrounds + dispersed)
//             and OpenStreetMap campsites via the Overpass API
(function () {
  const $ = id => document.getElementById(id);
  const esc = x => String(x ?? '').replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
  const status = t => { $('status').textContent = t || ''; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // ---------- map + basemaps ----------
  const view = store.get('tm-view', { c: [38.5, -110.5], z: 6 });
  const map = L.map('map', { zoomControl: false, center: view.c, zoom: view.z, preferCanvas: true }); // canvas drawing keeps thousands of campsite dots smooth
  window.TM_map = map;
  L.control.zoom({ position: 'topright' }).addTo(map);
  L.control.scale({ position: 'bottomright', metric: false }).addTo(map);

  const esri = p => `https://server.arcgisonline.com/ArcGIS/rest/services/${p}/MapServer/tile/{z}/{y}/{x}`;
  const imagery = () => L.tileLayer(esri('World_Imagery'), { maxZoom: 20, maxNativeZoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' });
  // Street view: a light street map recolored so land is pure white and only water is colored
  const WATER = [140, 196, 240]; // water blue
  const WhiteWater = L.TileLayer.extend({
    createTile(coords, done) {
      const cv = document.createElement('canvas'), img = new Image();
      cv.width = cv.height = 256;
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        const ctx = cv.getContext('2d', { willReadFrequently: true }); // CPU canvas: reading pixels back is fast
        ctx.drawImage(img, 0, 0);
        try {
          const d = ctx.getImageData(0, 0, cv.width, cv.height), p = d.data;
          for (let i = 0; i < p.length; i += 4) {
            const r = p[i], g = p[i + 1], b = p[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
            if (b - r >= 18 && b >= g && b > 120) { // blue = water
              const lum = (r + g + b) / 3, k = lum >= 150 ? 1 : lum / 170; // one even blue; darker water labels stay readable
              p[i] = WATER[0] * k; p[i + 1] = WATER[1] * k; p[i + 2] = Math.min(255, WATER[2] * k);
            } else if (mn >= 205 && mx - mn <= 40) { // light land fills (beige, gray, built-up areas) -> white
              p[i] = p[i + 1] = p[i + 2] = 255;
            } else if (g >= r && g >= b && mn >= 150 && mx - mn <= 90) { // park and forest greens -> white
              p[i] = p[i + 1] = p[i + 2] = 255;
            }
          }
          ctx.putImageData(d, 0, 0);
        } catch (e) { /* image not readable: keep the plain light map */ }
        done(null, cv);
      };
      img.onerror = () => done(new Error('tile failed'), cv);
      img.src = this.getTileUrl(coords);
      return cv;
    }
  });
  const bases = {
    hybrid: L.layerGroup([imagery(), L.tileLayer(esri('Reference/World_Transportation'), { maxZoom: 20, maxNativeZoom: 19 }), L.tileLayer(esri('Reference/World_Boundaries_and_Places'), { maxZoom: 20, maxNativeZoom: 19 })]),
    satellite: imagery(),
    street: new WhiteWater(esri('World_Street_Map'), { maxZoom: 20, maxNativeZoom: 19, updateWhenZooming: false, keepBuffer: 3, attribution: 'Map © Esri, HERE, Garmin, USGS, OpenStreetMap contributors' }),
    topo: L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 16, attribution: 'USGS The National Map' })
  };
  let base = store.get('tm-base', 'hybrid');
  if (!bases[base]) base = 'hybrid';
  function setBase(name) {
    map.removeLayer(bases[base]); base = name; bases[base].addTo(map);
    document.querySelectorAll('.basemaps button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.base === name)));
    store.set('tm-base', name);
  }
  setBase(base);
  document.querySelector('.basemaps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setBase(b.dataset.base); });

  // ---------- coordinates, saved view, dropped pin ----------
  const fmt = ll => `${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}`;
  const showCenter = () => { $('coords').textContent = fmt(map.getCenter()); };
  map.on('move', showCenter); showCenter();
  map.on('moveend', () => { const c = map.getCenter(); store.set('tm-view', { c: [c.lat, c.lng], z: map.getZoom() }); });
  const dirLinks = (lat, lng) => `<div class="links"><a href="https://maps.apple.com/?daddr=${lat},${lng}" target="_blank" rel="noopener">Apple Maps</a><a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" rel="noopener">Google Maps</a></div>`;
  let pin = null;
  map.on('contextmenu', e => { // long-press on touch, right-click on desktop
    if (window.TM_places) { window.TM_places.target(e.latlng.lat, e.latlng.lng, 'Dropped pin'); return; }
    if (pin) map.removeLayer(pin);
    pin = L.marker(e.latlng).addTo(map).bindPopup(`<h4>Dropped pin</h4><p>${fmt(e.latlng)}</p>${dirLinks(e.latlng.lat.toFixed(5), e.latlng.lng.toFixed(5))}`).openPopup();
  });

  // ---------- my location ----------
  let me = null;
  $('locate').addEventListener('click', () => { status('Finding you…'); map.locate({ setView: true, maxZoom: 13, enableHighAccuracy: true }); });
  map.on('locationfound', e => {
    status('');
    if (me) map.removeLayer(me);
    me = L.layerGroup([L.circle(e.latlng, { radius: e.accuracy, weight: 1, color: '#e8650f', fillOpacity: .12 }), L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#e8650f', fillOpacity: 1 })]).addTo(map);
  });
  map.on('locationerror', e => status(location.protocol === 'https:' || location.hostname === 'localhost' ? 'Location unavailable: ' + e.message : 'Location needs https or localhost'));

  // ---------- place search (Esri World Geocoder, OpenStreetMap Nominatim as backup) ----------
  $('search').addEventListener('submit', async e => {
    e.preventDefault();
    const q = $('q').value.trim(); if (!q) return;
    status('Searching…');
    try {
      const j = await (await fetch('https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&maxLocations=1&outFields=Match_addr&SingleLine=' + encodeURIComponent(q))).json();
      const hit = (j.candidates || [])[0];
      if (hit) {
        const x = hit.extent;
        if (x) map.fitBounds([[x.ymin, x.xmin], [x.ymax, x.xmax]], { maxZoom: 14 }); else map.setView([hit.location.y, hit.location.x], 13);
        status(''); return;
      }
    } catch (err) { /* try the backup */ }
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(q));
      const [hit] = await r.json();
      if (!hit) { status('No match for “' + q + '”'); return; }
      const bb = hit.boundingbox.map(Number);
      map.fitBounds([[bb[0], bb[2]], [bb[1], bb[3]]], { maxZoom: 14 });
      status('');
    } catch (err) { status('Search failed (offline?)'); }
  });

  // ---------- public land (BLM Surface Management Agency) ----------
  const SMA = 'https://gis.blm.gov/arcgis/rest/services/lands/BLM_Natl_SMA_Cached_without_PriUnk/MapServer';
  map.createPane('land').style.zIndex = 250; // above basemaps, below markers
  const land = L.tileLayer(SMA + '/tile/{z}/{y}/{x}', { pane: 'land', updateWhenZooming: false, maxZoom: 20, maxNativeZoom: 14, opacity: .45, attribution: 'Land status: BLM SMA' });
  // land open to free dispersed camping: BLM land + National Forest System land only
  const BLM_ONLY = 'https://gis.blm.gov/arcgis/rest/services/lands/BLM_Natl_SMA_Cached_BLM_Only/MapServer';
  const FS_OWN = 'https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_BasicOwnership_02/MapServer';
  const ExportTiles = L.TileLayer.extend({ // draws an ArcGIS MapServer that has no tile cache, one 256px tile at a time
    getTileUrl(c) {
      const p1 = L.point(c.x * 256, c.y * 256), p2 = p1.add([256, 256]);
      const nw = L.CRS.EPSG3857.project(this._map.unproject(p1, c.z)), se = L.CRS.EPSG3857.project(this._map.unproject(p2, c.z));
      return `${this._url}/export?bbox=${nw.x},${se.y},${se.x},${nw.y}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&dpi=96&f=image`;
    }
  });
  const campBLM = L.tileLayer(BLM_ONLY + '/tile/{z}/{y}/{x}', { pane: 'land', updateWhenZooming: false, maxZoom: 20, maxNativeZoom: 14, opacity: .45, attribution: 'BLM land: BLM' });
  const campFS = new ExportTiles(FS_OWN, { pane: 'land', updateWhenZooming: false, updateWhenIdle: true, maxZoom: 20, minZoom: 9, opacity: .45, attribution: 'National Forest land: USFS' });
  const campLand = L.layerGroup([campBLM, campFS]);
  const setLandOpacity = v => { land.setOpacity(v); campBLM.setOpacity(v); campFS.setOpacity(v); };

  const legends = {};
  async function legendItems(url) {
    const j = await (await fetch(url + '/legend?f=json')).json(), seen = new Set(), out = [];
    for (const l of j.layers || []) for (const x of l.legend || []) {
      const label = x.label || l.layerName;
      if (!x.imageData || !label || seen.has(label)) continue; seen.add(label);
      out.push({ label, src: `data:${x.contentType};base64,${x.imageData}` });
    }
    return out;
  }
  const row = (src, label) => `<div class="row"><img alt="" src="${esc(src)}"><span>${esc(label)}</span></div>`;
  async function loadLegend() {
    const free = $('l-free').checked, k = free ? 'free' : 'all';
    if (legends[k]) { $('legend').innerHTML = legends[k]; return; }
    $('legend').textContent = 'Loading…';
    try {
      if (free) {
        const [blm, fs] = await Promise.all([legendItems(BLM_ONLY).catch(() => []), legendItems(FS_OWN).catch(() => [])]);
        const b = blm.find(x => /bureau of land|blm/i.test(x.label)) || blm[0], f = fs.find(x => /forest/i.test(x.label)) || fs[0];
        legends[k] = (b ? row(b.src, 'BLM land') : '') + (f ? row(f.src, 'National forest land (appears when zoomed in)') : '');
      } else {
        legends[k] = (await legendItems(SMA)).map(x => row(x.src, x.label)).join('');
      }
      if (!legends[k]) throw new Error('empty');
      if ($('l-free').checked === free) $('legend').innerHTML = legends[k];
    } catch (err) {
      delete legends[k];
      $('legend').textContent = 'Couldn’t load the map key right now.';
    }
  }
  function applyLand() {
    const free = $('l-free').checked;
    map.removeLayer(land); map.removeLayer(campLand);
    $('l-land-l').textContent = free ? 'Pull-off-anywhere land (BLM + national forest)' : 'Public land (who manages it)';
    if (campOn && $('l-land').checked) (free ? campLand : land).addTo(map);
    if (campOn) loadLegend();
  }


  // fetch with a time limit so a slow service can't hang the search
  async function getJSON(url, opts = {}, ms = 20000) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(url, { ...opts, signal: ac.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) { throw new Error(e.name === 'AbortError' ? 'timed out' : (e.message || 'failed')); }
    finally { clearTimeout(t); }
  }

  // ---------- campsites ----------
  const COL = { fsc: '#1f8a3b', fsd: '#7a5a12', blm: '#c98a00', osm: '#2b6fd6' };
  const LBL = { fsc: 'Forest Service campground', fsd: 'Forest Service dispersed', blm: 'BLM camping area', osm: 'Campsite (OpenStreetMap)' };
  const clusterIcon = kind => c => {
    const n = c.getChildCount(), s = n < 10 ? 34 : n < 100 ? 42 : 50;
    return L.divIcon({ html: `<div style="background:${COL[kind]}">${n}</div>`, className: 'cl', iconSize: [s, s] });
  };
  const mkGroup = kind => (L.markerClusterGroup ? L.markerClusterGroup({ iconCreateFunction: clusterIcon(kind), showCoverageOnHover: false, disableClusteringAtZoom: 12, maxClusterRadius: 55, chunkedLoading: true, animate: false, removeOutsideVisibleBounds: true }) : L.layerGroup());
  const groups = { fsc: mkGroup('fsc'), fsd: mkGroup('fsd'), blm: mkGroup('blm'), osm: mkGroup('osm') };
  const found = new Map(); // id -> result (kept as you pan)
  const OSM_MAX_MILES = 160;
  const OSM_FREE_MAX_MILES = 600; // free-only search is much lighter, so it can cover more ground
  let fsArea = null, osmArea = null, osmFreeArea = null; // areas already loaded

  function dot(kind, lat, lng, html) {
    return L.circleMarker([lat, lng], { radius: 13, color: '#fff', weight: 3, fillColor: COL[kind], fillOpacity: 1 }).bindPopup(html, { maxWidth: 300 });
  }
  const strip = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);

  // ---- is it free? (reads the agency's fee text) ----
  const txt = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const saysNoFee = s => /\bno fees?\b|\bfree\b|no charge|no cost|\$0(\.00)?\b|\bnone\b/.test(s);
  const saysPaid = s => /\$\s?\d*[1-9]|per night|\/night|nightly|per vehicle|per site|overnight fees?|camping fees?|fee required|day use/.test(s);
  // reads fee text sentence by sentence and only counts what applies to camping: 'free', 'paid' or null (unclear)
  function campFee(s) {
    if (!s) return null;
    const sents = s.split(/(?<=[.;!])\s+|\s+(?=no charge|no fee)/);
    const campy = x => /camp|overnight|night|\bsites?\b|stay/.test(x);
    const money = x => /\$\s?\d*[1-9]/.test(x);
    const freeCamp = sents.some(x => campy(x) && saysNoFee(x));
    const paidCamp = sents.some(x => campy(x) && !saysNoFee(x) && (money(x) || /fees? (apply|required|are charged)|per night|nightly/.test(x)));
    if (freeCamp && !paidCamp) return 'free';
    if (paidCamp) return 'paid';
    if (saysNoFee(s) && !saysPaid(s)) return 'free';
    if (saysPaid(s) && !/trail use|day use|parking/.test(s)) return 'paid';
    return null;
  }
  const freeBadge = r => r.free ? '<p class="free">Free camping</p>' : '';

  async function arcPages(url, base, pages = 6) {
    let feats = [];
    for (let page = 0; page < pages; page++) {
      const j = await getJSON(url + '?' + new URLSearchParams({ ...base, resultOffset: String(page * 2000) }), {}, 30000);
      if (j.error) throw new Error(j.error.message || 'service error');
      const f = j.features || []; feats = feats.concat(f);
      if (f.length < 2000 && !(j.exceededTransferLimit || j.properties?.exceededTransferLimit)) break;
    }
    return feats;
  }
  const envelope = b => ({ geometry: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(n => n.toFixed(4)).join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326', spatialRel: 'esriSpatialRelIntersects', geometryPrecision: '5', resultRecordCount: '2000', f: 'geojson' });

  async function fetchBLM(b) {
    const feats = await arcPages('https://gis.blm.gov/arcgis/rest/services/recreation/BLM_Natl_Recreation_Sites_Facilities/MapServer/2/query', {
      where: '1=1', outFields: 'RecAreaID,RecAreaName,RecAreaFeeDescription,RecAreaDescription,StayLimit,BLMRecURL,ActivityNames,RecAreaPhone', orderByFields: 'OBJECTID', ...envelope(b)
    });
    return feats.map(f => {
      const a = f.properties || {}, g = f.geometry; if (!g) return null;
      const [lng, lat] = g.coordinates, fee = txt(a.RecAreaFeeDescription), desc = txt(a.RecAreaDescription);
      const dispersed = /dispersed camping|primitive camping/.test(desc);
      const verdict = campFee(fee), free = verdict === 'free' || (verdict !== 'paid' && dispersed);
      const r = { id: 'blm' + a.RecAreaID, kind: 'blm', lat, lng, free, name: a.RecAreaName || 'BLM area', sub: dispersed ? 'Dispersed camping mentioned' : (a.StayLimit || '') };
      r.html = `<h4>${esc(a.RecAreaName)}</h4><p>BLM camping area</p>${freeBadge(r)}`
        + (a.RecAreaFeeDescription ? `<p>Fees: ${esc(strip(a.RecAreaFeeDescription))}</p>` : '<p>Fees: not listed</p>')
        + (a.StayLimit ? `<p>Stay limit: ${esc(strip(a.StayLimit))}</p>` : '')
        + (a.RecAreaPhone ? `<p>Phone: ${esc(a.RecAreaPhone)}</p>` : '')
        + `<div class="links">${/^https?:\/\//.test(a.BLMRecURL || '') ? `<a href="${esc(a.BLMRecURL)}" target="_blank" rel="noopener">BLM page</a>` : ''}</div>`
        + dirLinks(lat.toFixed(5), lng.toFixed(5));
      return r;
    }).filter(Boolean);
  }

  async function fetchUSFS(b) {
    const base = {
      where: "markeractivity LIKE '%Camping%'",
      geometry: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(n => n.toFixed(4)).join(','),
      geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326', spatialRel: 'esriSpatialRelIntersects', geometryPrecision: '5',
      outFields: 'recareaid,recareaname,recareaurl,forestname,markeractivity,feedescription,openstatus,open_season_start,open_season_end,restrictions',
      orderByFields: 'objectid', resultRecordCount: '2000', f: 'geojson'
    };
    let feats = [];
    for (let page = 0; page < 6; page++) {
      const j = await getJSON('https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_RecreationOpportunities_01/MapServer/0/query?' + new URLSearchParams({ ...base, resultOffset: String(page * 2000) }), {}, 30000);
      if (j.error) throw new Error(j.error.message || 'service error');
      const f = j.features || []; feats = feats.concat(f);
      if (f.length < 2000 && !(j.exceededTransferLimit || j.properties?.exceededTransferLimit)) break;
    }
    const out = [];
    for (const f of feats) {
      const a = f.properties || {}, g = f.geometry; if (!g) continue;
      const kind = /dispersed/i.test(a.markeractivity) ? 'fsd' : 'fsc';
      const [lng, lat] = g.coordinates;
      const season = a.open_season_start ? `${a.open_season_start} – ${a.open_season_end || ''}` : '';
      const fee = txt(a.feedescription);
      const verdict = campFee(fee), free = kind === 'fsd' ? verdict !== 'paid' : verdict === 'free';
      out.push({ id: 'fs' + a.recareaid + kind, kind, lat, lng, free, name: a.recareaname || 'Forest Service site', sub: a.forestname || a.markeractivity,
        html: `<h4>${esc(a.recareaname)}</h4><p>${esc(a.markeractivity)}${a.forestname ? ' · ' + esc(a.forestname) : ''}</p>${free ? '<p class="free">Free camping</p>' : ''}`
          + (a.openstatus ? `<p>Status: ${esc(a.openstatus)}</p>` : '')
          + (season ? `<p>Season: ${esc(season)}</p>` : '')
          + (a.feedescription ? `<p>Fees: ${esc(strip(a.feedescription))}</p>` : '')
          + (a.restrictions ? `<p>Restrictions: ${esc(strip(a.restrictions))}</p>` : '')
          + `<div class="links">${/^https?:\/\//.test(a.recareaurl || '') ? `<a href="${esc(a.recareaurl)}" target="_blank" rel="noopener">Forest Service page</a>` : ''}</div>`
          + dirLinks(lat.toFixed(5), lng.toFixed(5)) });
    }
    return out;
  }

  async function fetchOSM(b, freeOnlyQ) {
    const bb = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(n => n.toFixed(4)).join(',');
    const q = freeOnlyQ
      ? `[out:json][timeout:25];nwr["tourism"="camp_site"]["fee"="no"](${bb});out center tags 2000;`
      : `[out:json][timeout:25];nwr["tourism"~"^(camp_site|caravan_site)$"](${bb});out center tags 600;`;
    const servers = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
    let j, lastErr;
    for (const s of servers) {
      try { j = await getJSON(s, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }, 25000); break; }
      catch (e) { lastErr = e; }
    }
    if (!j) throw lastErr || new Error('failed');
    return (j.elements || []).map(el => {
      const t = el.tags || {}, lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
      if (lat == null) return null;
      const facts = [
        t.fee && `Fee: ${t.fee}`, t.backcountry === 'yes' && 'Backcountry site', t.toilets && `Toilets: ${t.toilets}`,
        t.drinking_water && `Drinking water: ${t.drinking_water}`, t.capacity && `Sites: ${t.capacity}`, t.operator && `Operator: ${t.operator}`
      ].filter(Boolean);
      const web = t.website || t['contact:website'];
      const drive = t.backcountry !== 'yes' && !/^(no|private)$/.test(t.access || '') && !/^(no|private)$/.test(t.motor_vehicle || '') && t.tourism === 'camp_site';
      const free = t.fee === 'no' && drive;
      if (free) facts.unshift('Free camping');
      return { id: 'osm' + el.type + el.id, kind: 'osm', lat, lng, free, name: t.name || (t.backcountry === 'yes' ? 'Backcountry campsite' : 'Unnamed campsite'), sub: t.operator || (t.tourism === 'caravan_site' ? 'RV park' : 'Campsite'),
        html: `<h4>${esc(t.name || 'Campsite')}</h4>${facts.map(f => `<p${f === 'Free camping' ? ' class="free"' : ''}>${esc(f)}</p>`).join('')}`
          + (web && /^https?:\/\//.test(web) ? `<div class="links"><a href="${esc(web)}" target="_blank" rel="noopener">Website</a></div>` : '')
          + dirLinks(lat.toFixed(5), lng.toFixed(5)) };
    }).filter(Boolean);
  }

  const enabled = () => ({ fsc: $('l-fsc').checked, fsd: $('l-fsd').checked, blm: $('l-blm').checked, osm: $('l-osm').checked });
  const freeOnly = () => $('l-free').checked;
  const passes = r => !freeOnly() || r.free;
  const addTo = (k, ms) => { if (ms.length) (groups[k].addLayers ? groups[k].addLayers(ms) : ms.forEach(mk => groups[k].addLayer(mk))); };
  function addResults(list) {
    const fresh = { fsc: [], fsd: [], blm: [], osm: [] };
    for (const r of list) { if (found.has(r.id)) continue; r.m = dot(r.kind, r.lat, r.lng, r.html); found.set(r.id, r); if (passes(r)) fresh[r.kind].push(r.m); }
    for (const k in fresh) addTo(k, fresh[k]);
  }
  function rebuildGroups() {
    for (const k in groups) { groups[k].clearLayers(); addTo(k, [...found.values()].filter(r => r.kind === k && passes(r)).map(r => r.m)); }
  }
  let listed = [];
  function renderList() {
    const on = enabled(), b = map.getBounds(), c = map.getCenter();
    listed = [...found.values()].filter(r => on[r.kind] && passes(r) && b.contains([r.lat, r.lng])).map(r => ({ r, d: c.distanceTo([r.lat, r.lng]) / 1609.34 })).sort((x, y) => x.d - y.d);
    $('camp-list').innerHTML = listed.slice(0, 150).map(({ r, d }, i) => `<li><button type="button" data-i="${i}"><i class="dot" style="background:${COL[r.kind]}"></i><b>${esc(r.name)}</b><em>${d.toFixed(1)} mi</em><span>${r.free ? '<strong class=\"freetag\">Free</strong> ' : ''}${esc(LBL[r.kind])}${r.sub ? ' · ' + esc(r.sub) : ''}</span></button></li>`).join('');
    return listed.length;
  }
  $('camp-list').onclick = e => {
    const btn = e.target.closest('button'); if (!btn) return;
    const { r } = listed[+btn.dataset.i];
    const g = groups[r.kind];
    if (g.zoomToShowLayer) g.zoomToShowLayer(r.m, () => r.m.openPopup()); else { map.setView([r.lat, r.lng], Math.max(map.getZoom(), 13)); r.m.openPopup(); }
  };
  function showKinds() { const on = enabled(); for (const k in groups) (campOn && on[k]) ? groups[k].addTo(map) : map.removeLayer(groups[k]); }

  const state = { fs: '', blm: '', osm: '' };
  function msg() {
    const n = renderList();
    $('camp-msg').textContent = `${n} ${freeOnly() ? 'free ' : ''}place${n === 1 ? '' : 's'} in view${n > 150 ? ' (list shows the nearest 150)' : ''}. Forest Service: ${state.fs} BLM: ${state.blm} OpenStreetMap: ${state.osm}`;
  }
  let blmArea = null;
  let busy = 0;
  async function searchCamps(force) {
    const b = map.getBounds(), padded = b.pad(0.25);
    const across = b.getNorthWest().distanceTo(b.getSouthEast()) / 1609.34;
    const jobs = [];
    if (force || !fsArea || !fsArea.contains(b)) {
      state.fs = 'loading…';
      jobs.push(fetchUSFS(padded).then(list => { addResults(list); fsArea = padded; state.fs = 'loaded.'; }).catch(err => { state.fs = 'couldn’t load (' + err.message + ').'; }).finally(msg));
    }
    if (force || !blmArea || !blmArea.contains(b)) {
      state.blm = 'loading…';
      jobs.push(fetchBLM(padded).then(list => { addResults(list); blmArea = padded; state.blm = 'loaded.'; }).catch(err => { state.blm = 'couldn’t load (' + err.message + ').'; }).finally(msg));
    }
    const fo = freeOnly();
    if (fo && across <= OSM_FREE_MAX_MILES && across > OSM_MAX_MILES) {
      if (force || !osmFreeArea || !osmFreeArea.contains(b)) {
        state.osm = 'loading free sites…';
        jobs.push(fetchOSM(padded, true).then(list => { addResults(list); osmFreeArea = padded; state.osm = 'free sites loaded.'; }).catch(err => { state.osm = 'couldn’t load (' + err.message + ').'; }).finally(msg));
      }
    }
    else if (across > (fo ? OSM_FREE_MAX_MILES : OSM_MAX_MILES)) state.osm = `zoom in under about ${fo ? 600 : 150} miles across to load.`;
    else if (force || !osmArea || !osmArea.contains(b)) {
      state.osm = 'loading…';
      jobs.push(fetchOSM(padded).then(list => { addResults(list); osmArea = padded; state.osm = 'loaded.'; }).catch(err => { state.osm = 'couldn’t load (' + err.message + ').'; }).finally(msg));
    }
    msg();
    if (!jobs.length) return;
    busy++; $('camp-go').disabled = true;
    await Promise.allSettled(jobs);
    if (--busy === 0) $('camp-go').disabled = false;
  }
  let autoT;
  map.on('moveend', () => { if (!campOn || !$('tab-map').classList.contains('active')) return; clearTimeout(autoT); autoT = setTimeout(() => searchCamps(false), 600); });

  $('camp-go').addEventListener('click', () => searchCamps(true));
  ['l-fsc', 'l-fsd', 'l-blm', 'l-osm'].forEach(id => $(id).addEventListener('change', () => { showKinds(); msg(); }));
  $('l-free').addEventListener('change', e => {
    store.set('tm-free', e.target.checked);
    $('free-note').hidden = !e.target.checked;
    if (e.target.checked) { $('l-land').checked = true; ['l-fsc', 'l-fsd', 'l-blm', 'l-osm'].forEach(id => { $(id).checked = true; }); showKinds(); }
    applyLand();
    if (e.target.checked && campOn) searchCamps(false);
    rebuildGroups(); msg();
  });
  $('l-free').checked = !!store.get('tm-free', false); $('free-note').hidden = !$('l-free').checked;
  $('l-land').addEventListener('change', applyLand);
  $('l-op').addEventListener('input', e => setLandOpacity(e.target.value / 100));

  // ---------- camping panel toggle ----------
  let campOn = false;
  function setCamp(onFlag) {
    campOn = onFlag;
    if (onFlag) window.TM_places?.close();
    document.body.classList.toggle('camp-mode', onFlag);
    $('camp-toggle').setAttribute('aria-pressed', String(onFlag));
    applyLand();
    if (onFlag && $('tab-map').classList.contains('active')) searchCamps(false);
    showKinds();
    store.set('tm-camp', onFlag);
  }
  window.TM_setCamp = setCamp;
  $('camp-toggle').addEventListener('click', () => setCamp(true));
  $('camp-close').addEventListener('click', () => setCamp(false));

  // ---------- views: Offroad mode | Map ----------
  function show(tab) {
    document.querySelectorAll('.tabs button').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('tab-guide').classList.toggle('active', tab === 'offroad');
    $('tab-map').classList.toggle('active', tab === 'map');
    $('tab-rec').classList.toggle('active', tab === 'rec');
    $('tab-db').classList.toggle('active', tab === 'db');
    window.TM_recTab?.(tab === 'rec');
    window.TM_dbTab?.(tab === 'db');
    if (tab === 'map') clipPins();
    document.body.classList.toggle('camp-mode', tab === 'map' && campOn);
    if (tab === 'map') setTimeout(() => { map.invalidateSize(); if (campOn) searchCamps(false); }, 0);
    if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
    status('');
  }
  setCamp(store.get('tm-camp', false));
  document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.tab); });
  const fromHash = () => ({ map: 'map', rec: 'rec', db: 'db' })[location.hash.slice(1)] || 'offroad';

  // ---------- trip clips on the map ----------
  const clipLayer = L.layerGroup().addTo(map);
  async function clipPins() {
    if (!window.TM_clipList) return;
    let list = []; try { list = await window.TM_clipList(); } catch (e) {}
    clipLayer.clearLayers();
    for (const c of list) if (c.track && c.track.length > 1) L.polyline(c.track.map(p => [p[0], p[1]]), { color: '#e8650f', weight: 4, opacity: .9 }).bindPopup(`<h4>${esc(c.title)}</h4><p>Route recorded with this clip</p>`).addTo(clipLayer);
    for (const c of list) if (c.lat != null) L.circleMarker([c.lat, c.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#e8650f', fillOpacity: 1 })
      .bindPopup(`<h4>${esc(c.title)}</h4><p>Trip Recorder clip</p><div class="links"><a href="#rec">Open Trip Recorder</a></div>`).addTo(clipLayer);
  }
  window.TM_showOnMap = (lat, lng, title) => {
    show('map');
    setTimeout(() => { map.setView([lat, lng], 15); L.popup().setLatLng([lat, lng]).setContent(`<h4>${esc(title)}</h4><p>Clip recorded here</p>`).openOn(map); }, 50);
  };
  window.addEventListener('hashchange', () => show(fromHash()));
  show(fromHash());
})();
