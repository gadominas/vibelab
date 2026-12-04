import { esc, attr, dateLong, plural, isoDuration } from '../lib/format.mjs';
import { layout } from './layout.mjs';
import { showcase, appIndex } from './partials.mjs';
import { logSection } from './log.mjs';
import { howSection } from './about.mjs';

// The whole site is this one page: the apps, each with its screens and its film playing in place,
// then the lab log and how it's made.
export function home(ctx) {
  const { catalog, apps } = ctx;
  const s = catalog.stats;

  const chips = [`<button type="button" class="chip" data-filter="all" aria-pressed="true">All</button>`]
    .concat(catalog.categories.map((c) =>
      `<button type="button" class="chip" data-filter="${attr(c.id)}" aria-pressed="false">${esc(c.label)}</button>`))
    .join('');

  const body = `
<section class="hero" aria-labelledby="hero-title">
  <div class="wrap">
    <h1 id="hero-title" class="hero-title">Vibed apps.</h1>
    <p class="hero-lead">A small lab of apps, each made for one real job in someone’s day. Watch one at work, then open its site to try it.</p>
    <p class="hero-stats">${esc(plural(s.apps, 'app', 'apps'))} <span aria-hidden="true">·</span> ${esc(plural(s.films, 'film', 'films'))} <span aria-hidden="true">·</span> ${esc(plural(s.releases, 'release', 'releases'))} since ${esc(dateLong(s.since))}</p>
    ${appIndex(ctx, apps)}
  </div>
</section>

<section class="apps" id="apps" aria-labelledby="apps-title">
  <div class="wrap">
    <div class="section-head">
      <h2 id="apps-title">Apps</h2>
      <div class="chips" role="group" aria-label="Show a shelf">${chips}</div>
    </div>
    <ul class="shows" data-grid>
${apps.map((a) => showcase(ctx, a)).join('\n')}
    </ul>
  </div>
</section>
${logSection(ctx)}
${howSection(ctx)}`;

  return layout(ctx, {
    path: '',
    title: 'VibeLab · Vibed apps',
    description: `Vibed apps: ${apps.map((a) => a.name).join(', ')}. Small apps for one real job each. Watch them at work, then try them.`,
    body,
    ld: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: 'VibeLab', url: ctx.abs(''), description: 'Vibed apps.' },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: apps.map((a, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'SoftwareApplication',
            name: a.name,
            description: a.sentence || a.description,
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: { scriptable: 'iOS', web: 'Web browser', macos: 'macOS' }[a.kind],
            softwareVersion: a.version || undefined,
            url: a.links.site || a.links.repo,
            image: a.assets.icon ? ctx.abs(`assets/apps/${a.id}/icon.png`) : undefined,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
            subjectOf: a.film ? {
              '@type': 'VideoObject',
              name: a.film.headline || `${a.name} film`,
              description: a.film.label || a.sentence,
              thumbnailUrl: a.film.poster || undefined,
              contentUrl: a.film.video,
              duration: isoDuration(a.film.duration),
            } : undefined,
          },
        })),
      },
    ],
  });
}
