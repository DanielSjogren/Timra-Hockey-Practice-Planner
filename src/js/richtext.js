// Drill description: small rich-text subset (bold, italic, underline, bullet and numbered lists).
// Stored as sanitized HTML (meta.descriptionHtml) plus plain text (meta.description) for compatibility.
const ALLOWED = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', UL: 'ul', OL: 'ol', LI: 'li', BR: 'br', P: 'div', DIV: 'div' };

export function sanitizeHtml(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html || '');
  const out = document.createElement('div');
  const copy = (src, dst) => {
    for (const n of src.childNodes) {
      if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue)); continue; }
      if (n.nodeType !== 1) continue;
      const tag = ALLOWED[n.tagName];
      if (!tag) { copy(n, dst); continue; } // unknown tag: keep its text
      const el = document.createElement(tag);
      dst.appendChild(el);
      if (tag !== 'br') copy(n, el);
    }
  };
  copy(tpl.content, out);
  return out.innerHTML;
}

export function textToHtml(text) {
  const d = document.createElement('div');
  d.textContent = String(text || '');
  return d.innerHTML.replace(/\n/g, '<br>');
}

// Plain text version (lists get "• " / "1. " prefixes)
export function htmlToText(root) {
  return blocksOf(root).map(b => (b.marker ? b.marker + ' ' : '') + b.runs.map(r => r.text).join('')).join('\n').trim();
}

// Flatten the editor DOM into blocks: { indent, marker, runs: [{ text, b, i, u }] }
export function blocksOf(root) {
  const blocks = [];
  let cur = null;
  const newBlock = (indent = 0, marker = '') => { cur = { indent, marker, runs: [] }; blocks.push(cur); return cur; };
  const walk = (node, st, indent) => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) {
        const t = n.nodeValue.replace(/\s+/g, ' ');
        if (!t) continue;
        if (!cur) newBlock(indent);
        cur.runs.push({ text: t, ...st });
        continue;
      }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (tag === 'BR') { newBlock(cur ? cur.indent : indent); continue; }
      if (tag === 'B' || tag === 'STRONG') { walk(n, { ...st, b: true }, indent); continue; }
      if (tag === 'I' || tag === 'EM') { walk(n, { ...st, i: true }, indent); continue; }
      if (tag === 'U') { walk(n, { ...st, u: true }, indent); continue; }
      if (tag === 'UL' || tag === 'OL') {
        let k = 0;
        for (const li of n.children) {
          if (li.tagName !== 'LI') continue;
          k++;
          newBlock(indent + 1, tag === 'OL' ? k + '.' : '•');
          walk(li, st, indent + 1);
        }
        cur = null;
        continue;
      }
      if (tag === 'DIV' || tag === 'P' || tag === 'LI') {
        if (cur && cur.runs.length) newBlock(indent);
        else if (!cur) newBlock(indent);
        walk(n, st, indent);
        cur = null;
        continue;
      }
      walk(n, st, indent);
    }
  };
  walk(root, { b: false, i: false, u: false }, 0);
  // trim empty blocks at start/end and collapse runs of empty lines
  const res = [];
  for (const b of blocks) {
    b.runs = b.runs.filter(r => r.text.length);
    const empty = !b.runs.some(r => r.text.trim()) && !b.marker;
    if (empty && (!res.length || res[res.length - 1].empty)) continue;
    res.push({ ...b, empty });
  }
  while (res.length && res[res.length - 1].empty) res.pop();
  return res;
}

// Canvas layout + drawing for PNG export. Returns total height; draws if draw=true.
export function drawRich(ctx, root, x0, y0, maxW, { size = 36, lineH = 50, color = '#1d2a3a', family = '"Segoe UI", Arial, sans-serif', draw = true } = {}) {
  const blocks = blocksOf(root);
  const font = r => `${r.i ? 'italic ' : ''}${r.b ? 'bold ' : ''}${size}px ${family}`;
  const indentW = 56;
  let y = y0;
  ctx.textBaseline = 'top';
  for (const b of blocks) {
    const left = x0 + b.indent * indentW;
    const width = maxW - b.indent * indentW;
    if (draw && b.marker) {
      ctx.font = `${size}px ${family}`; ctx.fillStyle = color; ctx.textAlign = 'right';
      ctx.fillText(b.marker, left - 12, y); ctx.textAlign = 'left';
    }
    let x = left;
    const tokens = [];
    for (const r of b.runs) for (const tk of r.text.split(/(\s+)/)) if (tk) tokens.push({ ...r, text: tk });
    let lineStart = true;
    for (const tk of tokens) {
      const isSpace = /^\s+$/.test(tk.text);
      if (isSpace && lineStart) continue;
      ctx.font = font(tk);
      const w = ctx.measureText(tk.text).width;
      if (!isSpace && x + w > left + width && !lineStart) { y += lineH; x = left; }
      if (isSpace && x + w > left + width) { y += lineH; x = left; lineStart = true; continue; }
      if (draw) {
        ctx.fillStyle = color; ctx.fillText(tk.text, x, y);
        if (tk.u) ctx.fillRect(x, y + size * 1.05, w, Math.max(2, size / 14));
      }
      x += w; lineStart = false;
    }
    y += lineH;
  }
  return y - y0;
}
