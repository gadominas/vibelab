import { esc, attr, dateLong, plural, isoWeek, weekMonday, addDays, date } from '../lib/format.mjs';
import { icon, scope } from './partials.mjs';

export function howSection(ctx) {
  const { apps, byId, blueprints, releases, catalog } = ctx;
  const bps = blueprints.blueprints;
  const outside = new Set(blueprints.outside);

  // 2. The building blocks.
  const blocks = bps.map((b) => {
    const users = b.apps.map((x) => byId[x.app]).filter(Boolean);
    return `<li id="bp-${attr(b.id)}">
      <h4>${esc(b.name)} <span class="v">${esc(b.version)}</span></h4>
      <p>${esc(b.about && b.about.what)}</p>
      ${b.about && (b.about.does || b.about.why) ? `<details><summary>What it does</summary><dl>
        ${b.about.does ? `<dt>Does</dt><dd>${esc(b.about.does)}</dd>` : ''}
        ${b.about.drives ? `<dt>Drives</dt><dd>${esc(b.about.drives)}</dd>` : ''}
        ${b.about.why ? `<dt>Why it matters</dt><dd>${esc(b.about.why)}</dd>` : ''}
      </dl></details>` : ''}
      <p class="uses">In ${esc(plural(users.length, 'app', 'apps'))}: ${users.map((a) => esc(a.name)).join(', ')}</p>
    </li>`;
  }).join('\n');

  // 3. Which app uses which: blueprints as rows, apps as columns (icons), so it fits a page.
  const cols = apps;
  const head = `<tr><td></td>${cols.map((a) => `<th scope="col" ${scope(a)}>${icon(ctx, a, 32, 'rel-icon')}<span class="sr">${esc(a.name)}</span></th>`).join('')}</tr>`;
  const rows = bps.map((b) => `<tr><th scope="row"><a href="#bp-${attr(b.id)}">${esc(b.name)}</a></th>${cols.map((a) => {
    const use = b.apps.find((x) => x.app === a.id);
    return use
      ? `<td ${scope(a)}><span class="dot" role="img" aria-label="${attr(`${a.name} follows ${b.name} ${use.version}`)}"></span></td>`
      : `<td><span class="no" role="img" aria-label="${attr(`${a.name}: not used`)}"></span></td>`;
  }).join('')}</tr>`).join('\n');
  const outsideNames = apps.filter((a) => outside.has(a.id)).map((a) => a.name);

  // 4. The pace: releases per ISO week, from the first release's week to the last's.
  const counts = new Map();
  for (const r of releases) counts.set(isoWeek(r.date), (counts.get(isoWeek(r.date)) || 0) + 1);
  const firstMon = weekMonday(catalog.stats.since);
  const lastMon = weekMonday(catalog.stats.lastRelease);
  const weeks = [];
  for (let d = firstMon; d <= lastMon; d = addDays(d, 7)) weeks.push({ monday: d, n: counts.get(isoWeek(d)) || 0 });
  const max = Math.max(1, ...weeks.map((w) => w.n));
  const W = 720, H = 240, padB = 28, padT = 20, bw = W / weeks.length;
  const bars = weeks.map((w, i) => {
    const h = Math.round((w.n / max) * (H - padB - padT));
    const x = Math.round(i * bw + bw * 0.18), width = Math.round(bw * 0.64);
    return `<rect class="bar-rect" x="${x}" y="${H - padB - h}" width="${width}" height="${h}" rx="4"><title>${esc(`Week of ${date(w.monday)}: ${plural(w.n, 'release', 'releases')}`)}</title></rect>
<text class="axis" x="${Math.round(i * bw + bw / 2)}" y="${H - padB - h - 6}" text-anchor="middle">${w.n}</text>
<text class="axis" x="${Math.round(i * bw + bw / 2)}" y="${H - 8}" text-anchor="middle">${esc(date(w.monday).replace(/ \d{4}$/, ''))}</text>`;
  }).join('\n');
  const busiest = weeks.reduce((a, b) => (b.n > a.n ? b : a), weeks[0]);

  return `
<section class="how" id="how" aria-labelledby="how-title">
  <div class="wrap">
    <h2 id="how-title">How it\u2019s made</h2>
    <p class="vibed"><strong>Vibed</strong> means made in conversation with AI coding agents: an idea described in plain words, built, used and refined until it feels right. Every app here started that way, and the ones for iPhone share a set of building blocks, so each new app starts with problems already solved.</p>

    <ol class="steps" aria-label="From idea to app">
      <li><h3>An idea in plain words</h3><p>A real job someone wants done, described the way they\u2019d say it.</p></li>
      <li><h3>A coding agent</h3><p>The app is built in conversation, then used and refined until it feels right.</p></li>
      <li><h3>Blueprints and tests</h3><p>Settings, updates, widgets and the rest come from the shared building blocks, checked by the same tests.</p></li>
      <li><h3>Its own site and film</h3><p>Each iPhone app gets a product site and a one-minute film, and joins the lab here.</p></li>
    </ol>

    <div class="how-part">
      <h3 id="blocks-title">The building blocks</h3>
      <p class="lead">${esc(plural(bps.length, 'blueprint', 'blueprints'))}: each one capability, taken from an app that already shipped it and then followed by the others. The versions are the newest in use.</p>
      <ul class="blocks">
${blocks}
      </ul>
    </div>

    <div class="how-part">
      <h3 id="grid-title">Which app uses which</h3>
      <p class="lead">A dot where an app follows a blueprint, in the app\u2019s colour.</p>
      <div class="matrix-wrap" tabindex="0" role="region" aria-labelledby="grid-title">
        <table class="matrix">
          <thead>${head}</thead>
          <tbody>
${rows}
          </tbody>
        </table>
      </div>
      ${outsideNames.length ? `<p class="matrix-note">${esc(outsideNames.join(' and '))} ${outsideNames.length === 1 ? 'is' : 'are'} made outside the blueprints.</p>` : ''}
    </div>

    <div class="how-part">
      <h3 id="pace-title">The pace</h3>
      <p class="lead">Releases per week, across every app.</p>
      <div class="pace">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="pace-desc">
          <desc id="pace-desc">${esc(`Releases per week from the week of ${dateLong(firstMon)}: ${weeks.map((w) => w.n).join(', ')}.`)}</desc>
          <line class="base" x1="0" y1="${H - padB}" x2="${W}" y2="${H - padB}"/>
${bars}
        </svg>
        <div class="pace-text">
          <p class="pace-big">${esc(String(releases.length))}</p>
          <p>releases from ${esc(dateLong(catalog.stats.since))} to ${esc(dateLong(catalog.stats.lastRelease))}. The busiest week, from ${esc(dateLong(busiest.monday))}, had ${esc(String(busiest.n))}.</p>
        </div>
      </div>
    </div>
  </div>
</section>`;
}
