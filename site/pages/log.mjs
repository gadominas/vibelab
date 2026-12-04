import { esc, monthLong, dateLong, plural } from '../lib/format.mjs';
import { releaseRow } from './partials.mjs';

export function logSection(ctx) {
  const { releases, byId, apps, catalog } = ctx;
  const months = [];
  for (const r of releases) {
    const key = r.date.slice(0, 7);
    let m = months[months.length - 1];
    if (!m || m.key !== key) { m = { key, rows: [] }; months.push(m); }
    m.rows.push(r);
  }
  const withReleases = apps.filter((a) => a.releaseCount);
  const row = (r) => releaseRow(ctx, byId[r.app], r);

  return `
<section class="lab-log" id="log" aria-labelledby="log-title">
  <div class="wrap">
    <div class="section-head">
      <h2 id="log-title">Lab log</h2>
      <p class="section-note">${esc(plural(releases.length, 'release', 'releases'))} across ${esc(plural(withReleases.length, 'app', 'apps'))}, from ${esc(dateLong(catalog.stats.since))} to ${esc(dateLong(catalog.stats.lastRelease))}</p>
    </div>
    <ol class="releases">
${releases.slice(0, 8).map(row).join('\n')}
    </ol>
    <details class="full-log">
      <summary>Every release, by month</summary>
      ${months.map((m) => `
      <section class="month" aria-labelledby="m-${m.key}">
        <h3 id="m-${m.key}">${esc(monthLong(m.key))} <span class="count">${esc(plural(m.rows.length, 'release', 'releases'))}</span></h3>
        <ol class="releases">
${m.rows.map(row).join('\n')}
        </ol>
      </section>`).join('\n')}
    </details>
  </div>
</section>`;
}
