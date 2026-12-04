#!/usr/bin/env node
// VibeLab repository check. Zero dependencies. Exit 1 on any failure.
//   - every .json file parses
//   - every relative link in every .md file resolves
//   - no committed text file holds an absolute path into a home folder
//   - every listed app has a snapshot in content/apps/
// Freshness of content/ against the clones is `node tools/sync.mjs --check`.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', 'node_modules', 'dist']);
const TEXT = new Set(['.md', '.json', '.mjs', '.js', '.css', '.html', '.yml', '.yaml', '.svg', '.txt']);
const problems = [];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const files = walk(ROOT);
const rel = (p) => path.relative(ROOT, p);
const homePath = new RegExp(['/Us' + 'ers/', '/ho' + 'me/'].join('|'));

for (const file of files) {
  const ext = path.extname(file);
  if (!TEXT.has(ext)) continue;
  const text = fs.readFileSync(file, 'utf8');

  if (homePath.test(text)) problems.push(`${rel(file)}: absolute home path; use a path relative to the repo or $VIBELAB_SOURCES`);

  if (ext === '.json') {
    try { JSON.parse(text); } catch (e) { problems.push(`${rel(file)}: invalid JSON (${e.message})`); }
  }

  if (ext === '.md') {
    const noCode = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    for (const m of noCode.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const target = m[1];
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      const clean = decodeURIComponent(target.split('#')[0]);
      if (!clean) continue;
      if (!fs.existsSync(path.resolve(path.dirname(file), clean))) problems.push(`${rel(file)}: broken link ${target}`);
    }
  }
}

const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog/apps.json'), 'utf8'));
for (const a of reg.apps) {
  if (a.status === 'listed' && !fs.existsSync(path.join(ROOT, 'content/apps', `${a.id}.json`))) {
    problems.push(`content/apps/${a.id}.json: missing for a listed app; run node tools/sync.mjs ${a.id}`);
  }
}

for (const p of problems) console.error(`error   ${p}`);
console.log(problems.length ? `${problems.length} problem(s)` : `ok: ${files.length} files checked`);
process.exit(problems.length ? 1 : 0);
