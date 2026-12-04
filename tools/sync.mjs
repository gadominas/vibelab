#!/usr/bin/env node
// VibeLab sync: harvests every public project in catalog/apps.json from its local clone into
// content/: one snapshot per app with its icon and banner, plus the lab-wide catalog, release log
// and blueprint index. Zero dependencies. Deterministic: no timestamps, only the source commit, so
// running it twice on the same clones changes nothing. It reads app code as data and never runs it.
//
//   node tools/sync.mjs                 harvest every public app, rewrite content/
//   node tools/sync.mjs blogpulse       harvest one app (the lab-wide files are rebuilt too)
//   node tools/sync.mjs --check         change nothing; exit 1 if content/ is stale
//   node tools/sync.mjs --strict        also fail on warnings
//   node tools/sync.mjs --verify-urls   also request every film URL (network); output unchanged
//
// Clones are read from $VIBELAB_SOURCES, default ../github_gadominas (relative to this repo).

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = path.resolve(ROOT, process.env.VIBELAB_SOURCES || '../github_gadominas');
const CONTENT = path.join(ROOT, 'content');
const REGISTRY = path.join(ROOT, 'catalog', 'apps.json');

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const STRICT = args.includes('--strict');
const VERIFY = args.includes('--verify-urls') && !CHECK;
const only = args.filter((a) => !a.startsWith('--'));

const warnings = [];
const errors = [];
const warn = (id, msg) => warnings.push(`${id}: ${msg}`);
const fail = (id, msg) => errors.push(`${id}: ${msg}`);

// ---------- helpers ----------

const readJSON = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const exists = (file) => fs.existsSync(file);
const json = (obj) => JSON.stringify(obj, null, 2) + '\n';

function git(dir, ...cmd) {
  try {
    return execFileSync('git', ['-C', dir, ...cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function splitFacts(facts) {
  if (!facts) return [];
  return facts.includes(' · ') ? facts.split(' · ').map((s) => s.trim()).filter(Boolean) : [facts.trim()];
}

function repoFromRemote(url) {
  const m = url.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/i);
  return m ? m[1] : '';
}

function semverCmp(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}

// Reads the object or array literal that starts at the first match of `start` (which must end on
// its opening { or [) as data: brace-matched, then evaluated alone in an empty context, so nothing
// else in the file runs. Returns undefined when it isn't there or isn't plain data.
function readLiteral(text, start) {
  const m = text.match(start);
  if (!m) return undefined;
  const open = m.index + m[0].length - 1;
  let depth = 0, quote = null;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '/' && text[i + 1] === '/') { i = text.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && text[i + 1] === '*') { i = text.indexOf('*/', i + 2) + 1; if (i <= 0) break; continue; }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      if (--depth === 0) {
        try {
          return vm.runInNewContext(`(${text.slice(open, i + 1)})`, Object.create(null), { timeout: 200 });
        } catch {
          return undefined;
        }
      }
    }
  }
  return undefined;
}

// Duration (whole seconds) and the first video track's size, from an MP4's moov box.
function mp4Info(file) {
  const buf = fs.readFileSync(file);
  const info = { duration: null, width: null, height: null };
  const walk = (start, end) => {
    let p = start;
    while (p + 8 <= end) {
      let size = buf.readUInt32BE(p);
      const type = buf.toString('latin1', p + 4, p + 8);
      let head = 8;
      if (size === 1) { size = Number(buf.readBigUInt64BE(p + 8)); head = 16; }
      else if (size === 0) size = end - p;
      if (size < head || p + size > end) break;
      const body = p + head;
      if (type === 'moov' || type === 'trak') walk(body, p + size);
      else if (type === 'mvhd') {
        const v1 = buf[body] === 1;
        const scale = buf.readUInt32BE(body + (v1 ? 20 : 12));
        const dur = v1 ? Number(buf.readBigUInt64BE(body + 24)) : buf.readUInt32BE(body + 16);
        if (scale) info.duration = Math.round(dur / scale);
      } else if (type === 'tkhd' && !info.width) {
        const at = body + (buf[body] === 1 ? 88 : 76);
        const w = buf.readUInt32BE(at) / 65536;
        const h = buf.readUInt32BE(at + 4) / 65536;
        if (w && h) { info.width = Math.round(w); info.height = Math.round(h); }
      }
      p += size;
    }
  };
  walk(0, buf.length);
  return info;
}

// ---------- registry ----------

function loadRegistry() {
  const reg = readJSON(REGISTRY);
  const cats = new Set(reg.categories.map((c) => c.id));
  const ids = new Set();
  for (const a of reg.apps) {
    for (const k of ['id', 'kind', 'dir', 'repo', 'branch', 'visibility', 'status', 'category', 'order']) {
      if (a[k] === undefined) fail(a.id || '?', `registry entry is missing "${k}"`);
    }
    if (ids.has(a.id)) fail(a.id, 'duplicate id in catalog/apps.json');
    ids.add(a.id);
    if (!cats.has(a.category)) fail(a.id, `unknown category "${a.category}"`);
    if (a.visibility === 'private' && a.status === 'listed') fail(a.id, 'a private repository cannot be listed');
    if (a.kind === 'scriptable' && a.visibility === 'public' && !a.script) fail(a.id, 'scriptable app needs "script"');
    if (a.kind !== 'scriptable' && a.visibility === 'public') {
      for (const k of ['name', 'accent', 'headline', 'sentence']) {
        if (!a.copy || a.copy[k] === undefined) fail(a.id, `kind "${a.kind}" needs copy.${k}`);
      }
    }
    if (a.film && !a.film.video) fail(a.id, 'film needs "video"');
  }
  return reg;
}

// ---------- harvest ----------

// A film is served by the app's product site. Paths are relative to the site root; `local` maps each
// to where the file sits in the clone, to prove it exists and to read the video's size and length.
function makeFilm(entry, siteUrl, paths, local, words) {
  if (!siteUrl) { warn(entry.id, 'has a film but no product site to serve it; film omitted'); return null; }
  for (const k of ['video', 'poster', 'captions']) {
    if (paths[k] && !exists(local[k])) {
      warn(entry.id, `film ${k} not found in the clone (${path.relative(SOURCES, local[k])}); film omitted`);
      return null;
    }
  }
  const { duration, width, height } = mp4Info(local.video);
  if (!duration || !width) warn(entry.id, 'could not read the film\'s length or size');
  const url = (p) => (p ? new URL(p, siteUrl).href : null);
  return {
    video: url(paths.video),
    poster: url(paths.poster),
    captions: url(paths.captions),
    duration,
    width,
    height,
    headline: words.headline || '',
    label: words.label || '',
    note: words.note || '',
  };
}

function harvestScriptable(entry, dir) {
  const header = readJSON(path.join(dir, 'docs/site/header.json'));
  const repoJ = exists(path.join(dir, 'docs/site/repo.json')) ? readJSON(path.join(dir, 'docs/site/repo.json')) : {};
  const siteJ = exists(path.join(dir, 'docs/site/site.json')) ? readJSON(path.join(dir, 'docs/site/site.json')) : {};
  const rel = readJSON(path.join(dir, 'releases.json'));
  const script = fs.readFileSync(path.join(dir, entry.script), 'utf8');
  const version = (script.match(/^const VERSION\s*=\s*['"]([^'"]+)['"]/m) || [])[1] || null;

  const releases = (rel.releases || []).map((r) => ({
    version: r.version,
    date: r.date,
    title: r.title || '',
    highlights: (r.highlights || []).map((h) => ({ icon: h.icon || '', title: h.title || '', text: h.text || '' })),
  }));
  if (!version) warn(entry.id, `no "const VERSION" in ${entry.script}`);
  if (releases[0] && version && releases[0].version !== version) {
    warn(entry.id, `script VERSION ${version} differs from releases.json ${releases[0].version}`);
  }

  // Blueprints, from the script (the source of truth; docs/BLUEPRINTS.md links a private repository).
  const bpList = readLiteral(script, /^const BLUEPRINTS\s*=\s*\[/m);
  const bpAbout = readLiteral(script, /^const BLUEPRINT_ABOUT\s*=\s*\{/m) || {};
  if (!Array.isArray(bpList)) warn(entry.id, `no readable BLUEPRINTS block in ${entry.script}`);
  const blueprints = (Array.isArray(bpList) ? bpList : []).map((b) => {
    const a = bpAbout[b.id] || {};
    return {
      id: b.id, name: b.name, version: b.version, since: b.since || null,
      about: { what: a.what || '', does: a.does || '', drives: a.drives || '', why: a.why || '' },
    };
  });

  // The film: docs/media/promo.mp4 is deployed to <site>/assets/media/promo.mp4 by the app's site workflow.
  let film = null;
  const site = entry.site || siteJ.url || null;
  if (exists(path.join(dir, 'docs/media/promo.mp4'))) {
    const promoFile = path.join(dir, 'docs/site/promo.js');
    const words = exists(promoFile) ? readLiteral(fs.readFileSync(promoFile, 'utf8'), /\bsite:\s*\{/) : undefined;
    if (!words) warn(entry.id, 'film found but docs/site/promo.js has no readable site block; film shown without its story line');
    film = makeFilm(
      entry, site,
      { video: 'assets/media/promo.mp4', poster: 'assets/media/promo-poster.jpg', captions: 'assets/media/promo.vtt' },
      {
        video: path.join(dir, 'docs/media/promo.mp4'),
        poster: path.join(dir, 'site/assets/media/promo-poster.jpg'),
        captions: path.join(dir, 'site/assets/media/promo.vtt'),
      },
      words || {},
    );
  } else warn(entry.id, 'no film (docs/media/promo.mp4)');

  return {
    fields: {
      name: header.name,
      accent: header.accent,
      headline: header.headline || [],
      sentence: header.sentence || '',
      benefit: header.benefit || '',
      facts: splitFacts(header.facts),
      description: repoJ.description || '',
    },
    topics: repoJ.topics || [],
    site,
    version,
    releases,
    blueprints,
    film,
  };
}

function harvestOther(entry, dir) {
  let version = null;
  if (entry.kind === 'macos' && exists(path.join(dir, 'Info.plist'))) {
    const plist = fs.readFileSync(path.join(dir, 'Info.plist'), 'utf8');
    version = (plist.match(/<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/) || [])[1] || null;
  }
  const siteFile = path.join(dir, 'docs/site/site.json');
  const site = entry.site || (exists(siteFile) ? readJSON(siteFile).url || null : null);

  // A film named in the registry: its paths are the same in the clone and on the site (the site is the repo root).
  let film = null;
  if (entry.film) {
    const f = entry.film;
    const paths = { video: f.video, poster: f.poster || null, captions: f.captions || null };
    const local = Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, p && path.join(dir, p)]));
    film = makeFilm(entry, site, paths, local, f);
  }
  return { fields: {}, topics: [], site, version, releases: [], blueprints: [], film };
}

function harvest(entry) {
  const dir = path.join(SOURCES, entry.dir);
  if (!exists(dir)) {
    warn(entry.id, `no clone at ${path.relative(ROOT, dir)}; snapshot left as it is`);
    return null;
  }

  const remote = repoFromRemote(git(dir, 'remote', 'get-url', 'origin'));
  if (remote && remote.toLowerCase() !== entry.repo.toLowerCase()) {
    warn(entry.id, `clone's origin is ${remote}, registry says ${entry.repo}`);
  }
  const branch = git(dir, 'branch', '--show-current');
  if (branch && branch !== entry.branch) warn(entry.id, `clone is on "${branch}", registry says "${entry.branch}"`);
  const head = git(dir, 'rev-parse', 'HEAD');
  const upstream = git(dir, 'rev-parse', `origin/${entry.branch}`);
  if (upstream && head !== upstream) warn(entry.id, `clone HEAD is not origin/${entry.branch}: pull it first`);
  if (git(dir, 'status', '--porcelain', '--untracked-files=no')) warn(entry.id, 'clone has uncommitted changes; harvesting the working tree');

  let h;
  try {
    h = entry.kind === 'scriptable' ? harvestScriptable(entry, dir) : harvestOther(entry, dir);
  } catch (e) {
    fail(entry.id, `harvest failed: ${e.message}`);
    return null;
  }

  const f = { ...h.fields, ...(entry.copy || {}) };
  const commit = git(dir, 'rev-parse', '--short', 'HEAD');
  const commitDate = git(dir, 'log', '-1', '--format=%cs');
  const firstCommit = git(dir, 'log', '--reverse', '--format=%cs').split('\n')[0] || null;
  const latest = h.releases[0] || null;

  // Images: copied into content/apps/<id>/ so the site builds without the clones. Films stay on the product sites.
  const assetSrc = {
    icon: entry.assets && 'icon' in entry.assets ? entry.assets.icon : 'docs/icon-1024.png',
    banner: entry.assets && 'banner' in entry.assets ? entry.assets.banner : 'docs/banner.png',
  };
  const assets = {};
  const files = {};
  for (const [key, rel] of Object.entries(assetSrc)) {
    if (!rel) { assets[key] = null; continue; }
    const src = path.join(dir, rel);
    if (!exists(src)) { warn(entry.id, `${key} not found at ${rel}`); assets[key] = null; continue; }
    const out = `apps/${entry.id}/${key}${path.extname(rel).toLowerCase()}`;
    assets[key] = out;
    files[out] = fs.readFileSync(src);
  }

  const snapshot = {
    id: entry.id,
    name: f.name,
    kind: entry.kind,
    status: entry.status,
    category: entry.category,
    order: entry.order,
    accent: f.accent,
    headline: f.headline,
    sentence: f.sentence || '',
    benefit: f.benefit || '',
    facts: f.facts || [],
    description: f.description || '',
    topics: h.topics,
    links: {
      site: h.site,
      repo: `https://github.com/${entry.repo}`,
    },
    version: h.version,
    updated: latest ? latest.date : commitDate,
    started: h.releases.length ? h.releases[h.releases.length - 1].date : firstCommit,
    releaseCount: h.releases.length,
    latest,
    releases: h.releases.map(({ version, date, title }) => ({ version, date, title })),
    film: h.film,
    blueprints: h.blueprints.map(({ id, name, version, since }) => ({ id, name, version, since })),
    assets,
    source: { repo: entry.repo, branch: entry.branch, commit, commitDate },
  };
  if (!snapshot.links.site) warn(entry.id, 'no product site URL');
  if (entry.status === 'listed' && !assets.icon) warn(entry.id, 'listed without an icon: the site falls back to a monogram');
  return { snapshot, files, blueprintAbout: h.blueprints };
}

// ---------- lab-wide files ----------

function buildIndex(reg, snapshots, aboutByApp) {
  const listed = snapshots
    .filter((s) => s.status === 'listed')
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  const releases = [];
  for (const s of listed) {
    for (const r of s.releases) releases.push({ app: s.id, name: s.name, version: r.version, date: r.date, title: r.title });
  }
  releases.sort((a, b) => b.date.localeCompare(a.date) || a.app.localeCompare(b.app));

  // Blueprints across listed apps, in order of first appearance (catalog order, then each script's order).
  // Name and About come from the app on the highest version; a tie goes to the earlier app.
  const bps = new Map();
  for (const s of listed) {
    for (const b of s.blueprints || []) {
      const about = ((aboutByApp.get(s.id) || []).find((x) => x.id === b.id) || {}).about || null;
      let e = bps.get(b.id);
      if (!e) { e = { id: b.id, name: b.name, version: b.version, about, apps: [] }; bps.set(b.id, e); }
      else if (semverCmp(b.version, e.version) > 0) Object.assign(e, { name: b.name, version: b.version, about: about || e.about });
      e.apps.push({ app: s.id, version: b.version, since: b.since });
    }
  }
  const blueprints = {
    blueprints: [...bps.values()],
    outside: listed.filter((s) => !(s.blueprints || []).length).map((s) => s.id),
  };

  const firstReleases = listed.filter((s) => s.releaseCount).map((s) => s.started).sort();
  const catalog = {
    brand: 'VibeLab',
    apps: listed.map((s) => s.id),
    categories: reg.categories
      .map((c) => ({ id: c.id, label: c.label, apps: listed.filter((s) => s.category === c.id).map((s) => s.id) }))
      .filter((c) => c.apps.length),
    stats: {
      apps: listed.length,
      releases: releases.length,
      since: firstReleases[0] || null,
      lastRelease: releases[0] ? releases[0].date : null,
      films: listed.filter((s) => s.film).length,
      blueprints: blueprints.blueprints.length,
    },
  };
  return { catalog, releases, blueprints };
}

async function verifyUrls(snapshots) {
  for (const s of snapshots) {
    if (!s.film) continue;
    for (const k of ['video', 'poster', 'captions']) {
      const u = s.film[k];
      if (!u) continue;
      try {
        const r = await fetch(u, { headers: { Range: 'bytes=0-0' } });
        if (!r.ok) warn(s.id, `film ${k} answers ${r.status}: ${u}`);
        else if (r.headers.get('access-control-allow-origin') !== '*') warn(s.id, `film ${k} has no CORS header: ${u}`);
      } catch (e) {
        warn(s.id, `film ${k} unreachable (${e.message}): ${u}`);
      }
    }
  }
}

// ---------- main ----------

const reg = loadRegistry();
const known = new Map(reg.apps.map((a) => [a.id, a]));
for (const id of only) {
  if (!known.has(id)) fail(id, 'not in catalog/apps.json');
  else if (known.get(id).visibility === 'private') fail(id, 'private repository: sync skips it');
}
if (errors.length) finish(0);

const targets = reg.apps.filter((a) => a.visibility === 'public' && (!only.length || only.includes(a.id)));
const outputs = new Map(); // relative path under content/ -> Buffer|string
const harvested = new Map();
const aboutByApp = new Map();

for (const entry of targets) {
  const r = harvest(entry);
  if (!r) continue;
  harvested.set(entry.id, r.snapshot);
  aboutByApp.set(entry.id, r.blueprintAbout);
  outputs.set(`apps/${entry.id}.json`, json(r.snapshot));
  for (const [rel, buf] of Object.entries(r.files)) outputs.set(rel, buf);
}

// The index covers every public app: fresh snapshots where harvested, the committed ones otherwise.
// Blueprint About text isn't kept in snapshots, so for an app not harvested this run it comes from the
// committed blueprints.json.
const committedBp = exists(path.join(CONTENT, 'blueprints.json')) ? readJSON(path.join(CONTENT, 'blueprints.json')) : { blueprints: [] };
const all = [];
for (const a of reg.apps.filter((x) => x.visibility === 'public')) {
  if (harvested.has(a.id)) all.push(harvested.get(a.id));
  else if (exists(path.join(CONTENT, 'apps', `${a.id}.json`))) {
    // Registry fields win over a stale snapshot's, so reordering or hiding needs no clone.
    const s = readJSON(path.join(CONTENT, 'apps', `${a.id}.json`));
    all.push({ ...s, status: a.status, category: a.category, order: a.order });
    aboutByApp.set(a.id, (s.blueprints || []).map((b) => ({ id: b.id, about: (committedBp.blueprints.find((x) => x.id === b.id) || {}).about || null })));
  } else if (a.status === 'listed') fail(a.id, 'listed but has no snapshot and no clone to harvest');
}
const { catalog, releases, blueprints } = buildIndex(reg, all, aboutByApp);
outputs.set('catalog.json', json(catalog));
outputs.set('releases.json', json(releases));
outputs.set('blueprints.json', json(blueprints));

if (VERIFY) await verifyUrls(all.filter((s) => s.status === 'listed'));

// Snapshots of apps no longer public in the registry are stale.
const expectedIds = new Set(reg.apps.filter((a) => a.visibility === 'public').map((a) => a.id));
const orphans = exists(path.join(CONTENT, 'apps'))
  ? fs.readdirSync(path.join(CONTENT, 'apps')).filter((f) => !expectedIds.has(f.replace(/\.json$/, '')))
  : [];

let stale = 0;
for (const [rel, data] of outputs) {
  const file = path.join(CONTENT, rel);
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  if (exists(file) && fs.readFileSync(file).equals(buf)) continue;
  stale++;
  if (CHECK) console.log(`stale   content/${rel}`);
  else {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
    console.log(`wrote   content/${rel}`);
  }
}
for (const o of orphans) {
  stale++;
  if (CHECK) console.log(`orphan  content/apps/${o}`);
  else {
    fs.rmSync(path.join(CONTENT, 'apps', o), { recursive: true, force: true });
    console.log(`removed content/apps/${o}`);
  }
}
if (CHECK && stale) errors.push(`${stale} file(s) in content/ are stale: run node tools/sync.mjs`);
finish(harvested.size);

function finish(n) {
  for (const w of warnings) console.warn(`warning ${w}`);
  for (const e of errors) console.error(`error   ${e}`);
  const bad = errors.length || (STRICT && warnings.length);
  if (!bad) console.log(CHECK ? `content/ is current (${n} apps checked)` : `synced ${n} apps`);
  process.exit(bad ? 1 : 0);
}
