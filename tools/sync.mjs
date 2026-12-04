#!/usr/bin/env node
// VibeLab sync: harvests every public project in catalog/apps.json from its local clone
// into content/ (one snapshot per app, its icon and banner, plus the lab-wide catalog and
// release log). Zero dependencies. Output is deterministic: no timestamps, only the source
// commit, so running it twice on the same clones changes nothing.
//
//   node tools/sync.mjs                 harvest every public app, rewrite content/
//   node tools/sync.mjs blogpulse       harvest one app (the catalog and log are rebuilt too)
//   node tools/sync.mjs --check         change nothing; exit 1 if content/ is stale
//   node tools/sync.mjs --strict        also fail on warnings (missing clone, version mismatch)
//
// Clones are read from $VIBELAB_SOURCES, default ../github_gadominas (relative to this repo).

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = path.resolve(ROOT, process.env.VIBELAB_SOURCES || '../github_gadominas');
const CONTENT = path.join(ROOT, 'content');
const REGISTRY = path.join(ROOT, 'catalog', 'apps.json');

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const STRICT = args.includes('--strict');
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
  }
  return reg;
}

// ---------- harvest ----------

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
    site: siteJ.url || null,
    version,
    releases,
  };
}

function harvestOther(entry, dir) {
  let version = null;
  if (entry.kind === 'macos' && exists(path.join(dir, 'Info.plist'))) {
    const plist = fs.readFileSync(path.join(dir, 'Info.plist'), 'utf8');
    version = (plist.match(/<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/) || [])[1] || null;
  }
  const siteFile = path.join(dir, 'docs/site/site.json');
  return {
    fields: {},
    topics: [],
    site: exists(siteFile) ? readJSON(siteFile).url || null : null,
    version,
    releases: [],
  };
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

  // Assets: copied into content/apps/<id>/ so the site builds without the clones.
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
      site: entry.site || h.site,
      repo: `https://github.com/${entry.repo}`,
    },
    version: h.version,
    updated: latest ? latest.date : commitDate,
    started: h.releases.length ? h.releases[h.releases.length - 1].date : firstCommit,
    releaseCount: h.releases.length,
    latest,
    releases: h.releases.map(({ version, date, title }) => ({ version, date, title })),
    assets,
    source: { repo: entry.repo, branch: entry.branch, commit, commitDate },
  };
  if (!snapshot.links.site) warn(entry.id, 'no product site URL');
  if (entry.status === 'listed' && !assets.icon) warn(entry.id, 'listed without an icon: the site falls back to a monogram');
  return { snapshot, files };
}

// ---------- lab-wide files ----------

function buildIndex(reg, snapshots) {
  const listed = snapshots
    .filter((s) => s.status === 'listed')
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const releases = [];
  for (const s of listed) {
    for (const r of s.releases) releases.push({ app: s.id, name: s.name, version: r.version, date: r.date, title: r.title });
  }
  releases.sort((a, b) => b.date.localeCompare(a.date) || a.app.localeCompare(b.app));
  const dates = listed.map((s) => s.started).filter(Boolean).sort();

  const catalog = {
    brand: 'VibeLab',
    apps: listed.map((s) => s.id),
    categories: reg.categories
      .map((c) => ({ id: c.id, label: c.label, apps: listed.filter((s) => s.category === c.id).map((s) => s.id) }))
      .filter((c) => c.apps.length),
    stats: {
      apps: listed.length,
      releases: releases.length,
      since: dates[0] || null,
      lastRelease: releases[0] ? releases[0].date : null,
    },
  };
  return { catalog, releases };
}

// ---------- main ----------

const reg = loadRegistry();
const known = new Map(reg.apps.map((a) => [a.id, a]));
for (const id of only) {
  if (!known.has(id)) fail(id, 'not in catalog/apps.json');
  else if (known.get(id).visibility === 'private') fail(id, 'private repository: sync skips it');
}
if (errors.length) finish();

const targets = reg.apps.filter((a) => a.visibility === 'public' && (!only.length || only.includes(a.id)));
const outputs = new Map(); // relative path under content/ -> Buffer|string
const harvested = new Map();

for (const entry of targets) {
  const r = harvest(entry);
  if (!r) continue;
  harvested.set(entry.id, r.snapshot);
  outputs.set(`apps/${entry.id}.json`, json(r.snapshot));
  for (const [rel, buf] of Object.entries(r.files)) outputs.set(rel, buf);
}

// The index covers every public app: fresh snapshots where harvested, the committed ones otherwise.
const all = [];
for (const a of reg.apps.filter((x) => x.visibility === 'public')) {
  if (harvested.has(a.id)) all.push(harvested.get(a.id));
  else if (exists(path.join(CONTENT, 'apps', `${a.id}.json`))) {
    // Registry fields win over a stale snapshot's, so reordering or hiding needs no clone.
    const s = readJSON(path.join(CONTENT, 'apps', `${a.id}.json`));
    all.push({ ...s, status: a.status, category: a.category, order: a.order });
  } else if (a.status === 'listed') fail(a.id, 'listed but has no snapshot and no clone to harvest');
}
const { catalog, releases } = buildIndex(reg, all);
outputs.set('catalog.json', json(catalog));
outputs.set('releases.json', json(releases));

// Snapshots of apps no longer public in the registry are stale.
const expectedIds = new Set(reg.apps.filter((a) => a.visibility === 'public').map((a) => a.id));
const orphans = exists(path.join(CONTENT, 'apps'))
  ? fs.readdirSync(path.join(CONTENT, 'apps')).filter((f) => !expectedIds.has(f.replace(/\.json$/, '')))
  : [];

let stale = 0;
for (const [rel, data] of outputs) {
  const file = path.join(CONTENT, rel);
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const same = exists(file) && fs.readFileSync(file).equals(buf);
  if (same) continue;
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
finish();

function finish() {
  for (const w of warnings) console.warn(`warning ${w}`);
  for (const e of errors) console.error(`error   ${e}`);
  const bad = errors.length || (STRICT && warnings.length);
  if (!bad) {
    const n = harvested.size;
    console.log(CHECK ? `content/ is current (${n} apps checked)` : `synced ${n} apps`);
  }
  process.exit(bad ? 1 : 0);
}
