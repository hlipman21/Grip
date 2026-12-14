// Offroad mode picture: an illustrated side view (incline) and front view (side slope)
// that change with weather, soil, incline, tilt and stuck. Flat "poster" style.
window.TM_drawScene = (function () {
  const $ = id => document.getElementById(id);
  const deg = d => d * Math.PI / 180;
  const W = 480, H = 270;
  let seed = 1;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  const SKY = { dry: '#9ccbe8', rain: '#8fa3b5', snow: '#c8d5df' };
  const SOIL = {
    sand: { dry: ['#d9b278', '#ecd29e'], rain: ['#c49a5c', '#d6b07a'], snow: ['#c9a46c', '#f4f8fb'] },
    clay: { dry: ['#a8663f', '#c07a4c'], rain: ['#6f4129', '#8a5638'], snow: ['#7a4a30', '#f4f8fb'] },
    gravel: { dry: ['#8d877d', '#a8a196'], rain: ['#77726a', '#8c867c'], snow: ['#857f75', '#f4f8fb'] }
  };
  const SPRAY = { sand: '#e6c48c', clay: '#6a3f27', gravel: '#9a948a', snow: '#ffffff' };
  const T = { body: '#e8650f', line: '#3a2a1f', glass: '#2b3a46', tire: '#1f1a16', rim: '#9a948a', bar: '#ffe08a' };

  // weather layers, shared by both views
  function sky(c, id) {
    let s = `<rect width="${W}" height="${H}" fill="${SKY[c.w]}"/>`;
    if (c.w === 'dry') s += `<circle cx="404" cy="52" r="26" fill="#ffe08a"/><circle cx="404" cy="52" r="38" fill="#ffe08a" opacity=".25"/>`;
    else s += `<ellipse cx="120" cy="30" rx="120" ry="34" fill="${c.w === 'rain' ? '#6f8293' : '#e9eef2'}"/><ellipse cx="350" cy="22" rx="150" ry="36" fill="${c.w === 'rain' ? '#7b8d9e' : '#f2f5f7'}"/>`;
    return s;
  }
  function weather(c) {
    seed = 7;
    if (c.w === 'rain') {
      let l = '';
      for (let i = 0; i < 38; i++) { const x = rnd() * 520 - 20, y0 = rnd() * H; for (const y of [y0, y0 - H]) l += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 7).toFixed(1)}" y2="${(y + 20).toFixed(1)}"/>`; }
      return `<g class="fx-rain" stroke="#dce8f2" stroke-width="1.6" stroke-linecap="round">${l}</g>`;
    }
    if (c.w === 'snow') {
      let l = '';
      for (let i = 0; i < 32; i++) { const x = rnd() * 520 - 10, y0 = rnd() * H, r = 1.5 + rnd() * 2.2; for (const [dx, y] of [[0, y0], [30, y0 - H]]) l += `<circle cx="${(x + dx).toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`; }
      return `<g class="fx-snow" fill="#fff">${l}</g>`;
    }
    return '';
  }

  // ground: a band along a line through (240, gy) at angle a (negative = rising to the right)
  function ground(c, gy, a, texture) {
    const [fill, top] = SOIL[c.s][c.w], t = Math.tan(a), y = x => gy + (x - 240) * t;
    let g = `<path d="M-10 ${y(-10)} L490 ${y(490)} L490 ${H + 10} L-10 ${H + 10} Z" fill="${fill}"/>`;
    g += `<path d="M-10 ${y(-10)} L490 ${y(490)} L490 ${y(490) + 12} L-10 ${y(-10) + 12} Z" fill="${top}"/>`;
    if (texture) {
      seed = 11;
      for (let i = 0; i < 14; i++) {
        const x = 10 + i * 34 + rnd() * 10, d = 22 + rnd() * 30, yy = y(x) + d;
        if (c.s === 'sand') g += `<path d="M${x} ${yy} q8 -4 16 0 q8 4 16 0" fill="none" stroke="${top}" stroke-width="2" opacity=".7"/>`;
        else if (c.s === 'gravel') g += `<circle cx="${x}" cy="${yy}" r="${2 + rnd() * 3}" fill="${c.w === 'snow' ? '#a39d93' : top}"/><circle cx="${x + 12}" cy="${yy + 8}" r="${1.5 + rnd() * 2}" fill="#6c665e"/>`;
        else if (c.w === 'dry') g += `<path d="M${x} ${yy} l6 6 l-3 7 m3 -7 l7 2" fill="none" stroke="#7d4a2c" stroke-width="1.5"/>`;
        else if (i % 3 === 0) g += `<ellipse cx="${x}" cy="${yy - 8}" rx="18" ry="3.5" fill="#5e8fb0" opacity=".75"/>`;
      }
    }
    return { svg: g, y };
  }

  // side-view pickup (generic), drawn facing left in local coordinates; wheel centers at x 40 and 152, y -10
  function truckSide(spin) {
    const wheel = x => `<circle cx="${x}" cy="-10" r="20" fill="${T.tire}" stroke="${T.line}" stroke-width="2"/>
      <g class="${spin}"><circle cx="${x}" cy="-10" r="9" fill="${T.rim}" stroke="${T.line}" stroke-width="1.2"/><path d="M${x - 9} -10 H${x + 9} M${x} -19 V-1" stroke="${T.line}" stroke-width="1.6"/></g>`;
    return `<path d="M5 -20 L5 -40 Q5 -45 11 -45 L58 -47 L73 -72 L114 -72 Q119 -72 119 -67 L120 -47 L182 -47 Q186 -47 186 -43 L186 -20 Z" fill="${T.body}" stroke="${T.line}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M78 -67 L112 -67 L114 -50 L67 -50 Z" fill="${T.glass}" stroke="${T.line}" stroke-width="1.4" stroke-linejoin="round"/>
      <line x1="96" y1="-67" x2="96" y2="-50" stroke="${T.line}" stroke-width="1.4"/>
      <line x1="120" y1="-47" x2="120" y2="-22" stroke="${T.line}" stroke-width="1.2" opacity=".6"/>
      <rect x="78" y="-80" width="42" height="7" rx="3" fill="${T.bar}" stroke="${T.line}" stroke-width="1.2"/>
      <rect x="1" y="-30" width="8" height="10" rx="2" fill="#ffe9a8" stroke="${T.line}" stroke-width="1"/>
      ${wheel(40)}${wheel(152)}`;
  }

  function side(c) {
    const a = c.inc ? deg(-16) : 0, sink = c.stuck ? 12 : 3;
    const gr = ground(c, 196, a, true);
    // truck faces right (uphill): mirror the drawing, rotate with the slope, wheels on the ground
    const xo = 240 + 96 * Math.cos(a), yo = gr.y(xo) - 10 / Math.cos(a) + sink;
    const toW = (lx, ly) => { const mx = -lx, c0 = Math.cos(a), s0 = Math.sin(a); return [xo + mx * c0 - ly * s0, yo + mx * s0 + ly * c0]; };
    const spin = c.stuck ? 'fx-spin-fast' : 'fx-spin';
    let s = sky(c) + gr.svg;
    s += `<g transform="translate(${xo.toFixed(1)} ${yo.toFixed(1)}) rotate(${(a * 180 / Math.PI).toFixed(1)}) scale(-1 1)">${truckSide(spin)}</g>`;
    if (c.stuck) {
      const [fill] = SOIL[c.s][c.w], top = c.w === 'snow' ? '#f4f8fb' : SOIL[c.s][c.w][1];
      for (const lx of [40, 152]) {
        const [wx] = toW(lx, -10), gy = gr.y(wx);
        s += `<path d="M${wx - 32} ${gy + 4} Q${wx} ${gy - 16} ${wx + 32} ${gy + 4} Z" fill="${top}"/><path d="M${wx - 32} ${gy + 4} Q${wx} ${gy - 8} ${wx + 32} ${gy + 4} L${wx + 32} ${gy + 14} L${wx - 32} ${gy + 14} Z" fill="${fill}"/>`;
      }
      const [rx] = toW(152, -10), ry = gr.y(rx) - 6, col = c.w === 'snow' ? SPRAY.snow : SPRAY[c.s];
      seed = 5; let p = '';
      for (let i = 0; i < 9; i++) p += `<circle class="fx-spray" style="animation-delay:${(i * 0.09).toFixed(2)}s" cx="${(rx - 14).toFixed(1)}" cy="${ry.toFixed(1)}" r="${(2 + rnd() * 3).toFixed(1)}" fill="${col}"/>`;
      s += `<g>${p}</g>`;
    }
    return s + weather(c);
  }

  // front view of a generic pickup, origin at ground center, y up negative
  function truckFront() {
    const tire = x => `<rect x="${x}" y="-44" width="36" height="44" rx="8" fill="${T.tire}" stroke="${T.line}" stroke-width="2"/>`;
    return `${tire(-100)}${tire(64)}
      <path d="M-78 -96 L-66 -150 L66 -150 L78 -96 Z" fill="${T.body}" stroke="${T.line}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M-62 -102 L-54 -143 L54 -143 L62 -102 Z" fill="${T.glass}" stroke="${T.line}" stroke-width="1.4" stroke-linejoin="round"/>
      <rect x="-60" y="-162" width="120" height="9" rx="3" fill="${T.bar}" stroke="${T.line}" stroke-width="1.2"/>
      <rect x="-102" y="-100" width="204" height="58" rx="10" fill="${T.body}" stroke="${T.line}" stroke-width="2"/>
      <rect x="-106" y="-58" width="44" height="16" rx="5" fill="#3a3632"/><rect x="62" y="-58" width="44" height="16" rx="5" fill="#3a3632"/>
      <rect x="-44" y="-92" width="88" height="36" rx="5" fill="#3a2a1f"/>
      <path d="M-38 -84 H38 M-38 -74 H38 M-38 -64 H38" stroke="#6b5a4a" stroke-width="3"/>
      <rect x="-90" y="-90" width="34" height="14" rx="3" fill="#ffe9a8" stroke="${T.line}" stroke-width="1.2"/>
      <rect x="56" y="-90" width="34" height="14" rx="3" fill="#ffe9a8" stroke="${T.line}" stroke-width="1.2"/>
      <rect x="-110" y="-46" width="220" height="12" rx="4" fill="#3a3632" stroke="${T.line}" stroke-width="1.2"/>
      <rect x="-98" y="-128" width="16" height="12" rx="3" fill="#3a3632"/><rect x="82" y="-128" width="16" height="12" rx="3" fill="#3a3632"/>`;
  }

  function front(c) {
    const b = c.tilt ? deg(-14) : 0, sink = c.stuck ? 12 : 2;
    const gr = ground(c, 222, b, true);
    let s = sky(c) + gr.svg;
    const gy = gr.y(240) + sink;
    s += `<g transform="translate(240 ${gy.toFixed(1)}) rotate(${(b * 180 / Math.PI).toFixed(1)}) scale(.92)">${truckFront()}</g>`;
    if (c.stuck) {
      const top = c.w === 'snow' ? '#f4f8fb' : SOIL[c.s][c.w][1];
      for (const lx of [-82, 82]) {
        const wx = 240 + lx * Math.cos(b) * 0.92, yy = gr.y(wx);
        s += `<path d="M${wx - 30} ${yy + 6} Q${wx} ${yy - 14} ${wx + 30} ${yy + 6} Z" fill="${top}"/>`;
      }
    }
    if (c.tilt) {
      // angle marker on the low side
      const x0 = 40, y0 = gr.y(x0);
      s += `<path d="M${x0} ${y0} L${x0 + 90} ${y0}" stroke="#fff" stroke-width="1.5" stroke-dasharray="4 4" opacity=".9"/>
        <path d="M${x0 + 70} ${y0} A70 70 0 0 0 ${x0 + 70 * Math.cos(b)} ${y0 + 70 * Math.sin(b)}" fill="none" stroke="#fff" stroke-width="1.5"/>`;
    }
    return s + weather(c);
  }

  return function draw(c) {
    if (!$('sc-side')) return;
    $('sc-side').innerHTML = side(c);
    $('sc-front').innerHTML = front(c);
    const soil = { sand: 'sand', clay: 'clay', gravel: 'gravel' }[c.s], wx = { dry: 'dry', rain: 'wet', snow: 'snowy' }[c.w];
    $('sc-side-cap').textContent = (c.inc ? 'Climbing a slope of about 16°' : 'Flat ground') + ` on ${wx} ${soil}` + (c.stuck ? ', stuck with wheels spinning' : '');
    $('sc-front-cap').textContent = c.tilt ? 'Leaning about 14° on a side slope' : 'Level from side to side';
  };
})();
