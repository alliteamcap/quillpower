// Simple SVG bird avatars (placeholders). Children pick one for their profile.

export const AVATARS = [
  { id: 'robin',     name: 'Robin',     body: '#6f5d50', belly: '#d9733b', head: '#3f3631', beak: '#e0a526' },
  { id: 'bluejay',   name: 'Blue jay',  body: '#4a7fc1', belly: '#eef2f5', head: '#4a7fc1', beak: '#2f2b24', crest: true, collar: true },
  { id: 'cardinal',  name: 'Cardinal',  body: '#c8322b', belly: '#d84a3f', head: '#c8322b', beak: '#f08a2c', crest: true, mask: true },
  { id: 'owl',       name: 'Owl',       body: '#8a6a4a', belly: '#dcc6a2', head: '#8a6a4a', beak: '#4d4033', tufts: true, bigEyes: true },
  { id: 'puffin',    name: 'Puffin',    body: '#2b2b2b', belly: '#f7f3ea', head: '#2b2b2b', beak: '#e8622c', face: '#f7f3ea', bigBeak: true },
  { id: 'falcon',    name: 'Peregrine falcon', body: '#56677a', belly: '#ece4d4', head: '#2f3a46', beak: '#f2c230', face: '#ece4d4', wing: '#475766', bars: true, mustache: true, hooked: true },
  { id: 'penguin',   name: 'Penguin',   body: '#26282b', belly: '#f7f3ea', head: '#26282b', beak: '#3a3c40', wing: '#1b1c1e', face: '#f7f3ea', feet: '#e8622c', cheek: '#f2a53a' },
];

export function avatarById(id) {
  return AVATARS.find(a => a.id === id) || AVATARS[0];
}

/** Returns an SVG string for a bird avatar. */
export function birdSvg(id, { size = 64, title = '' } = {}) {
  const a = avatarById(id);
  const wing = a.wing || shade(a.body, -0.18);
  const parts = [];
  // tail
  parts.push(`<path d="M14 44 L3 52 L6 40 Z" fill="${shade(a.body, -0.25)}"/>`);
  // body and belly
  parts.push(`<ellipse cx="30" cy="40" rx="20" ry="15" fill="${a.body}"/>`);
  parts.push(`<ellipse cx="36" cy="45" rx="12" ry="9" fill="${a.belly}"/>`);
  if (a.bars) {
    parts.push(`<path d="M28 42 h14 M27 46 h16 M29 50 h12" stroke="${shade(a.body, -0.1)}" stroke-width="1.4" stroke-dasharray="2 2"/>`);
  }
  // wing
  parts.push(`<ellipse cx="24" cy="39" rx="11" ry="7" transform="rotate(-15 24 39)" fill="${wing}"/>`);
  // crest or tufts (behind head)
  if (a.crest) parts.push(`<path d="M36 14 L40 2 L46 13 Z" fill="${a.head}"/>`);
  if (a.tufts) parts.push(`<path d="M34 14 L35 4 L41 12 Z M50 12 L56 4 L56 15 Z" fill="${a.head}"/>`);
  // head
  parts.push(`<circle cx="45" cy="22" r="12" fill="${a.head}"/>`);
  if (a.face) parts.push(`<ellipse cx="48" cy="23" rx="8" ry="8" fill="${a.face}"/>`);
  if (a.cheek) parts.push(`<ellipse cx="44" cy="31" rx="7" ry="3.5" fill="${a.cheek}"/>`);
  if (a.cap) parts.push(`<path d="M35 18 A12 12 0 0 1 55 16 L46 19 Z" fill="#2b2b2b"/>`);
  if (a.collar) parts.push(`<path d="M36 30 Q46 36 56 28" stroke="#2b2b2b" stroke-width="2.5" fill="none"/>`);
  if (a.mask) parts.push(`<circle cx="54" cy="25" r="5" fill="#2b2b2b"/>`);
  if (a.mustache) {
    parts.push(`<path d="M36 18 A12 12 0 0 1 56 17 L54 22 L50 23 L48 31 L44 31 L45 23 Z" fill="${a.head}"/>`);
  }
  // beak
  if (a.bigBeak) parts.push(`<path d="M55 18 L64 24 L55 29 Z" fill="${a.beak}"/>`);
  else if (a.hooked) parts.push(`<path d="M56 20 L62 21 Q64 24 61 27 L60 24 L56 26 Z" fill="${a.beak}"/><path d="M61 22 Q63 25 60 27" stroke="#2f3a46" stroke-width="1" fill="none"/>`);
  else parts.push(`<path d="M56 21 L63 24 L56 27 Z" fill="${a.beak}"/>`);
  // eye
  if (a.bigEyes) {
    parts.push(`<circle cx="42" cy="21" r="4.5" fill="#fffaf0"/><circle cx="51" cy="21" r="4.5" fill="#fffaf0"/>`);
    parts.push(`<circle cx="42.5" cy="21.5" r="2.2" fill="#2b2b2b"/><circle cx="51.5" cy="21.5" r="2.2" fill="#2b2b2b"/>`);
  } else {
    parts.push(`<circle cx="49" cy="20" r="2.6" fill="#fffaf0"/><circle cx="49.6" cy="20.2" r="1.6" fill="#1f1d19"/>`);
  }
  // legs, or flat feet for a penguin
  if (a.feet) parts.push(`<ellipse cx="27" cy="57" rx="5" ry="2.5" fill="${a.feet}"/><ellipse cx="38" cy="57" rx="5" ry="2.5" fill="${a.feet}"/>`);
  else parts.push(`<path d="M28 54 L26 60 M36 54 L36 60" stroke="#6b5a40" stroke-width="2" stroke-linecap="round"/>`);
  const label = title ? `<title>${escapeXml(title)}</title>` : '';
  const role = title ? 'role="img"' : 'aria-hidden="true"';
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" ${role} xmlns="http://www.w3.org/2000/svg">${label}${parts.join('')}</svg>`;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = c => Math.max(0, Math.min(255, Math.round(c + (amt < 0 ? c : 255 - c) * amt)));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

function escapeXml(s) {
  return String(s).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
}
