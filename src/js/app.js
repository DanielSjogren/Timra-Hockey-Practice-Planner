import { VIEWS, VIEW_LABELS, rinkMarkup, gridMarkup } from './rink.js';
import { DEFAULT_LOGO } from './logo.js';
import { tr, setLang, translateDom } from './i18n.js';
import { sanitizeHtml, textToHtml, htmlToText, drawRich } from './richtext.js';
import { renderObject, objectBody, tf, esc, PALETTE, LINE_KINDS, FLIPPABLE, flipSign } from './render.js';

const APP_NAME = 'Timrå IK Hockey Practice Planner';
const APP_VERSION = '1.1.1';
const SCHEMA = 1;
const AUTOSAVE_KEY = 'timra-drills-autosave';
const PREFS_KEY = 'timra-drills-prefs';
const LOGO_KEY = 'timra-drills-logo';

const $ = s => document.querySelector(s);
const svg = $('#rink');
const rinkLayer = $('#rinkLayer'), objLayer = $('#objLayer'), draftLayer = $('#draftLayer'), overlay = $('#overlayLayer');
const panel = $('#panel'), toolsEl = $('#tools'), flyout = $('#flyout');
import { isDesktop, saveDrill, openDrill, savePng } from './storage.js';
  const tauri = isDesktop ? window.__TAURI__.core : null;

// ---------------- state ----------------
const LINE_IDS = LINE_KINDS.map(k => k.id);
const PLACE_TOOLS = {
  playerF: { label: 'Forward (F1, F2…)' }, playerD: { label: 'Defense (D1, D2…)' }, playerX: { label: 'Opponent (X1, X2…)' },
  playerRole: { label: 'Player – click again for blank, X, F, D, C, LW, RW, LD, RD, G, Co' },
  puck: { label: 'Puck' }, pucks: { label: 'Group of pucks' }, tire: { label: 'Tire' }, cone: { label: 'Cone' },
  net: { label: 'Net (side)' }, goal: { label: 'Net (end)' }, stick: { label: 'Stick' }, handler: { label: 'Stickhandling tool' }, bench: { label: 'Wooden bench' }, trainer: { label: 'Stickhandling trainer' }, screen: { label: 'Pro screen (shot blocker)' },
  border: { label: 'Foam divider – click again for single (drag) or 10 × 3 m rows' },
  number: { label: 'Number – click again for 0–9' }, step: { label: 'Step number (auto)' }, text: { label: 'Text' },
};
const DRAG_TOOLS = { rect: 'Rectangle', ellipse: 'Ellipse', triangle: 'Triangle' };
const SHAPE_IDS = ['rect', 'ellipse', 'triangle'];
const FLY = {
  playerRole: ['', 'X', 'F', 'D', 'C', 'LW', 'RW', 'LD', 'RD', 'G', 'Co'],
  border: ['single', 'rowV', 'rowH'],
  number: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
};
const ROLE_CHIPS = ['', 'X', 'C', 'LW', 'RW', 'LD', 'RD', 'F', 'D', 'G', 'Co', 'X#'];
const FOAM_BLUE = '#0a3aa8', FOAM_YELLOW = '#f2e21f';

let doc = newDoc();
let sel = null;
let tool = 'select';
let drawMode = 'free';
let endCap = 'arrow';
let defaults = { color: '#000000', width: 2 };
let logoOpacity = 0.3;
let showHandles = false;
let uiLang = 'en';
let variants = { playerRole: '', number: '1', border: 'single' };
let filePath = null, dirty = false;
const undoStack = [], redoStack = [];
let clipboard = null;
let drag = null;

function newDoc() {
  return { meta: { title: '', description: '', created: new Date().toISOString() }, rink: { standard: 'IIHF', view: 'full' }, objects: [] };
}
const uid = () => 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const r3 = n => Math.round(n * 1000) / 1000;
const find = id => doc.objects.find(o => o.id === id);
const isLineTool = t => LINE_IDS.includes(t);

// ---------------- history ----------------
const snapshot = () => JSON.stringify(doc.objects);
function checkpoint() {
  undoStack.push(snapshot());
  if (undoStack.length > 200) undoStack.shift();
  redoStack.length = 0;
  markDirty();
}
let lastEditKey = null, lastEditTime = 0;
function editCheckpoint(key) {
  const now = Date.now();
  if (key !== lastEditKey || now - lastEditTime > 1500) checkpoint();
  lastEditKey = key; lastEditTime = now;
}
function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); }
function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); }
function restore(s) {
  doc.objects = JSON.parse(s);
  if (sel && !find(sel)) sel = null;
  lastEditKey = null;
  renderAll(); renderPanel(); markDirty();
}

// ---------------- rendering ----------------
function applyView() {
  const v = VIEWS[doc.rink.view] ? doc.rink.view : 'full';
  doc.rink.view = v;
  svg.setAttribute('viewBox', VIEWS[v].join(' '));
  document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  requestAnimationFrame(renderOverlay);
}
function renderAll() {
  objLayer.innerHTML = doc.objects.map(renderObject).join('');
  renderOverlay();
  scheduleAutosave();
}
function updateObj(o) {
  const el = objLayer.querySelector(`[data-id="${o.id}"]`);
  if (!el) return renderAll();
  el.insertAdjacentHTML('afterend', renderObject(o));
  el.remove();
  renderOverlay();
  scheduleAutosave();
}
function setTransform(o) {
  const el = objLayer.querySelector(`[data-id="${o.id}"]`);
  if (el) el.setAttribute('transform', tf(o));
  renderOverlay();
}
function mpp() {
  const vb = svg.viewBox.baseVal, r = svg.getBoundingClientRect();
  if (!r.width || !r.height) return 0.05;
  return Math.max(vb.width / r.width, vb.height / r.height);
}
function localToWorld(o, p) {
  const a = (o.rotation || 0) * Math.PI / 180, s = o.scale || 1, x = p[0] * flipSign(o);
  return [o.x + s * (x * Math.cos(a) - p[1] * Math.sin(a)), o.y + s * (x * Math.sin(a) + p[1] * Math.cos(a))];
}
function renderOverlay() {
  overlay.innerHTML = '';
  const o = sel && find(sel);
  if (!o) return;
  const body = objLayer.querySelector(`[data-id="${o.id}"] > .body`);
  if (!body) return;
  let b;
  try { b = body.getBBox(); } catch { return; }
  const m = mpp(), pad = 6 * m / (o.scale || 1);
  const x0 = b.x - pad, y0 = b.y - pad, x1 = b.x + b.width + pad, y1 = b.y + b.height + pad;
  const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => localToWorld(o, p));
  const hs = 9 * m;
  let s = `<polygon points="${corners.map(c => c.join(',')).join(' ')}" fill="none" stroke="#c8102e" stroke-width="${1.5 * m}" stroke-dasharray="${6 * m} ${4 * m}" pointer-events="none"/>`;
  //if (!(showHandles && tool === 'select')) { overlay.innerHTML = s; return; }
  if (!showHandles) { overlay.innerHTML = s; return; }
  const topMid = localToWorld(o, [(x0 + x1) / 2, y0]);
  const a = (o.rotation || 0) * Math.PI / 180;
  const up = [Math.sin(a), -Math.cos(a)];
  const rh = [topMid[0] + up[0] * 26 * m, topMid[1] + up[1] * 26 * m];
  s += `<line x1="${topMid[0]}" y1="${topMid[1]}" x2="${rh[0]}" y2="${rh[1]}" stroke="#c8102e" stroke-width="${1.5 * m}" pointer-events="none"/>`;
  s += `<circle data-handle="rotate" cx="${rh[0]}" cy="${rh[1]}" r="${hs * 0.65}" fill="#ffffff" stroke="#c8102e" stroke-width="${2 * m}" style="cursor:grab"/>`;
  for (const c of corners) {
    s += `<rect data-handle="scale" x="${c[0] - hs / 2}" y="${c[1] - hs / 2}" width="${hs}" height="${hs}" fill="#ffffff" stroke="#c8102e" stroke-width="${2 * m}" style="cursor:nwse-resize"/>`;
  }
  overlay.innerHTML = s;
}
function renderDraft(o) { draftLayer.innerHTML = o ? renderObject(o) : ''; }

// Semi-transparent preview of the item that will be placed, following the cursor
function ghostObject(p) {
  if (!PLACE_TOOLS[tool]) return null;
  if (tool === 'border') {
    if (variants.border === 'single') return null; // single divider is drawn by dragging
    return borderVariant(variants.border, variants.border === 'rowV' ? [p[0], 0] : p, 'ghost');
  }
  return makeObject(tool, p, { id: 'ghost', x: p[0], y: p[1], rotation: 0, scale: 1 });
}
function renderGhost(p) {
  const o = p ? ghostObject(p) : null;
  draftLayer.innerHTML = o ? `<g opacity="0.55">${renderObject(o)}</g>` : '';
}
svg.addEventListener('pointerleave', () => { if (!drag) renderGhost(null); });

// ---------------- selection & tools ----------------
function select(id) {
  sel = id;
  renderOverlay();
  renderPanel();
}
function setTool(t) {
  const changed = t !== tool;
  if (!drag) draftLayer.innerHTML = '';
  requestAnimationFrame(renderOverlay);
  tool = t;
  if (isLineTool(t) && changed) { // apply the tool's default end only when switching tools (keeps a chosen "None")
    const def = LINE_KINDS.find(k => k.id === t).end;
    if (def === 'none') endCap = 'none';
    else if (endCap === 'none') endCap = 'arrow';
  }
  svg.classList.toggle('tool-draw', isLineTool(t) || !!DRAG_TOOLS[t] || (t === 'border' && variants.border === 'single'));
  svg.classList.toggle('tool-place', !!PLACE_TOOLS[t]);
  document.querySelectorAll('.tool-btn').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  document.querySelectorAll('[data-opt]').forEach(b => b.classList.toggle('on',
    (b.dataset.opt === 'draw' && b.dataset.value === drawMode) || (b.dataset.opt === 'end' && b.dataset.value === endCap)));
  $('#statusTool').textContent = toolLabel(t);
  translateDom(toolsEl);
}
function toolLabel(t) {
  if (t === 'select') return tr('Select / move');
  if (isLineTool(t)) return tr(LINE_KINDS.find(k => k.id === t).label) + tr(drawMode === 'free' ? ' (free hand)' : ' (straight)');
  if (t === 'playerRole') return tr('Player: ') + (variants.playerRole || tr('blank'));
  if (t === 'border') return tr({ single: 'Foam divider – drag to draw (click = 3 m)', rowV: 'Foam row 10 × 3 m, side to side – click to place', rowH: 'Foam row 10 × 3 m, horizontal – click to place' }[variants.border]);
  if (t === 'number') return tr('Number: ') + variants.number;
  return tr(PLACE_TOOLS[t]?.label || DRAG_TOOLS[t] || t);
}

// ---------------- tool sidebar ----------------
function iconSvg(o) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 4 4"><g class="icon-g"><g transform="rotate(${o.rotation || 0})">${objectBody(o)}</g></g></svg>`;
}
function fitIcon(s, min = 1.7) {
  const g = s.querySelector('.icon-g');
  if (!g) return;
  try {
    const b = g.getBBox();
    const size = Math.max(Math.max(b.width, b.height) * 1.25, min), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    s.setAttribute('viewBox', `${cx - size / 2} ${cy - size / 2} ${size} ${size}`);
  } catch { /* ignore */ }
}
function borderVariant(v, p, id, preview = false) {
  const base = { id, type: 'border', x: r3(p[0]), y: r3(p[1]), rotation: 0, scale: 1, thick: 0.4, len: 3 };
  if (v === 'single') return { ...base, segs: 1, color: preview ? '#1d2a3a' : '#000000' };
  const row = { ...base, segs: 10, color: FOAM_BLUE, color2: FOAM_YELLOW };
  if (preview) { row.segs = 4; row.len = 0.9; row.thick = 0.35; }
  if (v === 'rowV') return { ...row, y: preview ? 0 : 0 };
  return { ...row, rotation: 90 };
}
function previewObject(t) {
  if (t === 'border') return borderVariant(variants.border, [0, 0], 'icon-border', true);
  if (SHAPE_IDS.includes(t)) return { id: 'icon-' + t, type: 'shape', shape: t, w: 3, h: t === 'triangle' ? 2.6 : 2.2, color: '#1d2a3a', width: 2, fillMode: 'hatched', opacity: 0.3 };
  return makeObject(t, [0, 0], { id: 'icon-' + t, x: 0, y: 0, rotation: 0, scale: 1 }, true);
}
function buildTools() {
  const lineIcon = k => iconSvg({ id: 'icon-' + k.id, type: 'line', kind: k.id, end: k.end, points: [[-1.45, 0.75], [1.45, -0.75]], width: 2, color: '#1d2a3a' });
  const btn = (id, label, inner) => `<button type="button" class="tool-btn${FLY[id] ? ' has-fly' : ''}" data-tool="${id}" title="${esc(label)}" aria-label="${esc(label)}">${inner}</button>`;
  const obj = t => btn(t, PLACE_TOOLS[t]?.label || DRAG_TOOLS[t], iconSvg(previewObject(t)));
  let h = `<div class="group-title">Select</div><div class="tool-grid">` +
    btn('select', 'Select / move (V)', `<svg viewBox="0 0 24 24"><path d="M5 3 L19 12 L12 13.5 L9 20 Z" fill="#1d2a3a"/></svg>`) + `</div>`;
  h += `<div class="group-title">Skating</div><div class="tool-grid">` +
    LINE_KINDS.filter(k => ['skate', 'skatePuck', 'backward', 'backwardPuck', 'lateral'].includes(k.id)).map(k => btn(k.id, k.label, lineIcon(k))).join('') + `</div>`;
  h += `<div class="group-title">Puck movement &amp; lines</div><div class="tool-grid">` +
    LINE_KINDS.filter(k => ['pass', 'shot', 'plain', 'dashed'].includes(k.id)).map(k => btn(k.id, k.label, lineIcon(k))).join('') + `</div>`;
  h += `<div class="opt-row"><label>Draw</label><div class="mini-seg"><button type="button" data-opt="draw" data-value="free">Free hand</button><button type="button" data-opt="draw" data-value="straight">Straight</button></div></div>`;
  h += `<div class="opt-row"><label>End</label><div class="mini-seg"><button type="button" data-opt="end" data-value="arrow">Arrow</button><button type="button" data-opt="end" data-value="stop">Stop</button><button type="button" data-opt="end" data-value="none">None</button></div></div>`;
  h += `<div class="group-title">Players</div><div class="tool-grid">` +
    ['playerF', 'playerD', 'playerRole', 'playerX'].map(obj).join('') + `</div>`;
  h += `<div class="group-title">Equipment</div><div class="tool-grid">` +
    ['puck', 'pucks', 'tire', 'cone', 'net', 'goal', 'stick', 'handler', 'trainer', 'screen', 'bench', 'border'].map(obj).join('') + `</div>`;
  h += `<div class="group-title">Text, numbers &amp; areas</div><div class="tool-grid">` +
    btn('text', 'Text', `<span class="txt">Aa</span>`) + obj('number') + obj('step') +
    SHAPE_IDS.map(obj).join('') + `</div>`;
  toolsEl.innerHTML = h;
  toolsEl.querySelectorAll('.tool-btn svg').forEach(s => fitIcon(s));
  translateDom(toolsEl);
}
function refreshToolIcon(t) {
  const b = toolsEl.querySelector(`[data-tool="${t}"]`);
  if (!b) return;
  b.innerHTML = iconSvg(previewObject(t));
  fitIcon(b.querySelector('svg'));
}
toolsEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tool) {
    const t = b.dataset.tool;
    const wasActive = tool === t;
    setTool(t);
    if (FLY[t] && (wasActive || flyout.hidden)) toggleFlyout(b, t); else closeFlyout();
    return;
  }
  if (b.dataset.opt === 'draw') { drawMode = b.dataset.value; savePrefs(); setTool(isLineTool(tool) ? tool : 'skate'); }
  if (b.dataset.opt === 'end') {
    endCap = b.dataset.value; // affects new lines only; edit a selected line in the properties panel
    setTool(isLineTool(tool) ? tool : 'skate');
  }
});

// ---------------- flyout (variants) ----------------
function toggleFlyout(btn, t) {
  if (!flyout.hidden && flyout.dataset.tool === t) { closeFlyout(); return; }
  flyout.dataset.tool = t;
  flyout.innerHTML = FLY[t].map(v => {
    const o = t === 'playerRole' ? { id: 'fly', type: 'player', label: v, color: '#000000' }
      : t === 'border' ? borderVariant(v, [0, 0], 'fly-' + v, true)
      : { id: 'fly', type: 'number', label: v, color: '#000000' };
    const title = t === 'border' ? { single: 'Single divider (3 m, drag to draw)', rowV: '10 × 3 m side to side', rowH: '10 × 3 m horizontal' }[v] : (v || 'Blank');
    return `<button type="button" data-variant="${esc(v)}" class="${variants[t] === v ? 'on' : ''}" title="${esc(title)}" aria-label="${esc(title)}">${iconSvg(o)}</button>`;
  }).join('');
  flyout.hidden = false;
  translateDom(flyout);
  flyout.querySelectorAll('svg').forEach(s => fitIcon(s));
  const r = btn.getBoundingClientRect();
  const fr = flyout.getBoundingClientRect();
  const top = Math.min(r.top, window.innerHeight - fr.height - 8);
  flyout.style.left = (r.right + 6) + 'px';
  flyout.style.top = Math.max(8, top) + 'px';
}
function closeFlyout() { flyout.hidden = true; }
flyout.addEventListener('click', e => {
  const b = e.target.closest('[data-variant]');
  if (!b) return;
  const t = flyout.dataset.tool;
  variants[t] = b.dataset.variant;
  savePrefs();
  refreshToolIcon(t);
  setTool(t);
  closeFlyout();
});
document.addEventListener('pointerdown', e => {
  if (flyout.hidden) return;
  if (e.target.closest('#flyout') || e.target.closest('.tool-btn.has-fly')) return;
  closeFlyout();
}, true);

// ---------------- object factory ----------------
function nextLabel(prefix) {
  let max = 0;
  const re = new RegExp('^' + prefix + '(\\d+)$');
  for (const o of doc.objects) if (o.type === 'player') { const m = re.exec(o.label || ''); if (m) max = Math.max(max, +m[1]); }
  return prefix + (max + 1);
}
function nextStep() {
  let max = 0;
  for (const o of doc.objects) if (o.type === 'step') max = Math.max(max, parseInt(o.label, 10) || 0);
  return String(max + 1);
}
function makeObject(t, p, baseOverride, preview = false) {
  const base = baseOverride || { id: uid(), x: r3(p[0]), y: r3(p[1]), rotation: 0, scale: 1 };
  switch (t) {
    case 'playerF': return { ...base, type: 'player', label: preview ? 'F1' : nextLabel('F'), color: '#2a7fad' };
    case 'playerD': return { ...base, type: 'player', label: preview ? 'D1' : nextLabel('D'), color: '#d40000' };
    case 'playerX': return { ...base, type: 'player', label: preview ? 'X1' : nextLabel('X'), color: '#ffffff' };
    case 'playerRole': return { ...base, type: 'player', label: variants.playerRole, color: '#000000' };
    case 'playerC': return { ...base, type: 'player', label: 'C', color: '#000000' }; // kept for compatibility
    case 'playerG': return { ...base, type: 'player', label: 'G', color: '#0a8a0a' };
    case 'puck': return { ...base, type: 'puck', color: '#000000' };
    case 'pucks': return { ...base, type: 'pucks', color: '#000000' };
    case 'tire': return { ...base, type: 'tire', color: '#000000' };
    case 'cone': return { ...base, type: 'cone', color: '#ff6a13' };
    case 'net': return { ...base, type: 'net', color: '#d40000' };
    case 'goal': return { ...base, type: 'goal', color: '#d40000' };
    case 'stick': return { ...base, type: 'stick', color: '#000000' };
    case 'handler': return { ...base, type: 'handler', color: '#000000' };
    case 'bench': return { ...base, type: 'bench', color: '#c8955a' };
    case 'trainer': return { ...base, type: 'trainer', color: '#000000' };
    case 'screen': return { ...base, type: 'screen', color: '#000000' };
    case 'number': return { ...base, type: 'number', label: variants.number, color: '#000000' };
    case 'step': return { ...base, type: 'step', label: preview ? '1' : nextStep(), color: '#000000' };
    case 'text': return { ...base, type: 'text', text: 'Text', color: defaults.color };
  }
  return null;
}

// ---------------- pointer interaction ----------------
function toWorld(e) {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX; pt.y = e.clientY;
  const q = pt.matrixTransform(svg.getScreenCTM().inverse());
  return [q.x, q.y];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function snapAngle(start, p) {
  const d = dist(start, p), a = Math.atan2(p[1] - start[1], p[0] - start[0]);
  const s = Math.round(a / (Math.PI / 12)) * (Math.PI / 12);
  return [start[0] + Math.cos(s) * d, start[1] + Math.sin(s) * d];
}
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Array(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    let md = 0, mi = -1;
    const [ax, ay] = pts[i], [bx, by] = pts[j], L = Math.hypot(bx - ax, by - ay) || 1e-9;
    for (let k = i + 1; k < j; k++) {
      const d = Math.abs((bx - ax) * (ay - pts[k][1]) - (ax - pts[k][0]) * (by - ay)) / L;
      if (d > md) { md = d; mi = k; }
    }
    if (md > eps) { keep[mi] = true; stack.push([i, mi], [mi, j]); }
  }
  return pts.filter((_, k) => keep[k]);
}
// Free-hand cleanup: resample evenly, smooth a few passes (ends fixed), then keep only needed points
function smoothFreehand(raw) {
  if (raw.length < 3) return raw;
  const step = 0.2, pts = [raw[0]];
  let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    let a = raw[i - 1]; const b = raw[i]; let seg = dist(a, b);
    while (seg > 1e-9 && acc + seg >= step) {
      const t = (step - acc) / seg;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      pts.push(a); seg = dist(a, b); acc = 0;
    }
    acc += seg;
  }
  const last = raw[raw.length - 1];
  if (dist(pts[pts.length - 1], last) > 0.05) pts.push(last); else pts[pts.length - 1] = last;
  let cur = pts;
  for (let pass = 0; pass < 4; pass++) {
    cur = cur.map((p, i) => (i === 0 || i === cur.length - 1) ? p
      : [(cur[i - 1][0] + 2 * p[0] + cur[i + 1][0]) / 4, (cur[i - 1][1] + 2 * p[1] + cur[i + 1][1]) / 4]);
  }
  return simplify(cur, 0.1);
}
function draftLine(pts, smooth) {
  return { id: 'draft', type: 'line', kind: tool, end: endCap, smooth, points: pts, x: 0, y: 0, rotation: 0, scale: 1, color: defaults.color, width: defaults.width };
}

svg.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  closeFlyout();
  const p = toWorld(e);
  const h = e.target.closest('[data-handle]');
  const o = sel && find(sel);
  //if (h && o) {
  //if (h && o && showHandles && tool === 'select') {
  if (h && o && showHandles) {
    checkpoint();
    drag = { mode: h.dataset.handle, o, p0: p, s0: o.scale || 1, r0: o.rotation || 0, changed: false };
  } else if (isLineTool(tool)) {
    drag = { mode: 'draw', pts: [p], start: p };
    renderDraft(draftLine([p, p], false));
  } else if (DRAG_TOOLS[tool] || (tool === 'border' && variants.border === 'single')) {
    drag = { mode: 'dragcreate', start: p, cur: p, shift: false };
  } else if (PLACE_TOOLS[tool]) {
    const n = tool === 'border' ? borderVariant(variants.border, variants.border === 'rowV' ? [p[0], 0] : p, uid()) : makeObject(tool, p);
    checkpoint();
    doc.objects.push(n);
    renderAll();
    select(n.id);
    if (n.type === 'text') setTimeout(() => { const t = panel.querySelector('[data-prop="text"]'); if (t) { t.focus(); t.select(); } }, 0);
    return;
  } else {
    const g = e.target.closest('#objLayer [data-id]');
    if (g) {
      select(g.dataset.id);
      const so = find(sel);
      checkpoint();
      drag = { mode: 'move', o: so, p0: p, x0: so.x, y0: so.y, changed: false };
    } else {
      select(null);
    }
  }
  if (drag) svg.setPointerCapture(e.pointerId);
});

svg.addEventListener('pointermove', e => {
  const p = toWorld(e);
  $('#statusPos').textContent = `x ${p[0].toFixed(1)} m · y ${p[1].toFixed(1)} m`;
  //if (!drag) return;
  if (!drag) { renderGhost(p); return; }
  const o = drag.o;
  if (drag.mode === 'move') {
    o.x = r3(drag.x0 + p[0] - drag.p0[0]); o.y = r3(drag.y0 + p[1] - drag.p0[1]);
    drag.changed = true; setTransform(o);
  } else if (drag.mode === 'scale') {
    const c = [o.x, o.y], d0 = dist(drag.p0, c) || 0.01;
    o.scale = r3(Math.max(0.15, Math.min(10, drag.s0 * dist(p, c) / d0)));
    drag.changed = true; setTransform(o);
  } else if (drag.mode === 'rotate') {
    const c = [o.x, o.y];
    let r = drag.r0 + (Math.atan2(p[1] - c[1], p[0] - c[0]) - Math.atan2(drag.p0[1] - c[1], drag.p0[0] - c[0])) * 180 / Math.PI;
    if (e.shiftKey) r = Math.round(r / 15) * 15;
    r = ((r + 540) % 360) - 180;
    o.rotation = r3(r);
    drag.changed = true; setTransform(o);
  } else if (drag.mode === 'draw') {
    if (drawMode === 'straight') {
      drag.pts = [drag.start, e.shiftKey ? snapAngle(drag.start, p) : p];
    } else {
      const last = drag.pts[drag.pts.length - 1];
      if (dist(last, p) > 0.1) drag.pts.push(p);
    }
    renderDraft(draftLine(drag.pts.length > 1 ? drag.pts : [drag.start, p], false));
  } else if (drag.mode === 'dragcreate') {
    drag.cur = tool === 'border' && e.shiftKey ? snapAngle(drag.start, p) : p;
    renderDraft(dragCreateObject(drag.start, drag.cur, true));
  }
});

function dragCreateObject(a, b, isDraft) {
  const id = isDraft ? 'draft' : uid();
  if (tool === 'border') {
    const d = dist(a, b);
    if (d < 0.4) return { id, type: 'border', x: r3(a[0]), y: r3(a[1]), rotation: 0, scale: 1, len: 3, segs: 1, thick: 0.4, color: '#000000' };
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI - 90;
    return { id, type: 'border', x: r3((a[0] + b[0]) / 2), y: r3((a[1] + b[1]) / 2), rotation: r3(((ang + 540) % 360) - 180), scale: 1,
      len: r3(d), segs: 1, thick: 0.4, color: '#000000' };
  }
  let w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
  let c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (w < 0.4 && h < 0.4) { w = tool === 'triangle' ? 5 : 6; h = tool === 'triangle' ? 4.5 : 4; c = a; }
  return { id, type: 'shape', shape: tool, x: r3(c[0]), y: r3(c[1]), rotation: 0, scale: 1,
    w: r3(Math.max(0.4, w)), h: r3(Math.max(0.4, h)), color: defaults.color, width: defaults.width, fillMode: 'none', opacity: 0.25, dashed: false };
}

function endDrag(e) {
  if (!drag) return;
  const d = drag; drag = null;
  try { svg.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  if (d.mode === 'draw') {
    renderDraft(null);
    let pts = d.pts;
    //if (drawMode === 'free') pts = simplify(pts, 0.07);
    if (drawMode === 'free') pts = smoothFreehand(pts);   
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
    if (pts.length < 2 || L < 0.4) return;
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    const c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const o = { id: uid(), type: 'line', kind: tool, end: endCap, smooth: drawMode === 'free' && pts.length > 2,
      points: pts.map(q => [r3(q[0] - c[0]), r3(q[1] - c[1])]), x: r3(c[0]), y: r3(c[1]), rotation: 0, scale: 1,
      color: defaults.color, width: defaults.width };
    checkpoint();
    doc.objects.push(o);
    renderAll(); select(o.id);
  } else if (d.mode === 'dragcreate') {
    renderDraft(null);
    const o = dragCreateObject(d.start, d.cur, false);
    checkpoint();
    doc.objects.push(o);
    renderAll(); select(o.id);
  } else {
    if (!d.changed) { undoStack.pop(); return; }
    renderPanel(); scheduleAutosave();
  }
}
svg.addEventListener('pointerup', endDrag);
svg.addEventListener('pointercancel', endDrag);
svg.addEventListener('dblclick', e => {
  const g = e.target.closest('#objLayer [data-id]');
  if (!g) return;
  const o = find(g.dataset.id);
  if (!o) return;
  select(o.id);
  const f = panel.querySelector('[data-prop="text"], [data-prop="label"]');
  if (f) { f.focus(); f.select(); }
});
new ResizeObserver(() => renderOverlay()).observe(svg);

// ---------------- properties panel ----------------
const TYPE_NAMES = { trainer: 'Stickhandling trainer', screen: 'Pro screen', bench: 'Bench', handler: 'Stickhandling tool', line: 'Line', player: 'Player', puck: 'Puck', pucks: 'Pucks', tire: 'Tire', cone: 'Cone', net: 'Net', goal: 'Net', stick: 'Stick', border: 'Border', number: 'Number', step: 'Step', text: 'Text', shape: 'Area' };
function swatches(target, current) {
  return `<div class="swatches" data-colorfor="${target}">` +
    PALETTE.map(c => `<button type="button" class="swatch${c.toLowerCase() === (current || '').toLowerCase() ? ' on' : ''}" data-color="${c}" style="background:${c}" title="${c}" aria-label="Color ${c}"></button>`).join('') +
    `</div>`;
}
function range(prop, label, value, min, max, step, fmt) {
  return `<div class="field"><label>${label}<span data-out="${prop}">${fmt(value)}</span></label>` +
    `<input type="range" data-prop="${prop}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}"></div>`;
}
const fmtW = v => (+v).toFixed(1);
const fmtDeg = v => Math.round(v) + '°';
const fmtX = v => (+v).toFixed(2) + '×';
const fmtM = v => (+v).toFixed(1) + ' m';
const FMT = { segs: v => String(Math.round(v)), rotation: fmtDeg, scale: fmtX, width: fmtW, opacity: v => Math.round(v * 100) + '%', len: fmtM, thick: v => (+v).toFixed(2) + ' m' };

function roleOn(label, chip) {
  label = label || '';
  if (chip === 'X#') return /^X\d+$/.test(label);
  if (['F', 'D'].includes(chip)) return new RegExp('^' + chip + '\\d*$').test(label);
  return label === chip;
}

function renderPanel() {
  const o = sel && find(sel);
  if (!o) {
    panel.innerHTML = `<h3>New items</h3>
      <div class="field"><div class="lbl">Color for lines, text and areas</div>${swatches('default', defaults.color)}</div>
      ${range('defWidth', 'Line width', defaults.width, 1, 8, 0.5, fmtW)}
      <div class="field"><div class="lbl">Center ice logo <span id="logoState">${logoStateText()}</span></div>
        <div class="actions"><button type="button" data-action="logoPick">Choose image…</button><button type="button" data-action="logoClear">Use Timrå IK</button><button type="button" data-action="logoNone">No logo</button></div></div>
      ${range('logoOpacity', 'Logo opacity', logoOpacity, 0.05, 1, 0.05, v => Math.round(v * 100) + '%')}
      <p class="hint">Pick a tool on the left and draw on the rink. Click an item to select it, then drag to move, use the corner handles to scale and the round handle to rotate.</p>
      <p class="hint">Tools with a small corner mark (player, number) have variants – click the tool again to choose.</p>
      <p class="hint"><kbd>V</kbd> select · <kbd>Esc</kbd> cancel<br><kbd>Del</kbd> delete · <kbd>Ctrl</kbd>+<kbd>D</kbd> duplicate<br><kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>V</kbd> copy/paste<br><kbd>Arrows</kbd> nudge (<kbd>Shift</kbd> = 1 m)<br><kbd>R</kbd> rotate 15° · <kbd>Shift</kbd> snaps angles<br><kbd>G</kbd> grid on/off</p>`;
    translateDom(panel);
    return;
  }
  let h = `<h3>${TYPE_NAMES[o.type] || 'Item'} <span class="pill">${o.type === 'line' ? esc(LINE_KINDS.find(k => k.id === o.kind)?.label || '') : 'selected'}</span></h3>`;
  if (o.type === 'line') {
    h += `<div class="field"><label for="kindSel">Line type</label><select id="kindSel" data-prop="kind">${LINE_KINDS.map(k => `<option value="${k.id}"${k.id === o.kind ? ' selected' : ''}>${k.label}</option>`).join('')}</select></div>`;
    h += `<div class="field"><div class="lbl">End</div><div class="mini-seg">${['arrow', 'stop', 'none'].map(v => `<button type="button" data-set="end" data-value="${v}" class="${o.end === v ? 'on' : ''}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div></div>`;
  }
  if (o.type === 'player') {
    h += `<div class="field"><div class="lbl">Type</div><div class="chips">${ROLE_CHIPS.map(c => `<button type="button" class="chip${roleOn(o.label, c) ? ' on' : ''}" data-role="${c}" title="${{ '': 'Blank', 'X#': 'Opponent X1, X2…' }[c] || c}">${{ '': '–', 'X#': 'X1' }[c] || c}</button>`).join('')}</div></div>`;
  }
  if (o.type === 'number') {
    h += `<div class="field"><div class="lbl">Number</div><div class="chips">${FLY.number.map(c => `<button type="button" class="chip${o.label === c ? ' on' : ''}" data-set="label" data-value="${c}">${c}</button>`).join('')}</div></div>`;
  }
  if (o.type === 'player' || o.type === 'step' || o.type === 'number') {
    h += `<div class="field"><label for="lblIn">Label</label><input id="lblIn" type="text" maxlength="4" data-prop="label" value="${esc(o.label ?? '')}"></div>`;
  }
  if (o.type === 'text') {
    h += `<div class="field"><label for="txtIn">Text</label><textarea id="txtIn" rows="3" data-prop="text">${esc(o.text ?? '')}</textarea></div>`;
  }
  h += `<div class="field"><div class="lbl">Color</div>${swatches('object', o.color)}</div>`;
  if (o.type === 'line' || o.type === 'shape') h += range('width', 'Line width', o.width ?? 2, 1, 8, 0.5, fmtW);
  if (o.type === 'border') {
    h += range('segs', 'Pieces', o.segs ?? 1, 1, 20, 1, v => String(Math.round(v)));
    h += range('len', (o.segs || 1) > 1 ? 'Length per piece' : 'Length', o.len ?? 3, 0.5, 30, 0.1, fmtM);
    h += `<div class="field"><div class="lbl">Second color (every other piece)</div>${swatches('color2', o.color2 || '')}</div>`;
    h += range('thick', 'Thickness', o.thick ?? 0.4, 0.15, 1.2, 0.05, FMT.thick);
  }
  if (o.type === 'shape') {
    h += `<div class="field"><div class="lbl">Fill</div><div class="mini-seg">${['none', 'solid', 'hatched'].map(v => `<button type="button" data-set="fillMode" data-value="${v}" class="${o.fillMode === v ? 'on' : ''}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div></div>`;
    h += range('opacity', 'Fill opacity', o.opacity ?? 0.25, 0.05, 1, 0.05, FMT.opacity);
    h += `<div class="field"><div class="lbl">Outline</div><div class="mini-seg">${[['solid', false], ['dashed', true]].map(([l, v]) => `<button type="button" data-set="dashed" data-value="${v}" class="${!!o.dashed === v ? 'on' : ''}">${l[0].toUpperCase() + l.slice(1)}</button>`).join('')}</div></div>`;
  }
  h += range('rotation', 'Rotation', o.rotation || 0, -180, 180, 1, fmtDeg);
  h += range('scale', 'Scale', o.scale || 1, 0.2, 5, 0.05, fmtX);
  h += `<div class="actions">
      <button type="button" data-action="duplicate">Duplicate</button>
      <button type="button" data-action="reset">Reset rotate/scale</button>
      <button type="button" data-action="front">Bring to front</button>
      <button type="button" data-action="back">Send to back</button>
      ${FLIPPABLE.includes(o.type) ? '<button type="button" data-action="flip">Flip</button>' : ''}
      <button type="button" data-action="delete" class="danger">Delete</button>
    </div>`;
  panel.innerHTML = h;
  translateDom(panel);
}

panel.addEventListener('click', e => {
  const sw = e.target.closest('[data-color]');
  const o = sel && find(sel);
  if (sw) {
    const target = sw.closest('[data-colorfor]').dataset.colorfor;
    if (target === 'default') { defaults.color = sw.dataset.color; savePrefs(); }
    else if (o && target === 'color2') { editCheckpoint(o.id + 'color2'); o.color2 = sw.dataset.color; updateObj(o); }
    else if (o) { editCheckpoint(o.id + 'color'); o.color = sw.dataset.color; updateObj(o); }
    sw.parentElement.querySelectorAll('.swatch').forEach(x => x.classList.toggle('on', x === sw));
    return;
  }
  const role = e.target.closest('[data-role]');
  if (role && o) {
    checkpoint();
    const c = role.dataset.role;
    if (c === 'X#') o.label = roleOn(o.label, c) ? o.label : nextLabel('X');
    else o.label = ['F', 'D'].includes(c) ? (roleOn(o.label, c) ? o.label : nextLabel(c)) : c;
    updateObj(o); renderPanel();
    return;
  }
  const set = e.target.closest('[data-set]');
  if (set && o) {
    checkpoint();
    let v = set.dataset.value;
    if (v === 'true' || v === 'false') v = v === 'true';
    o[set.dataset.set] = v;
    updateObj(o); renderPanel();
    return;
  }
  const act = e.target.closest('[data-action]');
  if (act) doAction(act.dataset.action);
});
panel.addEventListener('input', e => {
  const el = e.target, prop = el.dataset.prop;
  if (!prop) return;
  const o = sel && find(sel);
  if (prop === 'logoOpacity') {
    logoOpacity = +el.value;
    panel.querySelector('[data-out="logoOpacity"]').textContent = Math.round(logoOpacity * 100) + '%';
    rinkLayer.querySelector('image')?.setAttribute('opacity', logoOpacity);
    savePrefs(); return;
  }
  if (prop === 'defWidth') { defaults.width = +el.value; panel.querySelector('[data-out="defWidth"]').textContent = fmtW(el.value); savePrefs(); return; }
  if (!o) return;
  editCheckpoint(o.id + prop);
  if (FMT[prop]) {
    o[prop] = +el.value;
    const out = panel.querySelector(`[data-out="${prop}"]`);
    if (out) out.textContent = FMT[prop](el.value);
    if (prop === 'rotation' || prop === 'scale') { setTransform(o); scheduleAutosave(); } else updateObj(o);
  } else if (prop === 'kind') {
    o.kind = el.value; updateObj(o); renderPanel();
  } else {
    o[prop] = el.value; updateObj(o);
    if (prop === 'label') panel.querySelectorAll('[data-role]').forEach(b => b.classList.toggle('on', roleOn(o.label, b.dataset.role)));
  }
});

function doAction(a) {
  if (a === 'logoPick') { $('#logoInput').click(); return; }
  if (a === 'logoNone') { localStorage.setItem(LOGO_KEY, 'none'); applyLogo(null); toast('Logo hidden'); return; }
  if (a === 'logoClear') { localStorage.removeItem(LOGO_KEY); applyLogo(DEFAULT_LOGO); toast('Timrå IK logo restored'); return; }
  const o = sel && find(sel);
  if (!o) return;
  if (a === 'delete') { checkpoint(); doc.objects = doc.objects.filter(x => x !== o); sel = null; renderAll(); renderPanel(); }
  if (a === 'duplicate') { duplicate(o); }
  if (a === 'reset') { checkpoint(); o.rotation = 0; o.scale = 1; setTransform(o); renderPanel(); }
  if (a === 'flip') { checkpoint(); o.flipX = !o.flipX; setTransform(o); scheduleAutosave(); }
  if (a === 'front') { checkpoint(); doc.objects = doc.objects.filter(x => x !== o).concat(o); renderAll(); }
  if (a === 'back') { checkpoint(); doc.objects = [o].concat(doc.objects.filter(x => x !== o)); renderAll(); }
}
function duplicate(o, offset = 0.8) {
  const c = JSON.parse(JSON.stringify(o));
  c.id = uid(); c.x = r3(c.x + offset); c.y = r3(c.y + offset);
  if (c.type === 'player' && /^[FDX]\d+$/.test(c.label || '')) c.label = nextLabel(c.label[0]);
  if (c.type === 'step') c.label = nextStep();
  checkpoint();
  doc.objects.push(c);
  renderAll(); select(c.id);
}

// ---------------- file format ----------------
function serialize() {
  doc.meta.title = $('#drillTitle').value;
  syncDesc();
  return JSON.stringify({
    app: APP_NAME, appVersion: APP_VERSION, schemaVersion: SCHEMA,
    meta: { ...doc.meta, modified: new Date().toISOString() },
    rink: doc.rink,
    steps: [{ id: 's1', name: 'Step 1', objects: doc.objects }],
  }, null, 2);
}
function migrate(d) {
  if (!d || typeof d !== 'object') throw new Error('Not a drill file');
  if (Array.isArray(d.objects) && !d.steps) d.steps = [{ id: 's1', objects: d.objects }]; // tolerant import
  if (!Array.isArray(d.steps)) throw new Error('Missing steps');
  if ((d.schemaVersion || 1) > SCHEMA) throw new Error('File was made with a newer version of the app');
  return d;
}
function sanitize(o) {
  const n = v => (typeof v === 'number' && isFinite(v) ? v : 0);
  const c = { ...o, id: o.id || uid(), x: n(o.x), y: n(o.y), rotation: n(o.rotation), scale: n(o.scale) || 1 };
  if (c.type === 'line') { c.points = (o.points || []).filter(p => Array.isArray(p) && p.length >= 2).map(p => [n(p[0]), n(p[1])]); if (!LINE_IDS.includes(c.kind)) c.kind = 'skate'; }
  return c;
}
function loadText(text, path) {
  const d = migrate(JSON.parse(text));
  doc = {
    meta: { title: '', description: '', ...(d.meta || {}) },
    rink: { standard: 'IIHF', view: 'full', ...(d.rink || {}) },
    objects: (d.steps[0].objects || []).map(sanitize).filter(o => o.type !== 'line' || o.points.length >= 2),
  };
  $('#drillTitle').value = doc.meta.title || '';
  setDescHtml(doc.meta.descriptionHtml ? doc.meta.descriptionHtml : textToHtml(doc.meta.description));
  filePath = path || null;
  undoStack.length = 0; redoStack.length = 0;
  sel = null;
  applyView(); renderAll(); renderPanel();
  dirty = false; updateFileLabel();
}
function fileBase() {
  const t = ($('#drillTitle').value || 'drill').trim().replace(/[\\/:*?"<>|]+/g, '').slice(0, 60);
  return t || 'drill';
}
function download(name, href) {
  const a = document.createElement('a');
  a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

  async function cmdSave(as = false) {
    const content = serialize();
    try {
      const result = await saveDrill({ path: filePath, as, content, name: fileBase() + '.drill' });
      if (result.cancelled) return;
      if (result.path) filePath = result.path;
      dirty = false; updateFileLabel(); scheduleAutosave(); toast('Drill saved');
    } catch (err) { toast(tr('Save failed: ') + err, true); }
  }
  async function cmdOpen() {
    if (dirty && !(await confirmModal('Open drill', 'You have unsaved changes. Discard them and open another drill?'))) return;
    try {
      const result = await openDrill($('#fileInput'));
      if (!result) return;
      loadText(result.content, result.path || null); toast('Drill opened');
    } catch (err) { toast(tr('Could not open: ') + err.message, true); }
  }
async function cmdNew() {
  if (dirty && !(await confirmModal('New drill', 'You have unsaved changes. Discard them and start a new drill?'))) return;
  const view = doc.rink.view;
  doc = newDoc(); doc.rink.view = view;
  $('#drillTitle').value = ''; setDescHtml('');
  filePath = null; sel = null; undoStack.length = 0; redoStack.length = 0;
  applyView(); renderAll(); renderPanel(); dirty = false; updateFileLabel();
}

// ---------------- PNG export ----------------
function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = word; } else line = test;
    }
    out.push(line);
  }
  return out;
}
async function cmdExport() {
  try {
    const vb = VIEWS[doc.rink.view];
    const W = 2400, RH = Math.round(W * vb[3] / vb[2]);
    const clone = svg.cloneNode(true);
    clone.querySelector('#overlayLayer')?.remove();
    clone.querySelector('#draftLayer')?.remove();
    clone.querySelector('#gridLayer')?.remove();
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', W); clone.setAttribute('height', RH);
    clone.removeAttribute('class'); clone.removeAttribute('style');
    const str = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
    await img.decode();

    const title = $('#drillTitle').value.trim() || 'Untitled drill';
    const descEl = $('#drillDesc');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const pad = 60, headH = 140;
    const hasDesc = !!htmlToText(descEl);
    const descH = hasDesc ? drawRich(ctx, descEl, pad + 4, 0, W - pad * 2 - 4, { draw: false }) + 60 : 20;
    canvas.width = W; canvas.height = headH + RH + descH;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1d2a3a'; ctx.fillRect(0, 0, W, headH - 10);
    ctx.fillStyle = '#c8102e'; ctx.fillRect(0, headH - 10, W, 10);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 60px "Segoe UI", Arial, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillText(title, pad, (headH - 10) / 2);
    ctx.font = 'italic 900 34px "Arial Black", Arial, sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#b9c4d0';
    ctx.fillText('DRILL MAKER', W - pad, (headH - 10) / 2);
    ctx.textAlign = 'left';
    ctx.drawImage(img, 0, headH, W, RH);
    if (hasDesc) drawRich(ctx, descEl, pad + 4, headH + RH + 30, W - pad * 2 - 4);
    const data = canvas.toDataURL('image/png');
      const result = await savePng(fileBase() + '.png', data);
      if (!result.cancelled) toast('PNG exported');
  } catch (err) { toast(tr('Export failed: ') + err, true); }
}

// ---------------- dirty, autosave, prefs ----------------
function markDirty() { dirty = true; updateFileLabel(); scheduleAutosave(); }
function updateFileLabel() {
  const name = filePath ? filePath.split(/[\\/]/).pop() : tr('Untitled drill');
  $('#fileLabel').textContent = (dirty ? '● ' : '') + name;
}
let autosaveTimer = null;
function flushAutosave() {
  clearTimeout(autosaveTimer);
  try { localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ filePath, dirty, content: serialize() })); } catch { /* ignore */ }
}
function scheduleAutosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(flushAutosave, 400);
}
window.addEventListener('beforeunload', flushAutosave);
window.addEventListener('pagehide', flushAutosave);
//function savePrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify({ defaults, drawMode, variants, logoOpacity, lang: uiLang })); } catch { /* ignore */ } }
function savePrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify({ defaults, drawMode, variants, logoOpacity, lang: uiLang, showHandles })); } catch { /* ignore */ } }
function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (p?.defaults) defaults = { ...defaults, ...p.defaults };
    if (p?.drawMode) drawMode = p.drawMode;
    if (typeof p?.logoOpacity === 'number') logoOpacity = Math.min(1, Math.max(0.05, p.logoOpacity));
    if (typeof p?.showHandles === 'boolean') showHandles = p.showHandles;
    if (p?.lang === 'sv') uiLang = 'sv';
    if (p?.variants) {
      if (FLY.playerRole.includes(p.variants.playerRole)) variants.playerRole = p.variants.playerRole;
      if (FLY.border.includes(p.variants.border)) variants.border = p.variants.border;
      if (FLY.number.includes(p.variants.number)) variants.number = p.variants.number;
    }
  } catch { /* ignore */ }
}

// ---------------- center ice logo ----------------
let currentLogo = null;
function logoStateText() {
  const v = localStorage.getItem(LOGO_KEY);
  return tr(v === 'none' ? 'No logo' : v ? 'Custom' : 'Timrå IK (built in)');
}
function applyLogo(url) {
  currentLogo = url || null;
  rinkLayer.innerHTML = rinkMarkup(currentLogo, logoOpacity);
  const st = document.getElementById('logoState');
  if (st) st.textContent = logoStateText();
}
// Read an image file, downscale to max 600 px and return a PNG data URL (keeps PNG export self-contained)
function blobToLogo(blob) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Not an image')); };
    img.src = url;
  });
}
$('#logoInput').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const url = await blobToLogo(f);
    try { localStorage.setItem(LOGO_KEY, url); } catch { toast('Logo too large to remember – shown for this session', true); }
    applyLogo(url); toast('Center ice logo updated');
  } catch (err) { toast(tr('Could not load logo: ') + err.message, true); }
});

// ---------------- toast & modal ----------------
let toastTimer = null;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = tr(msg); t.classList.toggle('err', err); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), err ? 4000 : 1800);
}
function confirmModal(title, text) {
  return new Promise(res => {
    const m = $('#modal');
    $('#modalTitle').textContent = tr(title); $('#modalText').textContent = tr(text);
    m.hidden = false; $('#modalOk').focus();
    const ok = $('#modalOk'), cancel = $('#modalCancel');
    const done = v => { m.hidden = true; ok.removeEventListener('click', yes); cancel.removeEventListener('click', no); res(v); };
    const yes = () => done(true), no = () => done(false);
    ok.addEventListener('click', yes); cancel.addEventListener('click', no);
  });
}

// ---------------- header, view, keyboard ----------------
document.querySelector('.top-actions').addEventListener('click', e => {
  const c = e.target.closest('[data-cmd]')?.dataset.cmd;
  if (c === 'new') cmdNew();
  if (c === 'open') cmdOpen();
  if (c === 'save') cmdSave(false);
  if (c === 'saveAs') cmdSave(true);
  if (c === 'export') cmdExport();
  if (c === 'undo') undo();
  if (c === 'redo') redo();
  if (c === 'grid') toggleGrid();
  if (c === 'handles') toggleHandles();
  if (c === 'about') openAbout();
});
$('#viewSeg').innerHTML = Object.entries(VIEW_LABELS).map(([k, l]) => `<button type="button" data-view="${k}">${l}</button>`).join('');
$('#viewSeg').addEventListener('click', e => {
  const v = e.target.closest('[data-view]')?.dataset.view;
  if (!v) return;
  doc.rink.view = v; applyView(); markDirty();
});
$('#drillTitle').addEventListener('input', () => { doc.meta.title = $('#drillTitle').value; markDirty(); });
// ---------------- description editor ----------------
const descEl = $('#drillDesc');
function setDescHtml(html) { descEl.innerHTML = sanitizeHtml(html); if (!htmlToText(descEl)) descEl.innerHTML = ''; }
function syncDesc() {
  const text = htmlToText(descEl);
  doc.meta.description = text;
  doc.meta.descriptionHtml = text ? sanitizeHtml(descEl.innerHTML) : '';
}
descEl.addEventListener('input', () => { if (!htmlToText(descEl) && !descEl.querySelector('li')) descEl.innerHTML = ''; markDirty(); updateRtState(); });
descEl.addEventListener('paste', e => {
  e.preventDefault();
  document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain'));
});
const rtBar = document.querySelector('.desc-toolbar');
rtBar.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); }); // keep the text selection
rtBar.addEventListener('click', e => {
  const b = e.target.closest('[data-rt]');
  if (!b) return;
  if (document.activeElement !== descEl) descEl.focus();
  document.execCommand(b.dataset.rt, false, null);
  markDirty(); updateRtState();
});
function updateRtState() {
  const inside = descEl.contains(document.getSelection()?.anchorNode || null);
  rtBar.querySelectorAll('[data-rt]').forEach(b => {
    const cmd = b.dataset.rt;
    let on = false;
    if (inside && cmd !== 'removeFormat') { try { on = document.queryCommandState(cmd); } catch { on = false; } }
    b.classList.toggle('on', on);
  });
}
document.addEventListener('selectionchange', updateRtState);

document.addEventListener('keydown', e => {
  if (!$('#modal').hidden) { if (e.key === 'Escape') $('#modalCancel').click(); if (e.key === 'Enter') $('#modalOk').click(); return; }
  if (!$('#about').hidden) { if (e.key === 'Escape' || e.key === 'Enter') closeAbout(); return; }
  if (!flyout.hidden && e.key === 'Escape') { closeFlyout(); return; }
  const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || !!document.activeElement?.isContentEditable;
  const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (ctrl && k === 's') { e.preventDefault(); cmdSave(e.shiftKey); return; }
  if (ctrl && k === 'o') { e.preventDefault(); cmdOpen(); return; }
  if (ctrl && k === 'n') { e.preventDefault(); cmdNew(); return; }
  if (ctrl && k === 'e') { e.preventDefault(); cmdExport(); return; }
  if (inField) { if (e.key === 'Escape') document.activeElement.blur(); return; }
  const o = sel && find(sel);
  if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (ctrl && k === 'y') { e.preventDefault(); redo(); return; }
  if (ctrl && k === 'd') { e.preventDefault(); if (o) duplicate(o); return; }
  if (ctrl && k === 'c') { if (o) clipboard = JSON.stringify(o); return; }
  if (ctrl && k === 'v') { if (clipboard) duplicate(JSON.parse(clipboard), 1); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { if (o) { e.preventDefault(); doAction('delete'); } return; }
  if (e.key === 'Escape') {
    if (drag && (drag.mode === 'draw' || drag.mode === 'dragcreate')) { drag = null; renderDraft(null); return; }
    if (tool !== 'select') setTool('select'); else select(null);
    return;
  }
  if (!ctrl && k === 'v') { setTool('select'); return; }
  if (!ctrl && k === 'g') { toggleGrid(); return; }
  if (!ctrl && k === 'h') { toggleHandles(); return; }
  if (o && k === 'r') { checkpoint(); o.rotation = ((o.rotation || 0) + (e.shiftKey ? -15 : 15) + 540) % 360 - 180; setTransform(o); renderPanel(); return; }
  if (o && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const st = e.shiftKey ? 1 : 0.1;
    editCheckpoint(o.id + 'nudge');
    if (e.key === 'ArrowLeft') o.x = r3(o.x - st);
    if (e.key === 'ArrowRight') o.x = r3(o.x + st);
    if (e.key === 'ArrowUp') o.y = r3(o.y - st);
    if (e.key === 'ArrowDown') o.y = r3(o.y + st);
    setTransform(o); scheduleAutosave();
  }
});

// ---------------- grid & about ----------------
const gridLayer = $('#gridLayer');
gridLayer.innerHTML = gridMarkup();
function toggleGrid(force) {
  const show = typeof force === 'boolean' ? force : gridLayer.getAttribute('display') === 'none';
  gridLayer.setAttribute('display', show ? 'inline' : 'none');
  $('#gridBtn').setAttribute('aria-pressed', String(show));
}
function toggleHandles(force) {
  showHandles = typeof force === 'boolean' ? force : !showHandles;
  $('#handlesBtn').setAttribute('aria-pressed', String(showHandles));
  renderOverlay(); savePrefs();
}
function openAbout() {
  $('#aboutVersion').textContent = APP_VERSION;
  $('#aboutYear').textContent = '2027';
  translateDom($('#about'));
  $('#about').hidden = false;
  $('#aboutClose').focus();
}
const closeAbout = () => { $('#about').hidden = true; };
$('#aboutClose').addEventListener('click', closeAbout);
$('#about').addEventListener('click', e => { if (e.target.id === 'about') closeAbout(); });

// ---------------- language ----------------
function applyLang(l) {
  uiLang = l === 'sv' ? 'sv' : 'en';
  setLang(uiLang);
  document.querySelectorAll('#langSeg button').forEach(b => b.classList.toggle('on', b.dataset.lang === uiLang));
  translateDom(document.querySelector('.topbar'));
  translateDom(document.querySelector('.drill-info'));
  translateDom(document.querySelector('.statusbar'));
  translateDom(document.querySelector('#modal .modal'));
  translateDom($('#about'));
  translateDom(document.querySelector('.layout'));
  buildTools(); setTool(tool); renderPanel(); updateFileLabel(); closeFlyout();
}
$('#langSeg').addEventListener('click', e => {
  const l = e.target.closest('[data-lang]')?.dataset.lang;
  if (!l) return;
  applyLang(l); savePrefs();
});

// ---------------- start ----------------
loadPrefs();
$('#handlesBtn').setAttribute('aria-pressed', String(showHandles));
// Built-in logo is compiled into the app (js/logo.js); a logo chosen in the app overrides it.
{ const v = localStorage.getItem(LOGO_KEY); applyLogo(v === 'none' ? null : v || DEFAULT_LOGO); }
setLang(uiLang);
buildTools();
setTool('select');
let restored = false;
try {
  const a = JSON.parse(localStorage.getItem(AUTOSAVE_KEY) || 'null');
  if (a?.content) {
    loadText(a.content, a.filePath);
    dirty = !!a.dirty; updateFileLabel();
    restored = doc.objects.length > 0;
  }
} catch { /* ignore broken autosave */ }
if (!restored && !doc.objects.length) { applyView(); renderAll(); }
renderPanel();
applyLang(uiLang);
if (restored) toast('Restored your last session');
window.__timra = { get doc() { return doc; }, serialize, loadText }; // handy for debugging
