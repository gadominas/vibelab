#!/usr/bin/env node
// VibeLab build: content/ + site/ → dist/. Zero dependencies, deterministic (same input, same bytes).
//   node tools/build.mjs
// Spec: docs/SITE-SPEC.md. Look: docs/DESIGN.md. It never reads the app clones; content/ is the truth.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { isHex, deepen, onAccent, contrast } from '../site/lib/color.mjs';
import { renderPng } from '../site/lib/png.mjs';
import { home } from '../site/pages/home.mjs';
import { notFound } from '../site/pages/notfound.mjs';
import { paletteSvg } from '../site/pages/partials.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const CONTENT = path.join(ROOT, 'content');
const SITE = path.join(ROOT, 'site');
const SURFACE_LIGHT = '#FFFFFF';
const SURFACE_DARK = '#171D1B';
const PAPER = '#F4F5F2';

const problems = [];
const fail = (msg) => problems.push(msg);
const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

// ---------- data ----------

const site = readJSON(path.join(SITE, 'site.json'));
const catalog = readJSON(path.join(CONTENT, 'catalog.json'));
const releases = readJSON(path.join(CONTENT, 'releases.json'));
const blueprints = readJSON(path.join(CONTENT, 'blueprints.json'));
const registry = readJSON(path.join(ROOT, 'catalog/apps.json'));

function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('latin1', 1, 4) !== 'PNG') return [1280, 640];
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

// The colour of a PNG's top-left pixel: the banner's ground, so a banner shown whole sits on its own colour.
// (For the first pixel of the first row every PNG filter leaves the raw value.)
function pngCorner(file) {
  const b = fs.readFileSync(file);
  if (b.toString('latin1', 1, 4) !== 'PNG') return '#0E1116';
  const colorType = b[25];
  let p = 8, idat = [], pal = null;
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8);
    if (type === 'IDAT') idat.push(b.subarray(p + 8, p + 8 + len));
    if (type === 'PLTE') pal = b.subarray(p + 8, p + 8 + len);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const rgb = colorType === 3 ? [...pal.subarray(raw[1] * 3, raw[1] * 3 + 3)] : [raw[1], raw[2], raw[3]];
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Listed apps only, in catalog order: never a listing of content/apps/, which also holds unlisted ones.
const apps = catalog.apps.map((id) => {
  const a = readJSON(path.join(CONTENT, 'apps', `${id}.json`));
  if (a.status !== 'listed') fail(`${id}: in catalog.json but not listed; run sync`);
  if (!isHex(a.accent)) fail(`${id}: accent "${a.accent}" is not #RRGGBB`);
  const deepLight = deepen(a.accent, SURFACE_LIGHT);
  const deepDark = deepen(a.accent, SURFACE_DARK);
  if (contrast(deepLight, SURFACE_LIGHT) < 4.5) fail(`${id}: --accent-deep-light misses 4.5:1`);
  if (contrast(deepDark, SURFACE_DARK) < 4.5) fail(`${id}: --accent-deep-dark misses 4.5:1`);
  if (a.film) {
    for (const k of ['video', 'poster', 'captions']) {
      const u = a.film[k];
      if (u && !site.mediaHosts.includes(new URL(u).origin)) fail(`${id}: film ${k} is outside mediaHosts: ${u}`);
    }
  }
  const banner = a.assets.banner ? path.join(CONTENT, a.assets.banner) : null;
  return {
    ...a,
    deepLight,
    deepDark,
    onAccent: onAccent(a.accent),
    bannerSize: banner ? pngSize(banner) : null,
    bannerGround: banner ? pngCorner(banner) : null,
  };
});
const byId = Object.fromEntries(apps.map((a) => [a.id, a]));
const unlisted = registry.apps.filter((a) => a.status !== 'listed').map((a) => a.id);

const builtOn = apps.map((a) => a.source.commitDate).filter(Boolean).sort().pop();
const base = site.base.endsWith('/') ? site.base : site.base + '/';
const ctx = {
  site, catalog, releases, blueprints, apps, byId, builtOn,
  url: (p = '') => base + p,
  abs: (p = '') => new URL(p, site.url).href,
};

// ---------- write ----------

const out = new Map(); // dist-relative path → string | Buffer
const page = (p, html) => out.set(p, html);

// One page holds the whole site (SITE-SPEC.md › Pages); 404 sends people back to it.
page('index.html', home(ctx));
page('404.html', notFound(ctx));

// Styles and script: tokens first, then the site's own rules.
out.set('assets/site.css', fs.readFileSync(path.join(SITE, 'styles/tokens.css'), 'utf8') + '\n' + fs.readFileSync(path.join(SITE, 'styles/site.css'), 'utf8'));
out.set('assets/site.js', fs.readFileSync(path.join(SITE, 'scripts/site.js')));
for (const f of fs.readdirSync(path.join(SITE, 'assets/fonts')).sort()) {
  out.set(`assets/fonts/${f}`, fs.readFileSync(path.join(SITE, 'assets/fonts', f)));
}

// App images, as synced. (Resizing would need sips or a dependency; CI has neither.)
for (const a of apps) {
  for (const key of ['icon', 'banner']) {
    const rel = a.assets[key];
    if (!rel) continue;
    const ext = path.extname(rel).toLowerCase();
    out.set(`assets/apps/${a.id}/${key}${ext}`, fs.readFileSync(path.join(CONTENT, rel)));
  }
}

// The palette mark as favicon, touch icon and link-preview card (BRAND.md › The mark).
const four = apps.slice(0, 4);
const grid2 = (px, pad, gap, ground) => renderPng(px, px, ground, four.map((a, i) => {
  const s = (px - 2 * pad - gap) / 2;
  return { x: pad + (i % 2) * (s + gap), y: pad + Math.floor(i / 2) * (s + gap), w: s, h: s, r: s * 0.2237, color: a.accent };
}));
out.set('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${four.map((a, i) =>
  `<rect x="${4 + (i % 2) * 30}" y="${4 + Math.floor(i / 2) * 30}" width="26" height="26" rx="5.8" fill="${a.accent}"/>`).join('')}</svg>\n`);
out.set('favicon.png', grid2(64, 4, 4, PAPER));
out.set('apple-touch-icon.png', grid2(180, 24, 12, PAPER));
{
  const n = apps.length, W = 1200, H = 630, gap = 16;
  const size = Math.min(120, Math.floor((W - 160 - (n - 1) * gap) / n));
  const total = n * size + (n - 1) * gap;
  const x0 = Math.round((W - total) / 2), y0 = Math.round((H - size) / 2);
  out.set('assets/og.png', renderPng(W, H, PAPER, apps.map((a, i) => ({
    x: x0 + i * (size + gap), y: y0, w: size, h: size, r: size * 0.2237, color: a.accent,
  }))));
}

// Crawlers.
const pages = [''];
out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${ctx.abs(p)}</loc></url>`).join('\n')}
</urlset>
`);
out.set('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${ctx.abs('sitemap.xml')}\n`);
out.set('.nojekyll', '');

// ---------- checks on the output ----------

for (const [p, data] of out) {
  if (!p.endsWith('.html')) continue;
  const html = String(data);
  for (const id of unlisted) {
    if (new RegExp(`app-${id}"|data-app="${id}"|apps/${id}/`).test(html)) fail(`${p}: mentions unlisted app "${id}"`);
  }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  if (dup.length) fail(`${p}: duplicate id ${[...new Set(dup)].join(', ')}`);
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\swidth="\d+"/.test(m[0]) || !/\sheight="\d+"/.test(m[0]) || !/\salt="/.test(m[0])) fail(`${p}: <img> without width, height or alt: ${m[0].slice(0, 80)}`);
  }
  for (const m of html.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)) {
    const origin = new URL(m[1].replace(/&amp;/g, '&')).origin;
    const self = new URL(site.url).origin;
    if (/<link[^>]+rel="canonical"/.test(m.input.slice(Math.max(0, m.index - 40), m.index + 5))) continue;
    if (/src="/.test(m[0]) && origin !== self && !site.mediaHosts.includes(origin)) fail(`${p}: loads from ${origin}`);
  }
}

if (problems.length) {
  for (const p of problems) console.error(`error   ${p}`);
  process.exit(1);
}

fs.rmSync(DIST, { recursive: true, force: true });
for (const [p, data] of [...out].sort(([a], [b]) => a.localeCompare(b))) {
  const file = path.join(DIST, p);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
}
const bytes = [...out.values()].reduce((n, d) => n + Buffer.byteLength(d), 0);
console.log(`built ${out.size} files (${(bytes / 1024 / 1024).toFixed(1)} MB) into dist/ for ${site.url}: ${apps.length} apps`);
