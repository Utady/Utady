// Draws every image on the profile page. No dependencies.
//   node scripts/render.mjs art        writes assets/*.svg (hero, stack, buttons)
//   node scripts/render.mjs activity   writes dist/*.svg from the public contribution calendar
// Text is drawn as outlines, because an SVG inside <img> cannot load web fonts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);
const FONTS = JSON.parse(fs.readFileSync(path.join(HERE, 'glyphs.json'), 'utf8'));

const LIME = '#c9f158';
const INK = '#161c1a';
const BONE = '#e6e5dd';
const THEMES = {
  light: { bg: BONE, card: '#f1f0ea', ink: INK, muted: '#4f5551', grid: 'rgba(22,28,26,.09)', line: 'rgba(22,28,26,.16)', tiles: ['#161c1a', '#222a27', '#2c3532'], on: INK, off: 'rgba(22,28,26,.13)', block: INK, mark: LIME, unity: INK },
  dark: { bg: INK, card: '#1b2220', ink: BONE, muted: '#b6bdb6', grid: 'rgba(230,229,221,.06)', line: 'rgba(230,229,221,.16)', tiles: ['#2f3a36', '#36423d', '#3e4b45'], on: LIME, off: 'rgba(230,229,221,.15)', block: LIME, mark: INK, unity: BONE },
};

/* ---------- drawing helpers ---------- */
const n = (v) => +v.toFixed(2);

function measure(str, size, font = 'sans', track = 0) {
  const { g, k } = FONTS[font];
  let w = 0;
  for (let i = 0; i < str.length; i++) w += g[str[i]][0] + (k[str[i] + str[i + 1]] || 0) + track;
  return ((w - track) * size) / 1000;
}

function text(str, x, y, size, { font = 'sans', fill, anchor = 'start', track = 0 } = {}) {
  const { g, k } = FONTS[font];
  if (anchor !== 'start') x -= measure(str, size, font, track) * (anchor === 'end' ? 1 : 0.5);
  let pen = 0, out = '';
  for (let i = 0; i < str.length; i++) {
    const [adv, d] = g[str[i]];
    if (d) out += `<path transform="translate(${pen})" d="${d}"/>`;
    pen += adv + (k[str[i] + str[i + 1]] || 0) + track;
  }
  return `<g fill="${fill}" transform="translate(${n(x)} ${n(y)}) scale(${n(size) / 1000})">${out}</g>`;
}

const rect = (x, y, w, h, r, fill, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;

function icon(name, x, y, h, theme) {
  let svg = fs.readFileSync(path.join(HERE, `${name}.svg`), 'utf8').trim();
  const [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  const box = svg.match(/viewBox="([^"]+)"/)[1];
  svg = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
    .replace(/id="([^"]+)"/g, `id="${name}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${name}-$1)`)
    .replace(/xlink:href="#([^"]+)"/g, `href="#${name}-$1"`).replace(/\shref="#(?!${name}-)([^"]+)"/g, ` href="#${name}-$1"`)
    .replace(/\s*\n\s*/g, ' ');
  if (name === 'unity') svg = svg.replace('#222C37', theme.unity);
  return `<svg x="${x}" y="${y}" width="${n((h * vw) / vh)}" height="${h}" viewBox="${box}">${svg}</svg>`;
}

const doc = (w, h, label, style, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}">` +
  `<title>${label}</title><style>@media (prefers-reduced-motion:no-preference){${style}}</style>${body}</svg>\n`;

function save(dir, name, svg) {
  fs.mkdirSync(path.join(ROOT, dir), { recursive: true });
  fs.writeFileSync(path.join(ROOT, dir, name), svg);
  console.log(`${dir}/${name} ${(svg.length / 1024).toFixed(1)} KB`);
}

/* The player is the "U" block from the site logo. Origin: bottom centre. */
const player = (s, t) =>
  `<g class="px"><g class="py"><g class="ps"><g transform="scale(${s / 32})"><rect x="-16" y="-32" width="32" height="32" rx="8" fill="${t.block}"/>` +
  `<path d="M-5.5-23v8.5a5.5 5.5 0 0 0 11 0V-23" fill="none" stroke="${t.mark}" stroke-width="3.6" stroke-linecap="round"/></g></g></g></g>`;

/* CSS for a looping run over `stops` ({x, y}): one hop per stop, then a rest and a restart. */
function run(stops, { secs, from = 5, to = 72, air = 0.72, lift }) {
  const step = (to - from) / (stops.length - 1);
  const land = stops.map((_, i) => from + i * step);
  const last = stops[stops.length - 1], first = stops[0];
  let x = `0%{transform:translateX(${n(first.x)}px)}`, y = `0%{transform:translateY(${n(first.y)}px)}`;
  let s = '0%{transform:scale(0)}3%{transform:scale(1)}';
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1];
    const t1 = land[i + 1], t0 = t1 - step * air, mid = (t0 + t1) / 2;
    const top = Math.min(a.y, b.y, b.over ?? Infinity) - lift;
    x += `${n(t0)}%{transform:translateX(${n(a.x)}px);animation-timing-function:linear}${n(t1)}%{transform:translateX(${n(b.x)}px)}`;
    y += `${n(t0)}%{transform:translateY(${n(a.y)}px);animation-timing-function:cubic-bezier(.2,.7,.5,1)}` +
      `${n(mid)}%{transform:translateY(${n(top)}px);animation-timing-function:cubic-bezier(.5,0,.8,.3)}${n(t1)}%{transform:translateY(${n(b.y)}px)}`;
    s += `${n(t0 - step * 0.1)}%{transform:scale(1.1,.84)}${n(t0 + step * 0.08)}%{transform:scale(.92,1.1)}${n(t1 - step * 0.02)}%{transform:scale(1)}${n(t1 + step * 0.06)}%{transform:scale(1.16,.78)}${n(t1 + step * 0.16)}%{transform:scale(1)}`;
  }
  x += `96%,100%{transform:translateX(${n(last.x)}px)}`;
  y += `96%,100%{transform:translateY(${n(last.y)}px)}`;
  s += '93%{transform:scale(1)}96%,100%{transform:scale(0)}';
  const css = `@keyframes px{${x}}@keyframes py{${y}}@keyframes ps{${s}}` +
    `.px{animation:px ${secs}s infinite}.py{animation:py ${secs}s infinite}.ps{animation:ps ${secs}s infinite}`;
  // Without motion the player stands on the last stop.
  const rest = `<style>.px{transform:translateX(${n(last.x)}px)}.py{transform:translateY(${n(last.y)}px)}</style>`;
  return { css, land, rest };
}

/* ---------- hero ---------- */
function hero(t, narrow) {
  const T = 48;
  const cols = narrow ? 10 : 25, rows = narrow ? 13 : 9;
  const W = cols * T, H = rows * T, SECS = 9;
  const heights = narrow
    ? { 0: 1, 1: 1, 2: 2, 3: 2, 5: 3, 6: 3, 8: 4, 9: 4 }
    : { 13: 1, 14: 1, 15: 2, 16: 2, 17: 3, 19: 4, 20: 4, 22: 5, 23: 5, 24: 5 };
  const stopCols = narrow ? [0, 2, 3, 5, 6, 8] : [13, 14, 15, 17, 19, 20, 22];
  const flagCol = narrow ? 9 : 23;
  const topOf = (c) => H - heights[c] * T;
  const stops = stopCols.map((c) => ({ x: (c + 0.5) * T, y: topOf(c) }));
  const { css, land, rest } = run(stops, { secs: SECS, lift: 44 });
  let style = css, body = '';

  body += `<defs><clipPath id="r"><rect width="${W}" height="${H}" rx="20"/></clipPath>` +
    `<pattern id="g" width="${T}" height="${T}" patternUnits="userSpaceOnUse"><path d="M${T} 0H0V${T}" fill="none" stroke="${t.grid}" stroke-width="2"/></pattern></defs>`;
  body += `<g clip-path="url(#r)">${rect(0, 0, W, H, 0, t.bg)}${rect(0, 0, W, H, 0, 'url(#g)')}`;

  // Tiles that light up in the sky, as if someone is painting the grid.
  const sky = narrow ? [[1, 7], [4, 8], [7, 6], [3, 9], [9, 6]] : [[14, 5], [16, 2], [19, 1], [18, 6], [21, 5], [24, 1], [12, 7], [22, 0]];
  sky.forEach(([c, r], i) => { body += rect(c * T + 1, r * T + 1, T - 2, T - 2, 6, i % 3 === 1 ? LIME : t.ink, `opacity="0" class="a" style="animation-delay:${n(-i * 1.37)}s"`); });
  style += `@keyframes a{0%,56%,100%{opacity:0}18%,30%{opacity:.16}}.a{animation:a 7s ease-in-out infinite}`;

  // Ground.
  for (const [c, h] of Object.entries(heights)) for (let r = 0; r < h; r++) {
    body += rect(c * T + 1, H - (r + 1) * T + 1, T - 2, T - 2, 6, t.tiles[(c * 7 + r * 5) % 3]);
  }
  // Each landing paints its tile and takes its coin.
  stopCols.forEach((c, i) => {
    const at = land[i];
    body += rect(c * T + 1, topOf(c) + 1, T - 2, T - 2, 6, LIME, `class="t${i}"`);
    style += `@keyframes t${i}{0%,${n(at)}%{opacity:0}${n(at + 0.6)}%,93%{opacity:1}97%,100%{opacity:0}}.t${i}{animation:t${i} ${SECS}s infinite}`;
    if (i === 0) return;
    const cx = (c + 0.5) * T, cy = topOf(c) - 66;
    body += `<g transform="translate(${cx} ${cy})"><g class="c${i}"><circle r="10" fill="${LIME}" stroke="${t.ink === INK ? INK : 'none'}" stroke-width="3"/><path d="M0-4V4" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g></g>`;
    style += `@keyframes c${i}{0%,${n(at - 3)}%{transform:none;opacity:1}${n(at - 0.5)}%{transform:translateY(-20px) scale(1.25);opacity:0}96%{transform:scale(.2);opacity:0}100%{transform:none;opacity:1}}.c${i}{animation:c${i} ${SECS}s infinite}`;
  });
  // Flag goes up on arrival.
  const fx = narrow ? flagCol * T + 7 : (flagCol + 0.5) * T, fy = topOf(flagCol), up = land[land.length - 1];
  body += `<path d="M${fx} ${fy}V${fy - 118}" stroke="${t.ink}" stroke-width="5" stroke-linecap="round"/>` +
    `<g class="f"><path d="M${fx + 2} ${fy - 116}h34l-9 13 9 13h-34z" fill="${LIME}"${t.ink === INK ? ` stroke="${INK}" stroke-width="3" stroke-linejoin="round"` : ''}/></g>`;
  style += `@keyframes f{0%,${n(up)}%{transform:translateY(82px)}${n(up + 6)}%,93%{transform:none}98%,100%{transform:translateY(82px)}}.f{animation:f ${SECS}s cubic-bezier(.22,1,.36,1) infinite}`;
  body += rest + player(38, t);

  // Words.
  const X = narrow ? 28 : 56;
  const hud = 'PLAYER ONE · UNITY, KOTLIN, FLUTTER';
  body += `<circle class="d" cx="${X + 6}" cy="${narrow ? 50 : 76}" r="${narrow ? 5 : 6}" fill="${LIME}" stroke="${t.ink}" stroke-width="2"/>`;
  style += '@keyframes d{50%{opacity:.25}}.d{animation:d 1.6s ease-in-out infinite}';
  if (narrow) {
    body += text(hud, X + 22, 56, 16.5, { font: 'mono', fill: t.muted });
    body += text('Mohammad', X - 4, 140, 77, { fill: t.ink, track: -35 }) + text('Ehsani', X - 4, 217, 77, { fill: t.ink, track: -35 });
    body += text('Unity game and', X, 268, 26, { font: 'mid', fill: t.ink }) + text('mobile developer', X, 301, 26, { font: 'mid', fill: t.ink });
  } else {
    body += text(hud, X + 24, 83, 19, { font: 'mono', fill: t.muted });
    body += text('Mohammad', X - 6, 198, 112, { fill: t.ink, track: -35 }) + text('Ehsani', X - 6, 304, 112, { fill: t.ink, track: -35 });
    body += text('Unity game and mobile developer', X, 366, 30, { font: 'mid', fill: t.ink });
  }
  body += `</g><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="19" fill="none" stroke="${t.line}" stroke-width="2"/>`;
  return doc(W, H, 'Mohammad Ehsani, Unity game and mobile developer', style, body);
}

/* ---------- stack ---------- */
const STACK = [
  ['kotlin', 'Kotlin', 'Advanced', '3 years', 5],
  ['c-sharp', 'C#', 'Upper intermediate', 'Daily in Unity', 4],
  ['unity', 'Unity', 'Upper intermediate', '2 years', 4],
  ['flutter', 'Flutter', 'Advanced', '2 years', 5],
];
function stack(t, narrow) {
  const label = 'Kotlin: advanced, 3 years. C#: upper intermediate, used daily in Unity. Unity: upper intermediate, 2 years. Flutter: advanced, 2 years.';
  const W = narrow ? 480 : 1200, H = narrow ? 460 : 252;
  let body = '', style = '@keyframes m{from{opacity:0;transform:translateY(6px)}}.m{animation:m .5s cubic-bezier(.22,1,.36,1) both}';
  STACK.forEach(([ic, name, level, time, lv], i) => {
    const w = narrow ? 480 : 285, h = narrow ? 106 : 252;
    const x = narrow ? 0 : i * 305, y = narrow ? i * 118 : 0;
    body += rect(x + 1, y + 1, w - 2, h - 2, 16, t.card, `stroke="${t.line}" stroke-width="2"`);
    const mx = narrow ? x + 268 : x + 26, mw = narrow ? 186 : w - 52, my = narrow ? y + 28 : y + 168, mh = narrow ? 14 : 16;
    if (narrow) {
      body += icon(ic, x + 24, y + 32, 42, t) + text(name, x + 86, y + 48, 27, { fill: t.ink, track: -10 }) + text(time, x + 86, y + 77, 16, { font: 'mono', fill: t.muted });
      body += text(level, x + 454, y + 77, 16, { font: 'mono', fill: t.muted, anchor: 'end' });
    } else {
      body += icon(ic, x + 26, y + 26, 44, t) + text(name, x + 25, y + 114, 34, { fill: t.ink, track: -15 }) + text(level, x + 26, y + 145, 19, { font: 'mono', fill: t.muted });
      body += text(time, x + 26, y + 220, 19, { font: 'mono', fill: t.muted });
    }
    const seg = (mw - 5 * 5) / 6;
    for (let s = 0; s < 6; s++) body += rect(mx + s * (seg + 5), my, seg, mh, 4, s < lv ? t.on : t.off, s < lv ? `class="m" style="animation-delay:${n(0.25 + i * 0.12 + s * 0.08)}s"` : '');
  });
  return doc(W, H, label, style, body);
}

/* ---------- buttons ---------- */
function button(label, primary) {
  const w = Math.round(measure(label, 19, 'mid') + 48), t = primary ? { bg: LIME, fg: INK, line: 'rgba(22,28,26,.35)' } : { bg: INK, fg: BONE, line: 'rgba(230,229,221,.28)' };
  return doc(w, 50, label, '', rect(1, 1, w - 2, 48, 11, t.bg, `stroke="${t.line}" stroke-width="1.5"`) + text(label, 24, 32, 19, { font: 'mid', fill: t.fg }));
}

/* ---------- activity ---------- */
async function calendar() {
  const login = process.env.LOGIN || 'Utady', token = process.env.GITHUB_TOKEN;
  // Counts per day only. Repository names are never requested.
  const query = 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}';
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-readme' },
    body: JSON.stringify({ query, variables: { login } }),
  });
  const cal = (await res.json())?.data?.user?.contributionsCollection?.contributionCalendar;
  if (!cal) throw new Error(`No calendar in the response (HTTP ${res.status})`);
  return { total: cal.totalContributions, days: cal.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount })) };
}

function activity({ total, days }, narrow) {
  const t = { ...THEMES.dark };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const nice = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
  let streak = 0, cur = 0;
  for (const d of days) { cur = d.count ? cur + 1 : 0; streak = Math.max(streak, cur); }
  const active = days.filter((d) => d.count).length;
  const win = days.slice(-90);
  const max = Math.max(1, ...win.map((d) => d.count));
  const best = win.findIndex((d) => d.count === max);

  const W = narrow ? 480 : 1200, H = narrow ? 560 : 500;
  const L = narrow ? 28 : 44, R = W - (narrow ? 28 : 44), base = H - (narrow ? 76 : 80), plot = narrow ? 170 : 200;
  const pitch = (R - L) / win.length, bw = pitch - (narrow ? 1.4 : 2.4), tile = narrow ? 9 : 12;
  const hOf = (c) => (c ? Math.max(4, (c / max) * plot) : 0);
  const mono = { font: 'mono', fill: t.muted };
  let body = `<defs><pattern id="b" width="${W}" height="${tile}" patternUnits="userSpaceOnUse" y="${base % tile}">${rect(0, 2, W, tile - 2, 0, LIME)}</pattern></defs>`;
  body += rect(1, 1, W - 2, H - 2, 19, t.bg, `stroke="${t.line}" stroke-width="2"`);

  const stats = [[total.toLocaleString('en-US'), 'contributions in the last year'], [String(active), active === 1 ? 'active day' : 'active days'], [String(streak), 'days, longest streak']];
  if (narrow) {
    body += text(stats[0][0], L - 3, 98, 78, { fill: LIME, track: -30 }) + text(stats[0][1], L, 130, 17, mono);
    body += text(stats[1][0], L - 1, 196, 42, { fill: t.ink, track: -20 }) + text(stats[1][1], L, 222, 15.5, mono);
    body += text(stats[2][0], 230, 196, 42, { fill: t.ink, track: -20 }) + text(stats[2][1], 231, 222, 15.5, mono);
  } else {
    [L, 520, 850].forEach((x, i) => {
      body += text(stats[i][0], x - 4, 112, 84, { fill: i ? t.ink : LIME, track: -30 }) + text(stats[i][1], x, 146, 19, mono);
    });
  }

  // Ground line, month ticks, the busiest day.
  const fs2 = narrow ? 15 : 17;
  body += `<path d="M${L} ${base + 1}H${R}" stroke="${t.line}" stroke-width="2"/>`;
  let lastLabel = -Infinity;
  win.forEach((d, i) => {
    if (d.date.slice(8) !== '01') return;
    const x = L + i * pitch;
    if (x - lastLabel < 60 || x > R - 40) return;
    lastLabel = x;
    body += `<path d="M${n(x)} ${base + 1}v9" stroke="${t.muted}" stroke-width="2"/>` + text(MONTHS[+d.date.slice(5, 7) - 1], x + 6, base + 24, fs2, mono);
  });
  body += text('One bar per day, last 90 days', L, H - 22, fs2, mono);
  if (!narrow) body += text(`Updated ${nice(days[days.length - 1].date)}`, R, H - 22, fs2, { ...mono, anchor: 'end' });

  let bars = '';
  win.forEach((d, i) => {
    const h = hOf(d.count);
    if (h) bars += rect(L + i * pitch + (pitch - bw) / 2, base - h, bw, h, narrow ? 1 : 2, 'url(#b)', `class="u" style="animation-delay:${n(i * 0.012)}s"`);
  });
  body += bars;
  const bx = L + (best + 0.5) * pitch, peak = `${max} on ${nice(win[best].date)}`;
  // Beside the bar, so the player standing on it never covers the label.
  const left = bx > (L + R) / 2, off = narrow ? 28 : 36;
  body += text(peak, left ? bx - off : bx + off, base - plot - 6, fs2, { font: 'mono', fill: t.ink, anchor: left ? 'end' : 'start' });

  // The player runs the skyline.
  const size = narrow ? 24 : 30, count = narrow ? 11 : 16, reach = Math.ceil(size / 2 / pitch);
  const topAt = (a, b) => base - Math.max(0, ...win.slice(Math.max(0, a), b + 1).map((d) => hOf(d.count)));
  const x0 = L + size / 2, x1 = R - size / 2;
  let prev = 0;
  const stops = Array.from({ length: count }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / (count - 1), c = Math.floor((x - L) / pitch);
    const stop = { x, y: topAt(c - reach + 1, c + reach - 1), over: topAt(prev, c) };
    prev = c;
    return stop;
  });
  const { css, rest } = run(stops, { secs: 15, from: 6, to: 84, lift: narrow ? 14 : 20 });
  body += rest + player(size, t);
  const style = css + `@keyframes u{from{transform:scaleY(0)}}.u{transform-origin:0 ${base}px;animation:u .7s cubic-bezier(.22,1,.36,1) both}`;
  return doc(W, H, `${stats[0][0]} contributions in the last year, ${active} active days, longest streak ${streak} days. Busiest day in the last 90: ${peak}.`, style, body);
}

/* ---------- main ---------- */
const mode = process.argv[2];
if (mode === 'art') {
  for (const [name, t] of Object.entries(THEMES)) for (const narrow of [false, true]) {
    const suffix = `${narrow ? '-small' : ''}-${name}.svg`;
    save('assets', `hero${suffix}`, hero(t, narrow));
    save('assets', `stack${suffix}`, stack(t, narrow));
  }
  save('assets', 'button-site.svg', button('utady.ir', true));
  save('assets', 'button-email.svg', button('Email', false));
  save('assets', 'button-telegram.svg', button('Telegram', false));
} else if (mode === 'activity') {
  const data = await calendar();
  save('dist', 'activity.svg', activity(data, false));
  save('dist', 'activity-small.svg', activity(data, true));
} else {
  console.error('Usage: node scripts/render.mjs art|activity');
  process.exit(1);
}
