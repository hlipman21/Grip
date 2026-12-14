// Offroad mode: vehicle-specific trail mode chart.
// Picks transfer case position, lockers, sway bar, traction/crawl buttons, terrain mode and tire pressure
// from weather, soil, incline, side slope and stuck, using the equipment of the chosen vehicle.
(function () {
  const V = window.TM_VEHICLES;
  const $ = id => document.getElementById(id);
  const esc = x => String(x ?? '').replace(/[&<>"']/g, m => '&#' + m.charCodeAt(0) + ';');
  const cap = x => x[0].toUpperCase() + x.slice(1);
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const Q = [
    { k: 'w', l: 'Weather', o: [['dry', 'Dry'], ['rain', 'Rain'], ['snow', 'Snow']] },
    { k: 's', l: 'Soil', o: [['sand', 'Sand'], ['clay', 'Clay'], ['gravel', 'Gravel']] },
    { k: 'inc', l: 'Incline', o: [[0, 'Flat'], [1, 'Incline']] },
    { k: 'tilt', l: 'Side slope (tilted)', o: [[0, 'Level'], [1, 'Tilted']] },
    { k: 'stuck', l: 'Stuck?', o: [[0, 'Moving'], [1, 'Stuck']] }
  ];
  const st = { w: 'dry', s: 'sand', inc: 0, tilt: 0, stuck: 0 };
  const GENERIC_MODES = { name: 'Terrain mode', def: 'Normal', sand: 'Sand', mud: 'Mud', snow: 'Snow', gravel: 'Normal', crawl: 'Rock' };

  // ---------------- vehicle state ----------------
  const veh = load('tm-vehicle', null) || { make: 'Jeep', model: 'Gladiator', year: 2024, trim: 'Mojave', custom: false, cn: { make: '', model: '', year: '', trim: '' }, eq: null };
  const gensOf = (mk, md) => (V.C[mk] && V.C[mk][md]) || [];
  const yearsOf = (mk, md) => { const ys = new Set(); gensOf(mk, md).forEach(g => { for (let y = g.from; y <= g.to; y++) ys.add(y); }); return [...ys].sort((a, b) => b - a); };
  const trimsOf = (mk, md, y) => { const g = gensOf(mk, md).find(g => y >= g.from && y <= g.to); return g ? g.trims : {}; };
  const catalogEq = () => { const t = trimsOf(veh.make, veh.model, +veh.year)[veh.trim]; return t ? JSON.parse(JSON.stringify(t)) : V.E('parttime'); };
  if (!veh.eq) veh.eq = catalogEq();
  const vName = () => veh.custom ? [veh.cn.year, veh.cn.make, veh.cn.model, veh.cn.trim].filter(Boolean).join(' ') || 'Your vehicle' : `${veh.year} ${veh.make} ${veh.model} ${veh.trim}`;

  function fillSelects() {
    const makes = Object.keys(V.C).sort();
    $('v-make').innerHTML = makes.map(m => `<option${!veh.custom && m === veh.make ? ' selected' : ''}>${esc(m)}</option>`).join('') + `<option value="__other"${veh.custom ? ' selected' : ''}>Other vehicle…</option>`;
    $('v-cat').hidden = veh.custom; $('v-custom').hidden = !veh.custom; $('e-reset').hidden = veh.custom;
    if (veh.custom) { for (const k of ['make', 'model', 'year', 'trim']) $('c-' + k).value = veh.cn[k] || ''; return; }
    const models = Object.keys(V.C[veh.make]);
    if (!models.includes(veh.model)) veh.model = models[0];
    $('v-model').innerHTML = models.map(m => `<option${m === veh.model ? ' selected' : ''}>${esc(m)}</option>`).join('');
    const years = yearsOf(veh.make, veh.model);
    if (!years.includes(+veh.year)) veh.year = years[0];
    $('v-year').innerHTML = years.map(y => `<option${y === +veh.year ? ' selected' : ''}>${y}</option>`).join('');
    const trims = Object.keys(trimsOf(veh.make, veh.model, +veh.year));
    if (!trims.includes(veh.trim)) veh.trim = trims[0];
    $('v-trim').innerHTML = trims.map(t => `<option${t === veh.trim ? ' selected' : ''}>${esc(t)}</option>`).join('');
  }

  function fillEquip() {
    const eq = veh.eq;
    $('e-tc').innerHTML = Object.entries(V.GATES).map(([k, g]) => `<option value="${k}"${k === eq.tc ? ' selected' : ''}>${esc(g.label)}</option>`).join('');
    $('e-rear').checked = !!eq.rear; $('e-front').checked = !!eq.front; $('e-sway').checked = !!eq.sway;
    $('e-orp').checked = !!eq.orp; $('e-crawl').checked = !!eq.crawl; $('e-modes').checked = !!eq.modes; $('e-hdc').checked = !!eq.hdc;
    $('e-orp-l').textContent = eq.orp || 'Off-road traction button (like Off-Road+)';
    $('e-crawl-l').textContent = eq.crawl || 'Crawl or trail control';
    $('e-modes-l').textContent = eq.modes ? `${eq.modes.name} (${['sand', 'mud', 'snow', 'crawl', 'fast'].map(k => eq.modes[k]).filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ')})` : 'Terrain or drive mode selector';
  }

  function vehicleChanged(resetEq) {
    if (resetEq) veh.eq = veh.custom ? (veh.eq || V.E('parttime')) : catalogEq();
    fillSelects(); fillEquip(); save('tm-vehicle', veh); render(); buildTable();
  }
  $('v-make').addEventListener('change', e => {
    if (e.target.value === '__other') { veh.custom = true; veh.eq = V.E('parttime'); vehicleChanged(false); $('eq').open = true; return; }
    veh.custom = false; veh.make = e.target.value; veh.model = null; vehicleChanged(true);
  });
  $('v-model').addEventListener('change', e => { veh.model = e.target.value; vehicleChanged(true); });
  $('v-year').addEventListener('change', e => { veh.year = +e.target.value; vehicleChanged(true); });
  $('v-trim').addEventListener('change', e => { veh.trim = e.target.value; vehicleChanged(true); });
  for (const k of ['make', 'model', 'year', 'trim']) $('c-' + k).addEventListener('input', e => { veh.cn[k] = e.target.value; save('tm-vehicle', veh); render(); });
  $('c-back').addEventListener('click', () => { veh.custom = false; vehicleChanged(true); });
  $('e-reset').addEventListener('click', () => { if (!veh.custom) vehicleChanged(true); });
  $('eq').addEventListener('change', e => {
    const eq = veh.eq, t = e.target;
    if (t.id === 'e-tc') eq.tc = t.value;
    if (t.id === 'e-rear') eq.rear = t.checked;
    if (t.id === 'e-front') eq.front = t.checked;
    if (t.id === 'e-sway') eq.sway = t.checked;
    if (t.id === 'e-hdc') eq.hdc = t.checked;
    if (t.id === 'e-orp') eq.orp = t.checked ? (catalogEq().orp || 'Off-road traction button') : null;
    if (t.id === 'e-crawl') eq.crawl = t.checked ? (catalogEq().crawl || 'Crawl control') : null;
    if (t.id === 'e-modes') eq.modes = t.checked ? (catalogEq().modes || GENERIC_MODES) : null;
    fillEquip(); save('tm-vehicle', veh); render(); buildTable();
  });

  // ---------------- recommendation engine ----------------
  function rec(c, eq) {
    const slick = (c.w !== 'dry' && c.s === 'clay') || c.w === 'snow';
    const gate = V.GATES[eq.tc].gate, roles = new Set(gate.map(g => g[1]));
    let want;
    if (c.stuck) want = 'low';
    else if (c.inc && c.s === 'sand') want = 'high';
    else if (c.inc || c.tilt) want = 'low';
    else if (c.s === 'sand') want = 'high';
    else want = 'auto';
    const order = { low: ['low', 'high', 'auto'], high: ['high', 'auto'], auto: ['auto', 'high'] }[want];
    const role = order.find(r => roles.has(r));
    const label = gate.find(g => g[1] === role)[0];
    const noLow = want === 'low' && role !== 'low';
    const low = role === 'low';
    let rnote = '';
    if (noLow) rnote = 'No low range: keep it slow and pick the easiest line';
    else if (want === 'high' && c.s === 'sand' && c.inc) rnote = 'Momentum beats low gearing in sand';
    else if (eq.tc === 'parttime' && role === 'high' && !c.inc && !c.tilt && !c.stuck && c.w === 'dry' && c.s !== 'sand') rnote = '2H is fine on hard-packed, slow roads';
    else if (role === 'auto' && roles.has('high')) rnote = 'Sends power to the front as needed';
    else if ((eq.tc === 'fulltime' || eq.tc === 'hilo') && low) rnote = 'Center differential locks in low';

    const tiles = [];
    if (eq.rear) {
      let v, n;
      if (c.stuck) { v = c.tilt && slick ? 'Briefly' : 'On'; n = c.tilt && slick ? 'Only to get moving, then off; watch for the rear sliding downhill' : 'Both rear wheels pull together so a spinning wheel can’t waste power'; }
      else if (c.tilt && slick) { v = 'Off'; n = 'A locked rear axle is more likely to slide downhill on slick ground'; }
      else if (c.tilt) { v = c.inc ? 'If needed' : 'Off'; n = c.inc ? 'Only if a rear wheel lifts or spins' : 'Not needed when level traction is good'; }
      else if (c.inc && c.s === 'sand') { v = 'Off'; n = 'With momentum in sand, a locker makes steering harder'; }
      else if (c.inc && (slick || c.w !== 'dry')) { v = 'On'; n = 'Low-traction climb: lock before you start, not halfway up'; }
      else if (c.inc) { v = 'If needed'; n = 'Only if a rear wheel lifts or spins on the climb'; }
      else { v = 'Off'; n = 'Leave it off so the vehicle turns freely'; }
      tiles.push({ k: 'rear', label: 'Rear lock', v, n });
    }
    if (eq.front) {
      let v, n;
      if (c.stuck && !(c.tilt && slick)) { v = 'On'; n = 'Add it after the rear locker if you still can’t move; steering gets heavy'; }
      else if (c.inc && !c.tilt && c.s !== 'sand' && low) { v = 'If needed'; n = 'Only for a specific obstacle, then off again'; }
      else { v = 'Off'; n = c.tilt ? 'Keep steering free on a side slope' : 'A locked front axle fights you in turns'; }
      tiles.push({ k: 'front', label: 'Front lock', v, n });
    }
    if (eq.sway) {
      let v, n;
      if (low && !c.tilt && (c.inc || c.stuck) && c.s !== 'sand') { v = 'Disconnect'; n = 'More wheel travel at crawl speed; reconnect before speeding up'; }
      else if (c.tilt) { v = 'Connected'; n = 'Keep it connected for stability on side slopes'; }
      else { v = 'Connected'; n = 'Not needed here'; }
      tiles.push({ k: 'sway', label: 'Sway bar', v, n });
    }
    if (eq.orp) {
      let v, n;
      if (c.tilt && slick && !c.stuck) { v = 'Off'; n = 'Keep full stability help on a slick side slope'; }
      else if (c.stuck) { v = 'On'; n = 'Lets the tires turn instead of traction control cutting power'; }
      else if (c.s === 'sand') { v = 'On'; n = 'Lets the wheels spin a little and holds gears in sand'; }
      else if (c.w === 'snow') { v = 'Off'; n = 'Normal traction control is smoother on snow'; }
      else if (c.s === 'clay' && c.w === 'rain') { v = 'On'; n = 'Mud needs some wheel speed to clear the tread'; }
      else if (low) { v = 'Optional'; n = 'Gives smoother throttle for slow crawling'; }
      else if (c.s === 'gravel' && c.w === 'dry') { v = 'On'; n = 'Suited to faster dirt and gravel'; }
      else { v = 'Off'; n = 'Not needed here'; }
      tiles.push({ k: 'orp', label: eq.orp, v, n });
    }
    if (eq.crawl) {
      let v, n;
      if (low && (c.inc || c.stuck) && c.s !== 'sand' && !c.tilt) { v = 'On'; n = 'Holds a slow, steady crawl speed so you can focus on steering'; }
      else if (low && c.tilt) { v = 'Optional'; n = 'Helps keep speed steady; stay ready to stop'; }
      else { v = 'Off'; n = c.s === 'sand' ? 'Sand needs throttle and momentum, not a crawl' : 'Not needed at normal speeds'; }
      tiles.push({ k: 'crawl', label: eq.crawl, v, n });
    }
    if (eq.modes) {
      const m = eq.modes;
      let key;
      if ((c.inc || c.stuck || c.tilt) && low && (c.s === 'gravel' || (c.s === 'clay' && c.w === 'dry'))) key = m.crawl ? 'crawl' : null;
      if (!key) {
        if (c.s === 'sand') key = 'sand';
        else if (c.s === 'clay' && c.w !== 'dry') key = 'mud';
        else if (c.w === 'snow') key = 'snow';
        else if (c.s === 'gravel' && !c.inc && !c.tilt && !c.stuck) key = m.fast ? 'fast' : 'gravel';
        else if (c.s === 'gravel') key = 'gravel';
        else key = 'def';
      }
      let v = m[key] || m.def, n = { crawl: 'Tuned for slow, technical ground', sand: 'Lets wheels spin more and keeps power on in sand', mud: 'Allows wheel spin to clear mud from the tread', snow: 'Smooths throttle and traction for slippery ground', fast: 'For faster runs on rough dirt and gravel', gravel: 'Good grip control on loose surfaces', def: 'No special mode needed' }[key];
      if (m.lowOnly && !low) { v = m.def; n = `${m.name} works in 4L only`; }
      tiles.push({ k: 'modes', label: m.name, v, n, mode: true });
    }

    let p;
    if (c.s === 'sand') p = c.stuck ? [12, 15] : [15, 18];
    else if (c.w === 'snow' || (c.s === 'clay' && c.w === 'rain')) p = c.stuck ? [16, 20] : [20, 25];
    else p = c.stuck ? [18, 22] : (c.inc || c.tilt ? [22, 26] : [25, 30]);
    let pace;
    if (c.stuck) pace = 'Crawl. Ease out gently, rocking forward and back if needed.';
    else if (low) pace = 'Walking pace (about 2–5 mph). Low range is for slow speeds only.';
    else if (noLow) pace = 'Very slow and steady. Without low range, stop and turn back if it gets too steep.';
    else if (c.s === 'sand') pace = 'Steady momentum, smooth throttle, wide turns.';
    else if (c.w === 'snow') pace = 'Slow and smooth, with long stopping distances.';
    else pace = 'Whatever speed you can stop in. Slow down before washboard and dips.';
    return { label, role, low, noLow, rnote, tiles, p, pace, slick };
  }

  const isOn = t => t.mode ? (t.v !== (veh.eq.modes || {}).def && t.v !== 'Off') : ['On', 'Briefly', 'Disconnect'].includes(t.v);
  const isMaybe = t => ['If needed', 'Optional'].includes(t.v);

  function tips(c, r, eq) {
    const t = {
      'dry sand': 'Keep momentum and turn gently. Sharp steering makes the front tires plow.',
      'rain sand': 'Wet sand packs firmer and grips better. Watch for soft spots near water.',
      'snow sand': 'Frozen sand can be hard on top and soft underneath. Hold a steady speed.',
      'dry clay': 'Dry clay grips well, but old ruts can be sharp-edged. Watch your clearance.',
      'rain clay': 'Wet clay packs tire tread fast. Keep steady wheel speed to clean the tires, and stay out of deep ruts.',
      'snow clay': 'Snow over clay hides slick mud. Go slowly and avoid sudden inputs.',
      'dry gravel': 'Loose gravel adds braking distance. Brake before turns, not in them.',
      'rain gravel': 'Washouts and soft edges are common after rain. Walk water crossings before driving them.',
      'snow gravel': 'Ice can hide under gravel. Leave extra room to stop.'
    };
    const a = [t[c.w + ' ' + c.s]];
    if (r.noLow) a.push('This vehicle has no low range, so it can’t crawl as slowly or brake with the engine as well. On steep or technical ground, pick the gentlest line and turn around if traction runs out.');
    if (c.inc) a.push(c.s === 'sand' ? 'Climb dunes straight on with steady throttle. If you stall, back straight down in reverse. Never turn sideways on the face.' : `Go straight up and down the slope. Going down, let ${r.low ? 'low-range engine braking' : 'a low gear'}${eq.hdc ? ' and Hill Descent Control' : ''} do the work instead of the brakes.`);
    if (c.inc && r.slick) a.push('If you lose momentum on a slick climb, stop and back down carefully rather than spinning the tires.');
    if (c.tilt) a.push('On a side slope, go slowly and steer up the slope if the rear starts to slide. Never turn across a steep slope.');
    if (c.tilt && r.slick && eq.rear) a.push('Leave the lockers off unless you’re stuck. A locked axle slides downhill more easily on slick ground.');
    if (c.tilt && c.inc) a.push('Climbing at an angle is the riskiest combination. If you can, pick a line straight up the slope or level across it.');
    const sw = r.tiles.find(x => x.k === 'sway');
    if (sw && sw.v === 'Disconnect') a.push('Reconnect the sway bar before you drive faster than a crawl or back on the road.');
    const fr = r.tiles.find(x => x.k === 'front');
    if (fr && fr.v !== 'Off') a.push('With the front locker on, steering takes more effort and the truck wants to go straight. Unlock it once you’re past the obstacle.');
    const cr = r.tiles.find(x => x.k === 'crawl');
    if (cr && cr.v === 'On') a.push(`${eq.crawl} handles throttle and brakes at a set crawl speed. Keep your feet off the pedals and just steer.`);
    if (c.stuck) {
      a.push('Stop as soon as the tires stop moving you forward. Spinning digs you deeper.');
      a.push('Straighten the front wheels and clear material from in front of the tires before you try again.');
      if (c.s === 'sand') a.push('Air down further and dig a gentle ramp in front of each tire.');
      if (c.w === 'snow') a.push('Clear snow from under the frame. If the vehicle is resting on it, the tires can’t grip.');
      if (c.tilt) a.push('On a side slope, don’t rock hard. Get a strap or winch pull from the uphill side.');
      a.push('If that doesn’t work, use traction boards or a recovery strap attached to rated recovery points, never the tow ball.');
    }
    a.push('Air back up to street pressure before driving on pavement.');
    return a;
  }

  // ---------------- render ----------------
  const key = c => [c.w, c.s, c.inc, c.tilt, c.stuck].join('|');
  const desc = c => `${cap(c.w)}, ${c.s}, ${c.inc ? 'incline' : 'flat'}, ${c.tilt ? 'tilted' : 'level'}${c.stuck ? ', stuck' : ''}`;

  $('qs').innerHTML = Q.map(q => `<fieldset class="q"><legend>${q.l}</legend><div class="seg" data-k="${q.k}">${q.o.map(([v, l]) => `<button type="button" id="b-${q.k}-${v}" data-v="${v}">${l}</button>`).join('')}</div></fieldset>`).join('');
  $('qs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.parentNode.dataset.k, v = b.dataset.v;
    st[k] = isNaN(v) ? v : +v; render();
  });

  function render() {
    const eq = veh.eq, r = rec(st, eq);
    $('g-veh').textContent = vName();
    for (const q of Q) for (const [v] of q.o) $(`b-${q.k}-${v}`).setAttribute('aria-pressed', String(st[q.k] == v));
    const extras = r.tiles.filter(isOn).map(t => t.k === 'sway' ? 'sway bar disconnected' : t.mode ? t.v + ' mode' : t.k === 'rear' ? 'rear lock' : t.k === 'front' ? 'front lock' : t.label);
    $('g-title').textContent = r.label + (extras.length ? ' with ' + extras.join(', ').replace(/, ([^,]*)$/, ' and $1') : '');
    $('g-sum').textContent = `${vName()} · ${desc(st)}`;
    $('g-gate').innerHTML = V.GATES[eq.tc].gate.map(([g]) => `<div class="pos${g === r.label ? ' on' : ''}">${esc(g)}${g === r.label && r.rnote ? `<small>${esc(r.rnote)}</small>` : ''}</div>`).join('');
    $('g-tiles').innerHTML = r.tiles.map(t => `<div class="sw ${isOn(t) ? 'on' : isMaybe(t) ? 'maybe' : ''}"><i></i><b>${esc(t.label)}: ${esc(t.v)}</b><span>${esc(t.n)}</span></div>`).join('')
      || '<p class="lab">No lockers or mode buttons on this vehicle. Tick any you have under “Equipment”.</p>';
    $('g-psi').textContent = `${r.p[0]}–${r.p[1]} psi`;
    const x = v => (v - 5) / 35 * 100, f = $('g-psif');
    f.style.left = x(r.p[0]) + '%'; f.style.width = (x(r.p[1]) - x(r.p[0])) + '%';
    $('g-pace').textContent = 'Pace: ' + r.pace;
    $('g-tips').innerHTML = tips(st, r, eq).map(t => `<li>${esc(t)}</li>`).join('');
    for (const tr of document.querySelectorAll('#g-tb tr')) tr.classList.toggle('cur', tr.dataset.id === key(st));
    window.TM_drawScene?.(st);
  }

  const rows = [];
  for (const w of ['dry', 'rain', 'snow']) for (const s of ['sand', 'clay', 'gravel']) for (const inc of [0, 1]) for (const tilt of [0, 1]) for (const stuck of [0, 1]) rows.push({ w, s, inc, tilt, stuck });
  const yn = v => v ? 'Yes' : 'No';
  function buildTable() {
    const eq = veh.eq;
    const sample = rec(rows[0], eq).tiles;
    const heads = ['Weather', 'Soil', 'Incline', 'Side slope', 'Stuck', 'Range', ...sample.map(t => t.label), 'Tire psi'];
    $('g-th').innerHTML = '<tr>' + heads.map(h => `<th>${esc(h)}</th>`).join('') + '</tr>';
    const td = (i, v, cls) => `<td data-l="${esc(heads[i])}"${cls ? ` class="${cls}"` : ''}>${v}</td>`;
    $('g-tb').innerHTML = rows.map((c, i) => {
      const r = rec(c, eq);
      const cells = [cap(c.w), cap(c.s), yn(c.inc), yn(c.tilt), yn(c.stuck)].map((v, j) => td(j, v)).join('')
        + td(5, esc(r.label), 'r')
        + r.tiles.map((t, j) => td(6 + j, isOn(t) ? `<span class="y">${esc(t.v)}</span>` : esc(t.v))).join('')
        + td(6 + r.tiles.length, r.p[0] + '–' + r.p[1]);
      return `<tr${i > 0 && i % 8 === 0 ? ' class="grp"' : ''} tabindex="0" data-id="${key(c)}">${cells}</tr>`;
    }).join('');
    render();
  }
  const pick = tr => { const [w, s, inc, tilt, stuck] = tr.dataset.id.split('|'); Object.assign(st, { w, s, inc: +inc, tilt: +tilt, stuck: +stuck }); render(); $('tab-guide').scrollTo({ top: 0, behavior: 'smooth' }); };
  $('g-tb').addEventListener('click', e => { const tr = e.target.closest('tr'); if (tr) pick(tr); });
  $('g-tb').addEventListener('keydown', e => { if (e.key === 'Enter') { const tr = e.target.closest('tr'); if (tr) pick(tr); } });

  fillSelects(); fillEquip(); buildTable();
})();
