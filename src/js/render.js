// Rendering of drill objects to SVG markup. All units are meters.
export const FONT = 'Segoe UI, Arial, Helvetica, sans-serif';

export const PALETTE = [
  '#000000', '#cccccc', '#a2aab0', '#0b2a6f',
  '#0a3aa8', '#2a7fad', '#0070c9', '#12a5e6',
  '#0b6f7a', '#3ee0d0', '#1e4535', '#0b6b4b',
  '#4a7f25', '#0a8a0a', '#7cfc12', '#f2e21f',
  '#f2ad06', '#ff6a2b', '#f58a2e', '#ff5a00',
  '#d40000', '#7a2c3c', '#8f12e6', '#ff00e6',
  '#ffffff', '#c8102e', '#1d2a3a', '#5b6670',
];

export const LINE_KINDS = [
  { id: 'skate', label: 'Skate', end: 'arrow' },
  { id: 'skatePuck', label: 'Skate with puck', end: 'arrow' },
  { id: 'backward', label: 'Skate backwards (C cuts)', end: 'arrow' },
  { id: 'backwardPuck', label: 'Backwards with puck', end: 'arrow' },
  { id: 'lateral', label: 'Lateral skating', end: 'arrow' },
  { id: 'pass', label: 'Pass', end: 'arrow' },
  { id: 'shot', label: 'Shot', end: 'arrow' },
  { id: 'plain', label: 'Line', end: 'none' },
  { id: 'dashed', label: 'Dashed line', end: 'none' },
];

// Types where a horizontal flip makes sense (text-based items are never mirrored)
export const FLIPPABLE = ['line', 'stick', 'net', 'goal', 'shape', 'pucks', 'bench', 'trainer'];

const r3 = n => Math.round(n * 1000) / 1000;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pstr = P => P.map(p => r3(p[0]) + ',' + r3(p[1])).join(' ');

export const flipSign = o => (o.flipX && FLIPPABLE.includes(o.type) ? -1 : 1);

export function tf(o) {
  const s = o.scale || 1;
  return `translate(${r3(o.x)} ${r3(o.y)}) rotate(${r3(o.rotation || 0)}) scale(${r3(s * flipSign(o))} ${r3(s)})`;
}

export function textOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#111111' : '#ffffff';
}

// ---------- geometry ----------
export function catmull(pts, seg = 10) {
  if (pts.length < 3) return pts.slice();
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || pts[i + 1];
    for (let j = 0; j < seg; j++) {
      const t = j / seg, t2 = t * t, t3 = t2 * t;
      const f = k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function basePoly(o) {
  return o.smooth ? catmull(o.points) : o.points.slice();
}

export function sampler(P) {
  const c = [0];
  for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = c[c.length - 1];
  let hint = 1;
  function pos(s) {
    if (P.length === 1) return P[0].slice();
    s = Math.max(0, Math.min(L, s));
    let i = Math.min(Math.max(hint, 1), P.length - 1);
    while (i > 1 && c[i - 1] > s) i--;
    while (i < P.length - 1 && c[i] < s) i++;
    hint = i;
    const seg = c[i] - c[i - 1];
    const t = seg > 0 ? (s - c[i - 1]) / seg : 0;
    return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t];
  }
  function tan(s) {
    const h = 0.15, a = pos(s - h), b = pos(s + h);
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
    return d < 1e-6 ? [1, 0] : [dx / d, dy / d];
  }
  return { L, pos, tan };
}

function arrowHead(tip, dir, a, color, sw, stop) {
  const rot = (v, t) => [v[0] * Math.cos(t) - v[1] * Math.sin(t), v[0] * Math.sin(t) + v[1] * Math.cos(t)];
  const back = [-dir[0], -dir[1]];
  const l = rot(back, 0.5), r = rot(back, -0.5);
  let s = `<polyline points="${pstr([[tip[0] + l[0] * a, tip[1] + l[1] * a], tip, [tip[0] + r[0] * a, tip[1] + r[1] * a]])}" fill="none" stroke="${color}" stroke-width="${r3(sw)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (stop) {
    const n = [-dir[1], dir[0]], h = a * 0.75;
    for (const d of [a * 0.35, a * 0.7]) {
      const c = [tip[0] + dir[0] * d, tip[1] + dir[1] * d];
      s += `<line x1="${r3(c[0] - n[0] * h)}" y1="${r3(c[1] - n[1] * h)}" x2="${r3(c[0] + n[0] * h)}" y2="${r3(c[1] + n[1] * h)}" stroke="${color}" stroke-width="${r3(sw)}" stroke-linecap="round"/>`;
    }
  }
  return s;
}

export function lineBody(o, withHit = true) {
  const sw = 0.06 * (o.width || 2), col = o.color || '#000000';
  const P = basePoly(o);
  if (P.length < 2) return '';
  const S = sampler(P), L = S.L;
  const a = 0.4 + sw * 2.2;
  const common = `fill="none" stroke="${col}" stroke-width="${r3(sw)}" stroke-linecap="round" stroke-linejoin="round"`;
  const taper = s => Math.max(0, Math.min(1, s / 0.35, (L - s) / 0.45));
  const k = o.kind;
  let out = '';
  let arrowScale = 1;

  if (k === 'skate' || k === 'plain') {
    out += `<polyline points="${pstr(P)}" ${common}/>`;
  } else if (k === 'pass' || k === 'dashed') {
    out += `<polyline points="${pstr(P)}" ${common} stroke-dasharray="${r3(0.32 + sw)} ${r3(0.22 + sw)}"/>`;
  } else if (k === 'skatePuck') {
    const lam = 0.7, A = 0.22, pts = [];
    for (let s = 0; s <= L; s += 0.03) {
      const p = S.pos(s), t = S.tan(s), off = A * taper(s) * Math.sin(2 * Math.PI * s / lam);
      pts.push([p[0] - t[1] * off, p[1] + t[0] * off]);
    }
    pts.push(S.pos(L));
    out += `<polyline points="${pstr(pts)}" ${common}/>`;
  } else if (k === 'backward') {
    // Alternating half circles: U (opening up), ∩ (opening down), U, ∩ … Each half circle starts inside
    // the previous one. U centres sit slightly toward the ∩ side and vice versa, so they interlock
    // without touching (clearance ≈ 0.65 r, r grows with the line width).
    const r = 0.1 + sw * 2.6, gap = r * CUT.gap, d = r * CUT.offset;
    const end = o.end === 'none' ? L - r : L - a * 0.6 - r;
    let idx = 0;
    for (let s = r; s <= end + 1e-6; s += gap, idx++) {
      const q = S.pos(s), t = S.tan(s), n = [-t[1], t[0]];
      const side = idx % 2 ? -1 : 1; // +1: arc on the +n side (U), -1: arc on the -n side (∩)
      const p = [q[0] - n[0] * d * side, q[1] - n[1] * d * side];
      const pts = [];
      for (let k2 = 0; k2 <= 24; k2++) {
        const ang = Math.PI * k2 / 24; // 0..180° from -t to +t through the arc side
        const c = -Math.cos(ang), sn = Math.sin(ang) * side;
        pts.push([p[0] + r * (c * t[0] + sn * n[0]), p[1] + r * (c * t[1] + sn * n[1])]);
      }
      out += `<polyline points="${pstr(pts)}" ${common}/>`;
    }
  } else if (k === 'backwardPuck') {
    // Separate C cuts with a puck dot, opening to alternating sides.
    const r = 0.28 + sw * 0.4, gap = 0.78 + sw * 0.8;
    const end = o.end === 'none' ? L - r : L - a * 0.6 - r * 0.5;
    const open = 0.85;
    let idx = 0;
    for (let s = r; s <= end + 1e-6; s += gap, idx++) {
      const p = S.pos(s), t = S.tan(s), side = idx % 2 ? -1 : 1, n = [-t[1] * side, t[0] * side];
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const ang = open + (2 * Math.PI - 2 * open) * i / 14;
        const cx = Math.cos(ang), sy = Math.sin(ang);
        pts.push([p[0] + r * (cx * n[0] + sy * t[0]), p[1] + r * (cx * n[1] + sy * t[1])]);
      }
      out += `<polyline points="${pstr(pts)}" ${common}/>`;
      out += `<circle cx="${r3(p[0])}" cy="${r3(p[1])}" r="${r3(r * 0.42)}" fill="${col}"/>`;
    }
  } else if (k === 'lateral') {
    const end = o.end === 'none' ? L : L - a * 0.6;
    for (let s = 0.15; s <= end; s += 0.4) {
      const p = S.pos(s), t = S.tan(s), n = [-t[1], t[0]], h = 0.22;
      const d = [n[0] * 0.95 + t[0] * 0.3, n[1] * 0.95 + t[1] * 0.3];
      out += `<line x1="${r3(p[0] - d[0] * h)}" y1="${r3(p[1] - d[1] * h)}" x2="${r3(p[0] + d[0] * h)}" y2="${r3(p[1] + d[1] * h)}" ${common}/>`;
    }
  } else if (k === 'shot') {
    arrowScale = 1.25;
    const end = o.end === 'none' ? L : Math.max(0, L - a * 0.55);
    const g = 0.1 + sw * 0.8;
    for (const sg of [-1, 1]) {
      const pts = [];
      for (let s = 0; s <= end; s += 0.05) {
        const p = S.pos(s), t = S.tan(s);
        pts.push([p[0] - t[1] * g * sg, p[1] + t[0] * g * sg]);
      }
      const p = S.pos(end), t = S.tan(end);
      pts.push([p[0] - t[1] * g * sg, p[1] + t[0] * g * sg]);
      out += `<polyline points="${pstr(pts)}" ${common}/>`;
    }
  } else {
    out += `<polyline points="${pstr(P)}" ${common}/>`;
  }

  if (o.end && o.end !== 'none' && L > 0.05) {
    out += arrowHead(S.pos(L), S.tan(L), a * arrowScale, col, sw, o.end === 'stop');
  }
  if (withHit) out += `<polyline points="${pstr(P)}" fill="none" stroke="transparent" stroke-width="0.8" pointer-events="stroke"/>`;
  return out;
}

export const CUT = { gap: 1.25, offset: 0.16 };

const PUCK_GROUP = [[0, 0], [0.5, -0.3], [-0.42, -0.32], [0.25, 0.45], [-0.5, 0.32], [0.68, 0.25], [-0.08, -0.72]];

// Goal drawn as in the reference: posts/crossbar line on top, rounded net below with a divider.
function goalShape(c) {
  return `<path d="M -0.92 -0.5 V 0.12 Q -0.92 0.56 -0.48 0.56 H 0.48 Q 0.92 0.56 0.92 0.12 V -0.5 Z" fill="${c}" fill-opacity="0.07" stroke="${c}" stroke-width="0.07" stroke-linejoin="round"/>` +
    `<line x1="-0.92" y1="-0.08" x2="0.92" y2="-0.08" stroke="${c}" stroke-width="0.05"/>` +
    `<line x1="0" y1="-0.08" x2="0" y2="0.56" stroke="${c}" stroke-width="0.05"/>`;
}

export function objectBody(o) {
  const c = o.color || '#000000';
  switch (o.type) {
    case 'line': return lineBody(o);
    case 'player': {
      const label = esc(o.label ?? '');
      const fs = 0.528 * Math.min(1, 2.2 / Math.max(1, String(o.label ?? '').length));
      return `<circle r="0.656" fill="${c}" stroke="rgba(0,0,0,0.35)" stroke-width="0.05"/>` +
        `<text x="0" y="0.02" font-family="${FONT}" font-size="${r3(fs)}" font-weight="700" fill="${textOn(c)}" text-anchor="middle" dominant-baseline="central">${label}</text>`;
    }
    case 'puck': return `<circle r="0.3" fill="${c}"/>`;
    case 'pucks': return PUCK_GROUP.map(p => `<circle cx="${r3(p[0] * 1.4)}" cy="${r3(p[1] * 1.4)}" r="0.22" fill="${c}"/>`).join('') +
      `<circle r="1.45" fill="transparent"/>`;
    case 'tire': return `<circle r="0.62" fill="${c}"/><circle r="0.34" fill="#ffffff"/><circle r="0.17" fill="${c}"/>`;
    case 'cone': return `<polygon points="0,-0.95 0.46,0.42 -0.46,0.42" fill="${c}"/><rect x="-0.68" y="0.4" width="1.36" height="0.2" rx="0.06" fill="${c}"/>`;
    case 'goal': return goalShape(c);
    case 'net': return `<g transform="rotate(90)">${goalShape(c)}</g>`;
    case 'stick': return `<line x1="0.55" y1="-1.25" x2="-0.12" y2="0.72" stroke="${c}" stroke-width="0.11" stroke-linecap="round"/>` +
      `<path d="M -0.12 0.72 Q -0.2 0.92 -0.42 0.92 L -0.95 0.92" fill="none" stroke="${c}" stroke-width="0.17" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'border': {
      const len = o.len || 3, th = o.thick || 0.4, n = Math.max(1, Math.round(o.segs || 1));
      const total = len * n, gap = n > 1 ? 0.05 : 0, rx = r3(Math.min(0.12, th / 3));
      let s = '';
      for (let i = 0; i < n; i++) {
        const col = i % 2 && o.color2 ? o.color2 : c;
        s += `<rect x="${r3(-th / 2)}" y="${r3(-total / 2 + i * len + gap / 2)}" width="${r3(th)}" height="${r3(len - gap)}" rx="${rx}" fill="${col}"/>`;
      }
      return s;
    }
    case 'bench': {
      const dk = '#6b4423';
      return `<g transform="scale(2)"><rect x="-1" y="-0.22" width="2" height="0.44" rx="0.05" fill="${c}" stroke="${dk}" stroke-width="0.04"/>` +
        `<line x1="-1" y1="0" x2="1" y2="0" stroke="${dk}" stroke-width="0.025"/>` +
        `<path d="M -0.75 -0.11 Q -0.3 -0.15 0.2 -0.1 M 0.1 0.12 Q 0.5 0.08 0.8 0.13" fill="none" stroke="${dk}" stroke-width="0.02" opacity="0.6"/>` +
        `<rect x="-0.9" y="-0.27" width="0.1" height="0.54" fill="${dk}"/><rect x="0.8" y="-0.27" width="0.1" height="0.54" fill="${dk}"/></g>`;
    }
    case 'trainer': {
      // Stickhandling trainer (zigzag, seen from above): 4 bars, round feet at each joint
      const P = [[-2, 0.7], [-1, -0.7], [0, 0.7], [1, -0.7], [2, 0.7]];
      return `<polyline points="${pstr(P)}" fill="none" stroke="${c}" stroke-width="0.14" stroke-linejoin="round" stroke-linecap="round"/>` +
        P.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="0.14" fill="${c}"/><circle cx="${p[0]}" cy="${p[1]}" r="0.05" fill="#9aa6b2"/>`).join('');
    }
    case 'screen': {
      // Pro screen shot blocker tripod, seen from above: three padded legs around a metal hub
      let s2 = '';
      for (const ang of [-90, 30, 150]) {
        s2 += `<g transform="rotate(${ang})"><rect x="0.12" y="-0.13" width="1.05" height="0.26" rx="0.13" fill="${c}"/></g>`;
      }
      return s2 + `<circle r="0.2" fill="#9aa6b2" stroke="#5b6670" stroke-width="0.04"/>`;
    }
    case 'handler': return `<line x1="-0.9" y1="0" x2="0.9" y2="0" stroke="${c}" stroke-width="0.1" stroke-linecap="round"/>` +
      `<circle cx="-0.9" cy="0" r="0.18" fill="${c}"/><circle cx="0.9" cy="0" r="0.18" fill="${c}"/>`;
    case 'number': {
      const label = esc(o.label ?? '1');
      return `<text x="0" y="0.04" font-family="${FONT}" font-size="1.5" font-weight="800" fill="${c}" text-anchor="middle" dominant-baseline="central">${label}</text>`;
    }
    case 'step': {
      const label = esc(o.label ?? '1');
      return `<circle r="0.6" fill="#ffffff" stroke="${c}" stroke-width="0.09"/>` +
        `<text x="0" y="0.02" font-family="${FONT}" font-size="0.7" font-weight="700" fill="${c}" text-anchor="middle" dominant-baseline="central">${label}</text>`;
    }
    case 'text': {
      const lines = String(o.text ?? '').split('\n');
      const fs = 1.2, lh = 1.2;
      const y0 = -((lines.length - 1) * lh * fs) / 2;
      const tsp = lines.map((ln, i) => `<tspan x="0" y="${r3(y0 + i * lh * fs)}">${esc(ln) || ' '}</tspan>`).join('');
      return `<text font-family="${FONT}" font-size="${fs}" font-weight="700" fill="${c}" text-anchor="middle" dominant-baseline="central">${tsp}</text>`;
    }
    case 'shape': {
      const w = o.w || 6, h = o.h || 4, sw = 0.06 * (o.width || 2);
      const hid = 'hatch-' + o.id;
      let fill = 'transparent', extra = '', defs = '';
      if (o.fillMode === 'solid') { fill = c; extra = ` fill-opacity="${o.opacity ?? 0.3}"`; }
      if (o.fillMode === 'hatched') {
        defs = `<defs><pattern id="${hid}" patternUnits="userSpaceOnUse" width="0.45" height="0.45" patternTransform="rotate(45)"><line x1="0.1" y1="0" x2="0.1" y2="0.45" stroke="${c}" stroke-width="0.08"/></pattern></defs>`;
        fill = `url(#${hid})`; extra = ` fill-opacity="${Math.min(1, (o.opacity ?? 0.3) * 2.5)}"`;
      }
      const st = `fill="${fill}"${extra} stroke="${c}" stroke-width="${r3(sw)}" stroke-linejoin="round"${o.dashed ? ` stroke-dasharray="${r3(0.3 + sw)} ${r3(0.2 + sw)}"` : ''}`;
      if (o.shape === 'ellipse') return defs + `<ellipse rx="${r3(w / 2)}" ry="${r3(h / 2)}" ${st}/>`;
      if (o.shape === 'triangle') return defs + `<polygon points="0,${r3(-h / 2)} ${r3(w / 2)},${r3(h / 2)} ${r3(-w / 2)},${r3(h / 2)}" ${st}/>`;
      return defs + `<rect x="${r3(-w / 2)}" y="${r3(-h / 2)}" width="${r3(w)}" height="${r3(h)}" rx="0.15" ${st}/>`;
    }
  }
  return '';
}

export function renderObject(o) {
  return `<g data-id="${o.id}" transform="${tf(o)}"><g class="body">${objectBody(o)}</g></g>`;
}
