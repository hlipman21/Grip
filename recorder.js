// Trip Recorder: record trail clips with the device camera and keep them in this app (IndexedDB).
(function () {
  const $ = id => document.getElementById(id);
  const esc = x => String(x ?? '').replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
  const toast = t => { const el = $('r-toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2600); };

  // ---------- storage (IndexedDB: clip details + video data kept separately) ----------
  const DB = new Promise((res, rej) => {
    let r; try { r = indexedDB.open('trailmode', 1); } catch (e) { rej(e); return; }
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('clips', { keyPath: 'id' }); d.createObjectStore('blobs'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  DB.catch(() => { $('r-store').textContent = 'This browser won’t let the app save videos here. Use Download after each clip.'; });
  function op(store, mode, fn) {
    return DB.then(d => new Promise((res, rej) => {
      const t = d.transaction(store, mode), q = fn(t.objectStore(store));
      t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    }));
  }
  const allClips = () => op('clips', 'readonly', s => s.getAll()).then(a => (a || []).sort((x, y) => y.created - x.created));
  const getBlob = id => op('blobs', 'readonly', s => s.get(id));
  async function saveClip(meta, blob) { await op('blobs', 'readwrite', s => s.put(blob, meta.id)); await op('clips', 'readwrite', s => s.put(meta)); }
  const updateClip = meta => op('clips', 'readwrite', s => s.put(meta));
  async function deleteClip(id) { await op('blobs', 'readwrite', s => s.delete(id)); await op('clips', 'readwrite', s => s.delete(id)); }

  async function storageInfo() {
    try {
      if (navigator.storage?.persist) await navigator.storage.persist();
      const e = await navigator.storage.estimate();
      const gb = n => (n / 1e9).toFixed(n > 1e10 ? 0 : 1) + ' GB', mb = n => n > 1e9 ? gb(n) : Math.round(n / 1e6) + ' MB';
      $('r-store').textContent = `Using ${mb(e.usage || 0)} of about ${gb(e.quota || 0)} available to the app on this device.`;
      $('r-meter').style.width = Math.min(100, (e.usage / e.quota) * 100 || 0) + '%';
    } catch (err) { /* estimate not supported */ }
  }

  // ---------- helpers ----------
  const fmtDur = s => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const fmtSize = b => b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB';
  const fmtDate = t => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  const extFor = type => /mp4/.test(type) ? 'mp4' : /quicktime/.test(type) ? 'mov' : 'webm';
  const fileName = c => (c.title || 'clip').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') + '.' + extFor(c.type);
  const pickType = () => ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';

  function thumbOf(blob) {
    return new Promise(res => {
      const v = document.createElement('video'), url = URL.createObjectURL(blob);
      let done = false;
      const finish = d => { if (done) return; done = true; URL.revokeObjectURL(url); res(d); };
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      v.onloadeddata = () => { try { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); } catch (e) { finish(null); } };
      v.onseeked = () => {
        try { const cv = document.createElement('canvas'); cv.width = 320; cv.height = Math.round(320 * (v.videoHeight || 180) / (v.videoWidth || 320)); cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height); finish(cv.toDataURL('image/jpeg', 0.7)); }
        catch (e) { finish(null); }
      };
      v.onerror = () => finish(null);
      setTimeout(() => finish(null), 6000);
    });
  }
  function hereNow() {
    return new Promise(res => {
      if (!navigator.geolocation) return res(null);
      navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
    });
  }

  // ---------- camera ----------
  let stream = null, facing = 'environment', recorder = null, chunks = [], startedAt = 0, timer = null, wake = null, startPos = null;
  const view = $('r-view'), cv = $('r-canvas'), cx = cv.getContext('2d');
  function setUI() {
    const live = !!stream, rec = !!recorder;
    $('r-idle').hidden = live; $('r-hud').hidden = !live; $('r-ctl').hidden = !live;
    $('r-rec').classList.toggle('on', rec);
    $('r-rec').setAttribute('aria-label', rec ? 'Stop recording' : 'Start recording');
    $('r-flip').disabled = rec; $('r-off').disabled = rec;
    $('tab-rec').classList.toggle('recording', rec);
  }

  // ---------- live map overlay, drawn into the video itself ----------
  const MAPS = {
    sat: { label: 'Satellite', url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}` },
    street: { label: 'Street', url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}` },
    off: { label: 'Off' }
  };
  let mapMode = 'sat';
  try { mapMode = JSON.parse(localStorage.getItem('tm-overlay') || '"sat"'); } catch (e) {}
  if (!MAPS[mapMode]) mapMode = 'sat';
  const mapBtn = () => { $('r-map').textContent = 'Map: ' + MAPS[mapMode].label; $('r-map').setAttribute('aria-pressed', String(mapMode !== 'off')); };
  $('r-map').addEventListener('click', () => {
    mapMode = { sat: 'street', street: 'off', off: 'sat' }[mapMode];
    try { localStorage.setItem('tm-overlay', JSON.stringify(mapMode)); } catch (e) {}
    mapBtn();
  let spdOn = true;
  try { spdOn = JSON.parse(localStorage.getItem('tm-speedo') ?? 'true'); } catch (e) {}
  const spdBtn = () => { $('r-spd').textContent = 'Speed: ' + (spdOn ? 'On' : 'Off'); $('r-spd').setAttribute('aria-pressed', String(spdOn)); };
  $('r-spd').addEventListener('click', () => { spdOn = !spdOn; try { localStorage.setItem('tm-speedo', JSON.stringify(spdOn)); } catch (e) {} spdBtn(); });
  spdBtn();
  });
  mapBtn();
  let spdOn = true;
  try { spdOn = JSON.parse(localStorage.getItem('tm-speedo') ?? 'true'); } catch (e) {}
  const spdBtn = () => { $('r-spd').textContent = 'Speed: ' + (spdOn ? 'On' : 'Off'); $('r-spd').setAttribute('aria-pressed', String(spdOn)); };
  $('r-spd').addEventListener('click', () => { spdOn = !spdOn; try { localStorage.setItem('tm-speedo', JSON.stringify(spdOn)); } catch (e) {} spdBtn(); });
  spdBtn();

  const tiles = new Map();
  function tile(z, x, y) {
    const n = 2 ** z; if (y < 0 || y >= n) return null; x = ((x % n) + n) % n;
    const k = mapMode + '/' + z + '/' + x + '/' + y;
    let t = tiles.get(k);
    if (!t) {
      t = new Image(); t.crossOrigin = 'anonymous'; // needed so the map can be recorded
      t.onload = () => { t.ok = true; };
      t.src = MAPS[mapMode].url(z, x, y);
      tiles.set(k, t);
      if (tiles.size > 300) tiles.delete(tiles.keys().next().value);
    }
    return t.ok ? t : null;
  }
  const proj = (lat, lng, z) => { const s = 256 * 2 ** z, si = Math.sin(lat * Math.PI / 180); return [(lng + 180) / 360 * s, (0.5 - Math.log((1 + si) / (1 - si)) / (4 * Math.PI)) * s]; };
  const toRad = d => d * Math.PI / 180;
  const metersBetween = (a, b) => { const R = 6371000, dl = toRad(b.lat - a.lat), dn = toRad(b.lng - a.lng), x = Math.sin(dl / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const bearing = (a, b) => { const y = Math.sin(toRad(b.lng - a.lng)) * Math.cos(toRad(b.lat)), x = Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) - Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lng - a.lng)); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };

  // GPS: each new fix is eased in over the time until the next one, so the dot glides instead of jumping
  let watchId = null, fixA = null, fixB = null, fixT = 0, fixDur = 1000, lastFixAt = 0, prevFix = null, prevFixAt = 0;
  let speed = 0, heading = null, shownHeading = null, accuracy = null, track = [], gpsNote = 'Finding GPS…';
  function livePos(now) {
    if (!fixB) return null; if (!fixA) return fixB;
    const t = Math.min(1, (now - fixT) / fixDur), e = t * (2 - t);
    return { lat: fixA.lat + (fixB.lat - fixA.lat) * e, lng: fixA.lng + (fixB.lng - fixA.lng) * e };
  }
  function onFix(p) {
    const c = p.coords, now = performance.now(), here = { lat: c.latitude, lng: c.longitude };
    fixA = livePos(now) || here; fixB = here; fixT = now;
    fixDur = lastFixAt ? Math.min(2000, Math.max(300, now - lastFixAt)) : 600; lastFixAt = now;
    const moved = prevFix ? metersBetween(prevFix, here) : 0;
    if (c.speed != null && c.speed >= 0 && !isNaN(c.speed)) speed = c.speed * 2.23694;
    else if (prevFix && now > prevFixAt) speed = moved / ((now - prevFixAt) / 1000) * 2.23694;
    if (c.heading != null && !isNaN(c.heading) && speed > 2) heading = c.heading;
    else if (prevFix && moved > 4) heading = bearing(prevFix, here);
    if (!prevFix || moved > 2) { prevFix = here; prevFixAt = now; }
    accuracy = c.accuracy;
    gpsNote = 'GPS ±' + Math.round(accuracy) + ' m';
    if (recorder) {
      if (!startPos) startPos = here;
      track.push([+c.latitude.toFixed(6), +c.longitude.toFixed(6), Math.round((Date.now() - startedAt) / 1000)]);
    }
    $('r-gps').textContent = gpsNote;
  }
  function startGPS() {
    if (!navigator.geolocation || watchId != null) return;
    watchId = navigator.geolocation.watchPosition(onFix, err => { gpsNote = err.code === 1 ? 'Location not allowed' : 'No GPS signal'; $('r-gps').textContent = gpsNote; }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }
  function stopGPS() { if (watchId != null) navigator.geolocation.clearWatch(watchId); watchId = null; }

  function rrect(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
  function drawMap(W, H, now) {
    const base = Math.min(W, H), S = Math.round(base * 0.38), m = Math.round(base * 0.035), x0 = W - S - m, y0 = m, rad = S * 0.07;
    const pos = livePos(now);
    cx.save(); cx.shadowColor = 'rgba(0,0,0,.5)'; cx.shadowBlur = S * 0.06; rrect(x0, y0, S, S, rad); cx.fillStyle = '#2a241e'; cx.fill(); cx.restore();
    cx.save(); rrect(x0, y0, S, S, rad); cx.clip();
    if (pos) {
      const z = speed > 50 ? 14 : speed > 25 ? 15 : speed > 8 ? 16 : 17;
      const [px, py] = proj(pos.lat, pos.lng, z), left = px - S / 2, top = py - S / 2;
      for (let tx = Math.floor(left / 256); tx <= Math.floor((left + S) / 256); tx++)
        for (let ty = Math.floor(top / 256); ty <= Math.floor((top + S) / 256); ty++) {
          const t = tile(z, tx, ty);
          if (t) cx.drawImage(t, x0 + tx * 256 - left, y0 + ty * 256 - top, 256, 256);
        }
      // trail since recording started
      if (recorder && track.length) {
        cx.beginPath();
        track.forEach((p, i) => { const [qx, qy] = proj(p[0], p[1], z); const X = x0 + qx - left, Y = y0 + qy - top; i ? cx.lineTo(X, Y) : cx.moveTo(X, Y); });
        cx.lineTo(x0 + S / 2, y0 + S / 2);
        cx.lineJoin = cx.lineCap = 'round';
        cx.strokeStyle = '#fff'; cx.lineWidth = S * 0.035; cx.stroke();
        cx.strokeStyle = '#e8650f'; cx.lineWidth = S * 0.02; cx.stroke();
      }
      // you-are-here marker: pulsing halo, direction cone, blue dot
      const mx = x0 + S / 2, my = y0 + S / 2, R = S * 0.04, ph = (now % 1800) / 1800;
      if (accuracy && accuracy < 200) {
        const mpp = 156543.03 * Math.cos(toRad(pos.lat)) / 2 ** z, ar = Math.min(S / 2, accuracy / mpp);
        if (ar > R * 1.5) { cx.beginPath(); cx.arc(mx, my, ar, 0, 7); cx.fillStyle = 'rgba(26,115,232,.13)'; cx.fill(); }
      }
      cx.beginPath(); cx.arc(mx, my, R * (1.3 + 2.2 * ph), 0, 7); cx.fillStyle = `rgba(26,115,232,${0.45 * (1 - ph)})`; cx.fill();
      if (shownHeading != null) {
        cx.save(); cx.translate(mx, my); cx.rotate(toRad(shownHeading));
        const g = cx.createRadialGradient(0, 0, R, 0, 0, R * 4.5); g.addColorStop(0, 'rgba(26,115,232,.7)'); g.addColorStop(1, 'rgba(26,115,232,0)');
        cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, R * 4.5, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); cx.closePath(); cx.fillStyle = g; cx.fill();
        cx.restore();
      }
      cx.beginPath(); cx.arc(mx, my, R * 1.35, 0, 7); cx.fillStyle = '#fff'; cx.fill();
      cx.beginPath(); cx.arc(mx, my, R, 0, 7); cx.fillStyle = '#1a73e8'; cx.fill();
      // north marker and credit
      const fs = Math.max(10, Math.round(S * 0.055));
      cx.font = `700 ${fs}px Barlow, system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillStyle = 'rgba(0,0,0,.55)'; cx.beginPath(); cx.arc(x0 + fs * 1.3, y0 + fs * 1.3, fs * 0.9, 0, 7); cx.fill();
      cx.fillStyle = '#fff'; cx.fillText('N', x0 + fs * 1.3, y0 + fs * 1.35);
      cx.font = `500 ${Math.max(8, Math.round(S * 0.032))}px Barlow, system-ui, sans-serif`; cx.textAlign = 'right'; cx.textBaseline = 'bottom';
      cx.fillStyle = 'rgba(255,255,255,.85)'; cx.fillText('© Esri', x0 + S - S * 0.03, y0 + S - S * 0.02);
    } else {
      cx.fillStyle = '#efe6d8'; cx.font = `600 ${Math.round(S * 0.07)}px Barlow, system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(gpsNote, x0 + S / 2, y0 + S / 2);
    }
    cx.restore();
    rrect(x0, y0, S, S, rad); cx.strokeStyle = 'rgba(255,255,255,.95)'; cx.lineWidth = Math.max(2, S * 0.012); cx.stroke();

    // info strip under the map: speed, time, coordinates
    const fs1 = Math.round(S * 0.1), fs2 = Math.round(S * 0.05), sh = fs1 + fs2 * 1.6 + S * 0.06, sy = y0 + S + m * 0.35;
    cx.fillStyle = 'rgba(0,0,0,.55)'; rrect(x0, sy, S, sh, rad * 0.7); cx.fill();
    cx.fillStyle = '#fff'; cx.textBaseline = 'top'; cx.textAlign = 'left';
    cx.font = `700 ${Math.round(fs1 * 0.75)}px Barlow, system-ui, sans-serif`;
    cx.fillText(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }), x0 + S * 0.05, sy + S * 0.04);
    cx.textAlign = 'left'; cx.font = `500 ${fs2}px Barlow, system-ui, sans-serif`; cx.fillStyle = 'rgba(255,255,255,.85)';
    cx.fillText(pos ? `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : gpsNote, x0 + S * 0.05, sy + S * 0.03 + fs1 * 1.1);
  }

  // speedometer, bottom-left: big MPH number inside a 0-80 mph dial
  let shownSpeed = 0;
  function drawSpeed(W, H) {
    const base = Math.min(W, H), S = Math.round(base * 0.3), m = Math.round(base * 0.035), x0 = m, y0 = H - S - m;
    const ccx = x0 + S / 2, ccy = y0 + S * 0.54, R = S * 0.36, a0 = Math.PI * 0.75, sweep = Math.PI * 1.5, max = 80;
    cx.save();
    cx.fillStyle = 'rgba(0,0,0,.5)'; rrect(x0, y0, S, S, S * 0.08); cx.fill();
    cx.lineCap = 'round';
    cx.beginPath(); cx.arc(ccx, ccy, R, a0, a0 + sweep); cx.strokeStyle = 'rgba(255,255,255,.22)'; cx.lineWidth = S * 0.055; cx.stroke();
    const f = fixB ? Math.min(1, shownSpeed / max) : 0;
    if (f > 0.002) { cx.beginPath(); cx.arc(ccx, ccy, R, a0, a0 + sweep * f); cx.strokeStyle = '#e8650f'; cx.stroke(); }
    cx.lineWidth = Math.max(1, S * 0.008); cx.strokeStyle = 'rgba(255,255,255,.75)';
    cx.fillStyle = 'rgba(255,255,255,.8)'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.font = `600 ${Math.max(9, Math.round(S * 0.055))}px Barlow, system-ui, sans-serif`;
    for (let v = 0; v <= max; v += 10) {
      const a = a0 + sweep * v / max, c = Math.cos(a), s = Math.sin(a), r1 = R - S * 0.06, r2 = R - S * (v % 20 ? 0.085 : 0.11);
      cx.beginPath(); cx.moveTo(ccx + c * r1, ccy + s * r1); cx.lineTo(ccx + c * r2, ccy + s * r2); cx.stroke();
      if (v === 0 || v === max) cx.fillText(String(v), ccx + c * R, ccy + s * R + S * 0.09);
    }
    cx.fillStyle = '#fff'; cx.font = `700 ${Math.round(S * 0.3)}px "Barlow Condensed", Barlow, system-ui, sans-serif`;
    cx.fillText(fixB ? String(Math.round(shownSpeed)) : '--', ccx, ccy + S * 0.02);
    cx.font = `600 ${Math.round(S * 0.075)}px Barlow, system-ui, sans-serif`; cx.fillStyle = 'rgba(255,255,255,.85)';
    cx.fillText('MPH', ccx, y0 + S * 0.88);
    cx.restore();
  }

  let raf = null;
  function frame() {
    raf = requestAnimationFrame(frame);
    const vw = view.videoWidth, vh = view.videoHeight;
    if (!stream || !vw) return;
    const k = Math.min(1, 1920 / Math.max(vw, vh)), W = Math.round(vw * k), H = Math.round(vh * k);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    if (heading != null) shownHeading = shownHeading == null ? heading : (shownHeading + (((heading - shownHeading + 540) % 360) - 180) * 0.12 + 360) % 360;
    cx.drawImage(view, 0, 0, W, H);
    shownSpeed += (speed - shownSpeed) * 0.12;
    if (mapMode !== 'off') drawMap(W, H, performance.now());
    if (spdOn) drawSpeed(W, H);
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) { toast('Live camera isn’t available here. Use your camera app instead.'); return; }
    stopCamera();
    const video = { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } };
    try { stream = await navigator.mediaDevices.getUserMedia({ video, audio: true }); }
    catch (e) {
      try { stream = await navigator.mediaDevices.getUserMedia({ video, audio: false }); toast('Recording without sound (microphone not allowed).'); }
      catch (e2) { stream = null; toast(location.protocol === 'http:' && location.hostname !== 'localhost' ? 'The camera needs a secure (https) page. Use your camera app instead.' : 'Camera not available: ' + (e2.message || e2.name)); setUI(); return; }
    }
    view.srcObject = stream; view.muted = true; view.play().catch(() => {});
    startGPS(); $('r-gps').textContent = gpsNote;
    if (!raf) frame();
    setUI();
  }
  function stopCamera() {
    if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; view.srcObject = null;
    stopGPS(); if (raf) cancelAnimationFrame(raf); raf = null; cx.clearRect(0, 0, cv.width, cv.height);
    setUI();
  }

  // record the composited canvas (camera + map) with the camera's sound
  function recordStream() {
    if (!cv.captureStream) return stream;
    try { const s = cv.captureStream(30); stream.getAudioTracks().forEach(t => s.addTrack(t)); return s; }
    catch (e) { return stream; }
  }
  async function startRec() {
    if (!stream || !window.MediaRecorder) { toast('Recording isn’t supported in this browser. Use your camera app instead.'); return; }
    const type = pickType(), src = recordStream();
    if (src === stream && mapMode !== 'off') toast('This browser can’t record the map overlay; recording plain video.');
    try { recorder = new MediaRecorder(src, type ? { mimeType: type, videoBitsPerSecond: 6e6 } : undefined); }
    catch (e) { recorder = new MediaRecorder(src); }
    chunks = []; track = []; startPos = fixB ? { ...fixB } : null; startedAt = Date.now();
    if (fixB) track.push([+fixB.lat.toFixed(6), +fixB.lng.toFixed(6), 0]);
    recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = finishRec;
    recorder.start(1000);
    $('r-time').textContent = '0:00';
    timer = setInterval(() => { $('r-time').textContent = fmtDur((Date.now() - startedAt) / 1000); }, 500);
    try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { wake = null; }
    setUI();
  }
  function stopRec() { if (recorder && recorder.state !== 'inactive') recorder.stop(); }
  async function finishRec() {
    clearInterval(timer);
    const type = (recorder.mimeType || pickType() || 'video/webm').split(';')[0];
    const duration = (Date.now() - startedAt) / 1000;
    recorder = null; setUI();
    try { wake?.release(); } catch (e) {} wake = null;
    const blob = new Blob(chunks, { type }); chunks = [];
    if (!blob.size) { toast('Nothing was recorded.'); return; }
    const kept = track.length > 4000 ? track.filter((_, i) => i % Math.ceil(track.length / 4000) === 0) : track.slice();
    await store(blob, { duration, created: startedAt, pos: startPos, track: kept });
  }

  async function store(blob, { duration, created, pos, title, track: trk }) {
    const id = created.toString(36) + Math.random().toString(36).slice(2, 6);
    const meta = { id, created, title: title || 'Trail clip · ' + fmtDate(created), note: '', duration, size: blob.size, type: blob.type || 'video/webm', thumb: await thumbOf(blob), lat: pos?.lat ?? null, lng: pos?.lng ?? null, track: trk && trk.length > 1 ? trk : null };
    try { await saveClip(meta, blob); toast('Clip saved'); }
    catch (e) {
      toast('Couldn’t save in the app (storage full?). Downloading it instead.');
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName(meta); a.click();
    }
    renderList(); storageInfo();
  }

  // files from the phone's camera app or imports
  async function takeFiles(files) {
    for (const f of files) {
      if (!/^video\//.test(f.type) && !/\.(mp4|mov|webm|m4v)$/i.test(f.name)) continue;
      const dur = await new Promise(res => { const v = document.createElement('video'), u = URL.createObjectURL(f); v.preload = 'metadata'; v.onloadedmetadata = () => { res(isFinite(v.duration) ? v.duration : 0); URL.revokeObjectURL(u); }; v.onerror = () => res(0); v.src = u; });
      const pos = await hereNow();
      await store(f, { duration: dur, created: f.lastModified || Date.now(), pos, title: f.name.replace(/\.[^.]+$/, '') });
    }
  }

  $('r-start').addEventListener('click', startCamera);
  $('r-off').addEventListener('click', stopCamera);
  $('r-flip').addEventListener('click', () => { facing = facing === 'environment' ? 'user' : 'environment'; startCamera(); });
  $('r-rec').addEventListener('click', () => recorder ? stopRec() : startRec());
  $('r-file').addEventListener('change', e => { takeFiles([...e.target.files]); e.target.value = ''; });
  $('r-import').addEventListener('change', e => { takeFiles([...e.target.files]); e.target.value = ''; });

  // ---------- saved clips ----------
  async function renderList() {
    let list = [];
    try { list = await allClips(); } catch (e) {}
    $('r-count').textContent = list.length ? `${list.length} clip${list.length === 1 ? '' : 's'}` : '';
    $('r-list').innerHTML = list.length ? list.map(c => `<button type="button" class="clip" data-id="${esc(c.id)}">
        <span class="th">${c.thumb ? `<img alt="" src="${esc(c.thumb)}">` : ''}<em>${fmtDur(c.duration)}</em></span>
        <b>${esc(c.title)}</b><span>${fmtDate(c.created)} · ${fmtSize(c.size)}${c.lat != null ? ' · GPS' : ''}</span></button>`).join('')
      : '<p class="mute empty">No clips yet. Turn on the camera and press the red button, or import a video.</p>';
  }
  $('r-list').addEventListener('click', e => { const b = e.target.closest('.clip'); if (b) openClip(b.dataset.id); });

  let cur = null, curUrl = null;
  async function openClip(id) {
    const list = await allClips(); cur = list.find(c => c.id === id); if (!cur) return;
    const blob = await getBlob(id);
    if (curUrl) URL.revokeObjectURL(curUrl);
    curUrl = URL.createObjectURL(blob); cur._blob = blob;
    $('p-video').src = curUrl; $('p-title').value = cur.title; $('p-note').value = cur.note || '';
    $('p-meta').textContent = `${fmtDate(cur.created)} · ${fmtDur(cur.duration)} · ${fmtSize(cur.size)}` + (cur.lat != null ? ` · ${cur.lat.toFixed(5)}, ${cur.lng.toFixed(5)}` : ' · no location');
    $('p-map').hidden = cur.lat == null;
    $('p-share').hidden = !(navigator.canShare && navigator.canShare({ files: [new File([blob], fileName(cur), { type: cur.type })] }));
    $('p-del').textContent = 'Delete'; $('p-del').classList.remove('armed');
    $('r-player').hidden = false; $('p-close').focus();
  }
  function closeClip() { $('p-video').pause(); $('r-player').hidden = true; if (curUrl) URL.revokeObjectURL(curUrl); curUrl = null; cur = null; }
  $('p-close').addEventListener('click', closeClip);
  $('r-player').addEventListener('keydown', e => { if (e.key === 'Escape') closeClip(); });
  const saveText = async () => { if (!cur) return; cur.title = $('p-title').value.trim() || cur.title; cur.note = $('p-note').value; const { _blob, ...m } = cur; await updateClip(m); renderList(); };
  $('p-title').addEventListener('change', saveText); $('p-note').addEventListener('change', saveText);
  $('p-dl').addEventListener('click', () => { if (!cur) return; const a = document.createElement('a'); a.href = curUrl; a.download = fileName(cur); document.body.appendChild(a); a.click(); a.remove(); });
  $('p-share').addEventListener('click', async () => { if (!cur) return; try { await navigator.share({ files: [new File([cur._blob], fileName(cur), { type: cur.type })], title: cur.title }); } catch (e) {} });
  $('p-map').addEventListener('click', () => { if (!cur || cur.lat == null) return; const c = cur; closeClip(); window.TM_showOnMap?.(c.lat, c.lng, c.title); });
  $('p-del').addEventListener('click', async () => {
    const b = $('p-del');
    if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tap again to delete'; return; }
    await deleteClip(cur.id); closeClip(); renderList(); storageInfo(); toast('Clip deleted');
  });

  // called by the tab switcher in map.js
  window.TM_recTab = active => { if (!active && stream && !recorder) stopCamera(); if (active) { renderList(); storageInfo(); } };
  window.TM_clipList = allClips;
  renderList();
})();
