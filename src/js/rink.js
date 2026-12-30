// Rink geometry in meters. Origin = center ice, x to the right, y down.
// IIHF-style 60 x 30 m. Adjust values here if you want other markings.
export const RINK = {
  L: 60, W: 30, R: 8.5,
  goalX: 26,      // goal line, 4 m from end boards
  blueX: 7.3,     // blue line center (SHL: 18.86 m from goal line)
  dotX: 20,       // end-zone faceoff dots
  dotY: 7,
  ndotX: 5.7,     // neutral-zone dots (1.5 m inside the blue line)
  circleR: 4.5,
  creaseR: 1.8,
  trapGoal: 3.4,  // half-width of the lines behind the goal at the goal line
  trapBoard: 5.0, // ... and at the end boards
  refR: 3,        // referee crease radius
};

// viewBox per rink view [x, y, w, h]
export const VIEWS = {
  full:  [-30.6, -15.6, 61.2, 31.2],
  halfL: [-30.6, -15.6, 31.8, 31.2],
  halfR: [-1.2, -15.6, 31.8, 31.2],
  zoneL: [-30.6, -15.6, 23.2, 31.2],
  zoneR: [7.4, -15.6, 23.2, 31.2],
  middle: [-22.6, -15.6, 45.2, 31.2], // neutral zone incl. the end-zone dots area
};

export const VIEW_LABELS = { full: 'Full', halfL: 'Half L', halfR: 'Half R', zoneL: 'Zone L', zoneR: 'Zone R', middle: 'Middle' };

export const RINK_COLORS = {
  ice: '#ffffff', red: '#d3a1a9', blue: '#a7b3bd', board: '#1d2a3a', crease: '#dcf0f8', logo: '#9aa6b2',
};

// Faceoff dot as in the SHL drawing: ring with a filled center band
function faceDot(cx, cy, C) {
  return `<circle cx="${cx}" cy="${cy}" r="0.3" fill="#ffffff" stroke="${C.red}" stroke-width="0.06"/>` +
    `<rect x="${cx - 0.11}" y="${cy - 0.25}" width="0.22" height="0.5" rx="0.1" fill="${C.red}"/>`;
}

// Placement grid: 1 m lines, stronger every 5 m, clipped to the rink. Not included in exports.
export function gridMarkup() {
  let s = `<g clip-path="url(#rinkClip)" fill="none" stroke="#1d2a3a">`;
  for (let x = -30; x <= 30; x++) {
    const major = x % 5 === 0;
    s += `<line x1="${x}" y1="-15" x2="${x}" y2="15" stroke-width="${major ? 0.05 : 0.03}" stroke-opacity="${major ? 0.22 : 0.1}"/>`;
  }
  for (let y = -15; y <= 15; y++) {
    const major = y % 5 === 0;
    s += `<line x1="-30" y1="${y}" x2="30" y2="${y}" stroke-width="${major ? 0.05 : 0.03}" stroke-opacity="${major ? 0.22 : 0.1}"/>`;
  }
  return s + `</g>`;
}

export function rinkMarkup(logoUrl = null, logoOpacity = 0.3, logoText = 'TIMRÅ') {
  const { goalX, blueX, dotX, dotY, ndotX, circleR, creaseR, trapGoal, trapBoard, refR } = RINK;
  const C = RINK_COLORS;
  const outline = 'M -21.5 -15 H 21.5 A 8.5 8.5 0 0 1 30 -6.5 V 6.5 A 8.5 8.5 0 0 1 21.5 15 H -21.5 A 8.5 8.5 0 0 1 -30 6.5 V -6.5 A 8.5 8.5 0 0 1 -21.5 -15 Z';
  const thin = 0.08;
  let s = `<defs><clipPath id="rinkClip"><path d="${outline}"/></clipPath></defs>`;
  s += `<path d="${outline}" fill="${C.ice}"/>`;
  s += `<g clip-path="url(#rinkClip)">`;

  for (const side of [-1, 1]) {
    const gx = side * goalX;
    // goal line
    s += `<line x1="${gx}" y1="-15" x2="${gx}" y2="15" stroke="${C.red}" stroke-width="${thin}"/>`;
    // lines behind the goal (trapezoid) from goal line to end boards
    for (const sy of [-1, 1]) {
      s += `<line x1="${gx}" y1="${sy * trapGoal}" x2="${side * 30.5}" y2="${sy * trapBoard}" stroke="${C.red}" stroke-width="${thin}"/>`;
    }
    // crease (bulges toward center ice)
    const sweep = side < 0 ? 1 : 0;
    s += `<path d="M ${gx} ${-creaseR} A ${creaseR} ${creaseR} 0 0 ${sweep} ${gx} ${creaseR} Z" fill="${C.crease}" stroke="${C.red}" stroke-width="0.06"/>`;
    // blue line
    s += `<rect x="${side * blueX - 0.15}" y="-15" width="0.3" height="30" fill="${C.blue}"/>`;
    // end-zone circles
    for (const sy of [-1, 1]) {
      const cx = side * dotX, cy = sy * dotY;
      s += `<circle cx="${cx}" cy="${cy}" r="${circleR}" fill="none" stroke="${C.red}" stroke-width="${thin}"/>`;
      const hx = 0.85, hy = Math.sqrt(circleR * circleR - hx * hx);
      for (const dx of [-hx, hx]) for (const dy of [-1, 1]) {
        s += `<line x1="${cx + dx}" y1="${cy + dy * hy}" x2="${cx + dx}" y2="${cy + dy * (hy + 0.6)}" stroke="${C.red}" stroke-width="${thin}"/>`;
      }
      // L marks: horizontal arm 1.2 m, vertical arm 0.9 m, inner corner 0.6 m / 0.23 m from the dot
      for (const qx of [-1, 1]) for (const qy of [-1, 1]) {
        const ix = cx + qx * 0.6, iy = cy + qy * 0.23;
        s += `<path d="M ${ix + qx * 1.2} ${iy} H ${ix} V ${iy + qy * 0.9}" fill="none" stroke="${C.red}" stroke-width="${thin}"/>`;
      }
      s += faceDot(cx, cy, C);
      // neutral zone dots
      s += faceDot(side * ndotX, cy, C);
    }
  }
  // center line, center circle (blue as in the SHL drawing), referee crease, center dot
  s += `<rect x="-0.15" y="-15" width="0.3" height="30" fill="${C.red}"/>`;
  s += `<path d="M ${-refR} 15 A ${refR} ${refR} 0 0 1 ${refR} 15" fill="none" stroke="${C.red}" stroke-width="${thin}"/>`;
  s += `<circle cx="0" cy="0" r="${circleR}" fill="${logoUrl ? C.ice : 'none'}" stroke="${C.blue}" stroke-width="${thin}"/>`;
  if (logoUrl) s += `<image href="${logoUrl}" x="-3.2" y="-3.2" width="6.4" height="6.4" preserveAspectRatio="xMidYMid meet" opacity="${logoOpacity}"/>`;
  else s += `<circle cx="0" cy="0" r="0.15" fill="${C.blue}"/>`; // no logo: center line runs through, center dot
  s += `</g>`;
  s += `<path d="${outline}" fill="none" stroke="${C.board}" stroke-width="0.35"/>`;
  return s;
}
