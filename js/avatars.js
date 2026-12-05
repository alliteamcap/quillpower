// Bird avatars, drawn as species-specific SVG (field-guide style placeholders).
// Each call gets unique gradient ids, so the same bird can appear twice on a page.

export const AVATARS = [
  { id: 'robin',    name: 'Robin' },
  { id: 'bluejay',  name: 'Blue jay' },
  { id: 'cardinal', name: 'Cardinal' },
  { id: 'owl',      name: 'Great horned owl' },
  { id: 'puffin',   name: 'Puffin' },
  { id: 'falcon',   name: 'Peregrine falcon' },
  { id: 'penguin',  name: 'Emperor penguin' },
  { id: 'booby',    name: 'Blue-footed booby' },
];

export function avatarById(id) {
  return AVATARS.find(a => a.id === id) || AVATARS[0];
}

let uid = 0;

/** Returns an SVG string for a bird avatar. */
export function birdSvg(id, { size = 64, title = '' } = {}) {
  const a = avatarById(id);
  const u = `qpa${++uid}`;
  const label = title ? `<title>${escapeXml(title)}</title>` : '';
  const role = title ? 'role="img"' : 'aria-hidden="true"';
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" ${role} xmlns="http://www.w3.org/2000/svg">${label}${DRAW[a.id](u)}</svg>`;
}

/* ---------- shared pieces ---------- */

const rad = (id, c1, c2, cx = 0.35, cy = 0.3) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.85"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>`;
const lin = (id, c1, c2) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`;

function eye(x, y, r, { iris = '#17130f', ring = null, ringR = 1.3 } = {}) {
  return (ring ? `<circle cx="${x}" cy="${y}" r="${r * ringR}" fill="${ring}"/>` : '')
    + `<circle cx="${x}" cy="${y}" r="${r}" fill="${iris}"/>`
    + `<circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${Math.max(0.5, r * 0.32)}" fill="#fff" opacity="0.9"/>`;
}

function branch(y = 84) {
  return `<path d="M2 ${y} C 30 ${y - 4}, 70 ${y - 5}, 98 ${y - 1}" stroke="#6b4f36" stroke-width="5" stroke-linecap="round" fill="none"/>`
    + `<path d="M74 ${y - 4} q7 -7 15 -8" stroke="#6b4f36" stroke-width="2.4" stroke-linecap="round" fill="none"/>`
    + `<ellipse cx="91" cy="${y - 13}" rx="5" ry="2.4" transform="rotate(-25 91 ${y - 13})" fill="#7a9a5b"/>`;
}

function rock(u) {
  return `<defs>${lin(u + 'rk', '#9a968f', '#5f5b55')}</defs>`
    + `<path d="M6 94 C 14 82, 34 79, 52 80 C 72 80, 88 84, 95 94 Z" fill="url(#${u}rk)"/>`;
}

function bars(x1, x2, yStart, yEnd, step, color, width = 0.9) {
  let d = '';
  for (let y = yStart; y <= yEnd; y += step) {
    const w = (x2 - x1) / 4;
    d += `M${x1} ${y} q${w / 2} 1.6 ${w} 0 q${w / 2} 1.6 ${w} 0 q${w / 2} 1.6 ${w} 0 q${w / 2} 1.6 ${w} 0 `;
  }
  return `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="round" opacity="0.75"/>`;
}

/* Perched songbird facing right (robin, blue jay, cardinal). */
const SONG = {
  tail: 'M34 64 L8 80 L12 86 L40 70 Z',
  body: 'M34 64 C 34 48, 50 40, 64 42 C 76 44, 78 56, 74 64 C 68 74, 50 78, 40 72 Z',
  breast: 'M66 44 C 78 46, 80 56, 75 65 C 70 73, 58 77, 48 74 C 58 68, 64 58, 66 44 Z',
  wing: 'M38 58 C 46 47, 60 47, 65 55 C 58 64, 46 68, 29 71 Z',
  feathers: 'M36 66 C 44 62, 52 60, 60 58 M33 69 C 42 66, 50 64, 57 62 M44 55 C 50 52, 56 52, 61 54',
  legs: '<path d="M54 75 L52 83 M60 74 L61 83" stroke="#7d6450" stroke-width="1.8" stroke-linecap="round"/>',
};

/* ---------- species ---------- */

const DRAW = {
  robin: u => `
    <defs>${rad(u + 'b', '#7c7269', '#4c443d')}${rad(u + 'r', '#e58a50', '#b04f1d', 0.4, 0.35)}</defs>
    ${branch()}
    <path d="${SONG.tail}" fill="#3d3732"/>
    <path d="${SONG.body}" fill="url(#${u}b)"/>
    <path d="${SONG.breast}" fill="url(#${u}r)"/>
    <ellipse cx="48" cy="73" rx="6" ry="2.6" fill="#f2ede4"/>
    <path d="${SONG.wing}" fill="#4a423b"/>
    <path d="${SONG.feathers}" stroke="#2c2622" stroke-width="1" fill="none" opacity="0.7"/>
    ${SONG.legs}
    <circle cx="70" cy="34" r="12" fill="#2d2925"/>
    <path d="M74 42 l1.5 3 M77 41 l1 3 M71 43 l1.5 2.6" stroke="#f2ede4" stroke-width="1" stroke-linecap="round"/>
    <path d="M70.3 29.4 a3.4 3.4 0 0 1 6 0 M70.3 32.8 a3.4 3.4 0 0 0 6 0" stroke="#f2ede4" stroke-width="1.3" fill="none"/>
    ${eye(73.3, 31.1, 2.1)}
    <path d="M80.5 32 L91 34.6 L80.5 37.2 Z" fill="#e8b41c"/>
    <path d="M86 33.4 L91 34.6 L86 35.6 Z" fill="#6b5620"/>`,

  bluejay: u => `
    <defs>${rad(u + 'b', '#6c9fdc', '#2f5f9c')}${rad(u + 'w', '#f5f7f8', '#cdd4da', 0.5, 0.3)}</defs>
    ${branch()}
    <path d="${SONG.tail}" fill="#3a6db0"/>
    <path d="M30 67 L33 72 M24 70.5 L27 75.5 M18 74 L21 79" stroke="#16202c" stroke-width="1.4"/>
    <path d="M8 80 L12 86 L14 84 L10 79 Z" fill="#f4f6f8"/>
    <path d="${SONG.body}" fill="url(#${u}b)"/>
    <path d="${SONG.breast}" fill="url(#${u}w)"/>
    <path d="${SONG.wing}" fill="#3f79c4"/>
    <path d="M41 61 L44 56 M46 59.5 L49 54 M51 58 L54 52.5 M56 57 L58.5 52" stroke="#16202c" stroke-width="1.6"/>
    <path d="M33 69 L40 67 M44 66 L50 64.5" stroke="#f4f6f8" stroke-width="2" stroke-linecap="round"/>
    ${SONG.legs}
    <path d="M60 28 C 56 15, 63 7, 71 11 C 67 15, 70 20, 76 24 Z" fill="#4c84c8"/>
    <circle cx="70" cy="34" r="12" fill="url(#${u}b)"/>
    <ellipse cx="75" cy="38" rx="7" ry="6" fill="#eef1f3"/>
    <path d="M62 40 C 67 48.5, 78 48.5, 82.5 39.5" stroke="#16202c" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <path d="M74.5 30.5 L81 33" stroke="#16202c" stroke-width="1.4"/>
    ${eye(73, 30.5, 2.1)}
    <path d="M80.5 32 L90 34.4 L80.5 36.8 Z" fill="#1c1c1c"/>`,

  cardinal: u => `
    <defs>${rad(u + 'b', '#e4504a', '#a3241f')}${rad(u + 'r', '#ee6a5a', '#c2332b', 0.4, 0.35)}</defs>
    ${branch()}
    <path d="${SONG.tail}" fill="#a3231e"/>
    <path d="${SONG.body}" fill="url(#${u}b)"/>
    <path d="${SONG.breast}" fill="url(#${u}r)"/>
    <path d="${SONG.wing}" fill="#9a211c"/>
    <path d="${SONG.feathers}" stroke="#6a1511" stroke-width="1" fill="none" opacity="0.7"/>
    ${SONG.legs}
    <path d="M60 30 C 55 13, 64 4, 72 13 C 68 17, 72 22, 77 25 Z" fill="#cf3530"/>
    <circle cx="70" cy="34" r="12" fill="url(#${u}b)"/>
    <path d="M72 28 C 76 27, 82 30, 84 33 L84 40 C 80 44.5, 74 44.5, 70 40.5 C 69 35, 70 31, 72 28 Z" fill="#1c1413"/>
    ${eye(74.5, 31.5, 1.9, { iris: '#060404' })}
    <path d="M80 30.5 C 86 31.5, 90 34, 92.5 36 C 88.5 38.2, 84.5 40, 80 40 Z" fill="#ef7d3c"/>
    <path d="M81 35.5 L92 36" stroke="#b8501f" stroke-width="0.9"/>`,

  owl: u => `
    <defs>${rad(u + 'b', '#987456', '#4f3824', 0.5, 0.3)}${lin(u + 'g', '#e2cda6', '#b4925f')}${rad(u + 'f', '#d39a5d', '#a86f3a', 0.5, 0.5)}</defs>
    ${branch(90)}
    <path d="M42 82 L50 95 L58 82 Z" fill="#4a3423"/>
    <ellipse cx="50" cy="62" rx="24" ry="26" fill="url(#${u}b)"/>
    <ellipse cx="50" cy="66" rx="15" ry="18.5" fill="url(#${u}g)"/>
    ${bars(36, 64, 55, 80, 4, '#4a3423')}
    <path d="M27 50 C 21 64, 26 80, 38 87 C 34 75, 32 62, 34 50 Z" fill="#5c412a"/>
    <path d="M73 50 C 79 64, 74 80, 62 87 C 66 75, 68 62, 66 50 Z" fill="#5c412a"/>
    <path d="M28 60 l3 1 M27 67 l3 1 M29 74 l3 1 M72 60 l-3 1 M73 67 l-3 1 M71 74 l-3 1" stroke="#d8c09a" stroke-width="1.2" stroke-linecap="round"/>
    <ellipse cx="50" cy="48.5" rx="9" ry="3.4" fill="#f2ead9"/>
    <path d="M33 25 L27 6 L41 19 Z M67 25 L73 6 L59 19 Z" fill="#4c3523"/>
    <ellipse cx="50" cy="34" rx="21" ry="17" fill="url(#${u}b)"/>
    <ellipse cx="41" cy="35" rx="10" ry="10" fill="url(#${u}f)" stroke="#3a281a" stroke-width="1.4"/>
    <ellipse cx="59" cy="35" rx="10" ry="10" fill="url(#${u}f)" stroke="#3a281a" stroke-width="1.4"/>
    <path d="M33 27 Q42 31 50 34 Q58 31 67 27" stroke="#f2ead9" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    ${eye(41, 35, 3.3, { ring: '#f2b632', ringR: 1.85 })}
    ${eye(59, 35, 3.3, { ring: '#f2b632', ringR: 1.85 })}
    <path d="M47.5 38.5 L52.5 38.5 L50 45 Z" fill="#33302c"/>
    <path d="M42 88 l-2 3 M44 88 l0 3.4 M46 88 l2 3 M54 88 l-2 3 M56 88 l0 3.4 M58 88 l2 3" stroke="#b89d6c" stroke-width="1.6" stroke-linecap="round"/>`,

  puffin: u => `
    <defs>${rad(u + 'k', '#444', '#111')}${lin(u + 'f', '#f4f2ee', '#c9c6c0')}</defs>
    ${rock(u)}
    <path d="M37 83 l-7 5 h12 Z M51 83 l-4 5 h12 Z" fill="#f07a2a"/>
    <path d="M30 70 C 26 50, 34 38, 50 38 C 62 38, 66 52, 64 66 C 62 80, 50 86, 40 84 C 34 82, 31 77, 30 70 Z" fill="url(#${u}k)"/>
    <path d="M50 44 C 62 46, 66 58, 63 70 C 60 80, 52 84.5, 44 83.5 C 52 72, 54 58, 50 44 Z" fill="#f6f3ec"/>
    <path d="M32 56 C 37 50, 44 52, 46 60 C 44 70, 38 76, 31 77 Z" fill="#1a1a1a"/>
    <circle cx="56" cy="30" r="12" fill="url(#${u}k)"/>
    <path d="M54 22 C 62 20, 68 24, 68 31 C 68 37, 63 41, 57 41 C 55 35, 53 28, 54 22 Z" fill="url(#${u}f)"/>
    <path d="M49 40 Q59 45 66.5 38" stroke="#141414" stroke-width="3" fill="none"/>
    <path d="M66 23 C 70 24, 72 26, 73 28 L73 38.5 C 71 39.5, 68 39.5, 66 38 Z" fill="#5d7c9b"/>
    <path d="M73 27.6 L73.6 38.6" stroke="#f2c230" stroke-width="1.6"/>
    <path d="M74 27 C 80 29, 84 31, 86.5 34 C 82.5 37, 78.5 38.4, 74 38.6 Z" fill="#e8552a"/>
    <path d="M77 29 C 78 32, 78 35, 77.4 38 M80.5 30.6 C 81.3 33, 81.2 35, 80.6 37.4" stroke="#f6a33a" stroke-width="0.9" fill="none"/>
    <path d="M60 25 l2.5 -2 l2 2" stroke="#3c4a57" stroke-width="1" fill="none"/>
    ${eye(62, 28, 1.7, { ring: '#d94a2a', ringR: 1.55 })}`,

  falcon: u => `
    <defs>${rad(u + 's', '#73859a', '#3c4855')}${rad(u + 'h', '#3e4856', '#1c232b')}${lin(u + 'c', '#f4ecdf', '#e3d6bf')}</defs>
    ${branch(86)}
    <path d="M42 78 L37 95 L48 95 L50 78 Z" fill="#46525f"/>
    <path d="M39 85 L48 85 M38.4 89 L48 89" stroke="#2a323b" stroke-width="1.2"/>
    <path d="M34 62 C 32 44, 42 36, 54 38 C 66 40, 68 56, 64 70 C 60 82, 46 86, 40 80 C 36 76, 35 70, 34 62 Z" fill="url(#${u}s)"/>
    <path d="M50 42 C 62 42, 67.5 54, 64.5 68 C 61.5 78, 52 82.5, 46 80.5 C 52 70, 54 56, 50 42 Z" fill="url(#${u}c)"/>
    ${bars(51, 64, 56, 78, 3.6, '#46525f', 1)}
    <path d="M34 50 C 29 62, 33 77, 44 90 C 46.5 78, 46.5 64, 44 52 Z" fill="#3a4652"/>
    <path d="M36 60 C 38 66, 40 72, 43 80 M39 56 C 41 62, 43 70, 44.5 78" stroke="#7d8c9c" stroke-width="0.9" fill="none" opacity="0.8"/>
    <circle cx="56" cy="28" r="12" fill="url(#${u}h)"/>
    <path d="M57 32 C 61 30, 67 32, 67 37 C 64 41.5, 58 41.5, 55.5 38.5 Z" fill="#f2eadc"/>
    <path d="M56 29 C 57.5 35, 56.5 40, 53 45 L58.5 45 C 60.5 39.5, 61.5 35, 60.5 30 Z" fill="#1c232b"/>
    ${eye(62, 26, 2.5, { ring: '#f2c230', ringR: 1.4 })}
    <path d="M66 25.2 L69.4 24.6 L69.4 30.2 L66 30.2 Z" fill="#f2c230"/>
    <path d="M69.2 24.6 C 73.6 24.6, 75.6 28, 74.4 31.4 L72.2 33.6 C 72.4 31.6, 71.4 30.4, 69.2 30.2 Z" fill="#363c44"/>
    <path d="M44 86 l-3 2.5 M46 86 l0 3 M48 86 l2.4 2.4 M54 85 l-2 2.6 M56 85 l0.4 3 M58 85 l2.4 2.2" stroke="#f2c230" stroke-width="1.8" stroke-linecap="round"/>`,

  penguin: u => `
    <defs>${rad(u + 'k', '#454a54', '#14161a', 0.4, 0.25)}${lin(u + 'w', '#fbe7a1', '#f7f4ee')}${lin(u + 'e', '#f39c2e', '#fde49a')}</defs>
    <ellipse cx="50" cy="92" rx="42" ry="6" fill="#dceaf3"/>
    <ellipse cx="44" cy="90" rx="6" ry="2.4" fill="#2a2a2c"/>
    <ellipse cx="56" cy="90" rx="6" ry="2.4" fill="#2a2a2c"/>
    <path d="M30 70 C 28 46, 36 30, 52 30 C 64 30, 70 46, 70 64 C 70 80, 62 90, 50 90 C 38 90, 31 82, 30 70 Z" fill="url(#${u}k)"/>
    <path d="M54 40 C 66 44, 68.5 60, 66.5 72 C 64.5 84, 58 89.4, 50 89.4 C 46 89.4, 46 80, 48 70 C 50 58, 50 46, 54 40 Z" fill="url(#${u}w)"/>
    <path d="M34 50 C 29 60, 29 72, 33.5 82 C 38.5 72, 40.5 60, 38.5 50 Z" fill="#0f1114"/>
    <ellipse cx="58" cy="24" rx="11" ry="10" fill="#14161a"/>
    <path d="M56.5 28 C 60 32, 62 37, 57.5 43 C 62.5 41, 66.5 36.5, 65.5 30 C 63 27.6, 60 27, 56.5 28 Z" fill="url(#${u}e)"/>
    <path d="M66 21.6 C 72 22.6, 78 25.6, 80.6 28 C 76 29.4, 70 29.2, 66 27.2 Z" fill="#1b1b1d"/>
    <path d="M68.6 26.8 C 72.4 27.8, 76.2 28.2, 79.4 28.1" stroke="#f08a3a" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    ${eye(61.4, 21.2, 1.5)}`,

  booby: u => `
    <defs>${rad(u + 'b', '#86705a', '#4b3c2d')}${lin(u + 'n', '#f2ebdf', '#d6c7ae')}</defs>
    ${rock(u)}
    <path d="M41 77 L38 84 M51 77 L53 84" stroke="#2c9ed2" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M29 87 C 31 81.5, 40 81, 45 86.5 Z M46 87 C 48 81.5, 57 81, 62 86.5 Z" fill="#33aee0"/>
    <path d="M32 86 L37 83.5 M36 86.5 L39.5 83.2 M49 86 L54 83.5 M53 86.5 L56.5 83.2" stroke="#1d7fae" stroke-width="0.9"/>
    <path d="M30 70 L18 84 L27 81 Z" fill="#3b2f24"/>
    <path d="M28 64 C 28 48, 38 40, 50 40 C 60 40, 64 52, 62 64 C 60 76, 50 80, 40 78 C 33 76, 29 71, 28 64 Z" fill="#f6f2ea"/>
    <path d="M28 64 C 26 52, 36 44, 47 46 C 44 56, 42 68, 46.5 78.4 C 36 78, 30 72, 28 64 Z" fill="url(#${u}b)"/>
    <path d="M32 56 q3 -2 6 0 M30.6 62 q3 -2 6 0 M36 60 q3 -2 6 0 M31.4 68 q3 -2 6 0 M37 66 q3 -2 6 0 M34 73 q3 -2 6 0" stroke="#e9dfcf" stroke-width="1" fill="none"/>
    <path d="M48 44 C 48 34, 52 24, 60 22 C 66 22, 68 28, 64 34 C 60 40, 58 46, 54 50 Z" fill="url(#${u}n)"/>
    <circle cx="62" cy="24" r="9" fill="url(#${u}n)"/>
    <path d="M56 22 l1 2 M58.5 19 l0.8 2 M55 28 l1.2 1.8 M52 33 l1.2 1.8 M53.6 38 l1.2 1.6 M59 30.4 l1 1.8" stroke="#a48f72" stroke-width="0.9" stroke-linecap="round"/>
    <path d="M68.4 21 C 76 22, 84 26, 88.5 30 C 82 30.4, 74 29.6, 68.4 28 Z" fill="#7f9cb2"/>
    <path d="M69 24.8 C 75 25.6, 82 27.6, 87.6 29.8" stroke="#5a7487" stroke-width="0.8" fill="none"/>
    ${eye(64.4, 22.4, 1.2, { ring: '#efd43a', ringR: 2.1 })}`,
};

function escapeXml(s) {
  return String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}
