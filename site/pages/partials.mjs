// Shared pieces of the page. Every string from content/ is escaped here or by the caller.

import { esc, attr, date, duration, PLATFORM } from '../lib/format.mjs';

// Inline custom properties that scope an element to one app (DESIGN.md › Accent rules).
export function appStyle(app) {
  return `--accent:${app.accent};--accent-deep-light:${app.deepLight};--accent-deep-dark:${app.deepDark};--on-accent:${app.onAccent}`;
}
export function scope(app) {
  return `data-app="${attr(app.id)}" style="${attr(appStyle(app))}"`;
}

export function icon(ctx, app, size, cls = 'icon') {
  if (app.assets.icon) {
    return `<img class="${cls}" src="${ctx.url(`assets/apps/${app.id}/icon.png`)}" width="${size}" height="${size}" alt="">`;
  }
  // Monogram: the app's initial on its accent, in the icon's shape.
  return `<span class="${cls} monogram" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.5)}px" aria-hidden="true">${esc(app.name.charAt(0))}</span>`;
}

export const beats = (app) => app.headline.map(esc).join(' ');
export const platform = (app) => `<span class="platform">${esc(PLATFORM[app.kind] || '')}</span>`;

export function ext(p) {
  const m = String(p).match(/\.[a-z0-9]+$/i);
  return m ? m[0].toLowerCase() : '';
}

// The icon index under the headline: every app's real icon, each jumping to its card.
export function appIndex(ctx, apps) {
  return `<ul class="index" aria-label="Jump to an app">${apps.map((a) =>
    `<li ${scope(a)}><a href="#app-${attr(a.id)}">${icon(ctx, a, 56, 'index-icon')}<span class="index-name">${esc(a.name)}</span></a></li>`).join('')}</ul>`;
}

// One app, whole: what it is, what's new, its screens, its film playing in place, its release notes.
export function showcase(ctx, app, { headingLevel = 3 } = {}) {
  const h = `h${headingLevel}`;
  const f = app.film;
  const meta = [
    app.version ? `<span>Version ${esc(app.version)}</span>` : '',
    `<span>Updated <time datetime="${attr(app.updated)}">${esc(date(app.updated))}</time></span>`,
    app.links.site ? `<a href="${attr(app.links.repo)}">Source<span class="sr"> of ${esc(app.name)} on GitHub</span></a>` : '',
  ].filter(Boolean).join('<span aria-hidden="true"> · </span>');

  const latest = app.latest ? `
      <div class="news">
        <p class="news-label">New in ${esc(app.latest.version)}: ${esc(app.latest.title)}</p>
        <ul class="news-list">${app.latest.highlights.map((x) => `<li><span class="hl-icon" aria-hidden="true">${esc(x.icon)}</span><span>${esc(x.title)}</span></li>`).join('')}</ul>
      </div>` : '';

  // Without the script, Watch opens the film file itself; with it, the film plays inside the card.
  const watch = f ? `<a class="watch" href="${attr(f.video)}" data-play><span class="play" aria-hidden="true"></span><span>Watch<span class="sr"> the ${esc(app.name)} film</span><span class="watch-len">, ${esc(duration(f.duration))}</span></span></a>` : '';
  const site = app.links.site
    ? `<a class="btn btn-quiet" href="${attr(app.links.site)}">Open the ${esc(app.name)} site</a>`
    : `<a class="btn btn-quiet" href="${attr(app.links.repo)}">${esc(app.name)} on GitHub</a>`;

  const notes = app.releases.length ? `
      <details class="notes">
        <summary>Release notes <span class="notes-count">${esc(String(app.releaseCount))}</span></summary>
        <ol class="history">${app.releases.map((r) => `<li><span class="v">${esc(r.version)}</span><time datetime="${attr(r.date)}">${esc(date(r.date))}</time><span>${esc(r.title)}</span></li>`).join('')}</ol>
      </details>` : '';

  // Scriptable banners carry the app's real screens on the right: the card shows that part.
  // Other banners are shown whole on their own ground.
  const fit = app.kind === 'scriptable' ? 'fit-screens' : 'fit-whole';
  const art = app.assets.banner
    ? `<img class="${fit}" src="${ctx.url(`assets/apps/${app.id}/banner${ext(app.assets.banner)}`)}" width="${app.bannerSize[0]}" height="${app.bannerSize[1]}" alt="${attr(`${app.name}: ${app.headline.join(' ')}`)}" loading="lazy">`
    : '';
  const filmData = f ? ` data-video="${attr(f.video)}" data-captions="${attr(f.captions || '')}" data-poster="${attr(f.poster || '')}" data-label="${attr(f.label || app.name)}" data-ratio="${f.width} / ${f.height}"` : '';
  const overlay = f ? `<button class="art-play" type="button" data-play aria-label="${attr(`Play the ${app.name} film, ${duration(f.duration)}`)}"><span class="play play-big" aria-hidden="true"></span></button>
      <button class="art-close" type="button" aria-label="Close the film" hidden><span aria-hidden="true">×</span></button>` : '';

  return `<li class="show" id="app-${attr(app.id)}" ${scope(app)} data-cat="${attr(app.category)}">
  <div class="show-body">
    <div class="show-top">${icon(ctx, app, 64)}${platform(app)}</div>
    <${h} class="show-name">${esc(app.name)}</${h}>
    <p class="show-beats">${beats(app)}</p>
    <p class="show-benefit">${esc(app.benefit || app.sentence)}</p>
    ${latest}
    <p class="show-meta">${meta}</p>
    <div class="show-actions">${watch}${site}</div>
    ${f && f.note ? `<p class="show-filmnote" hidden>${f.headline ? `<strong>${esc(f.headline)}.</strong> ` : ''}${esc(f.note)}</p>` : ''}
    ${notes}
  </div>
  <div class="show-art" style="background:${app.bannerGround || '#0E1116'}"${filmData}>
    ${art}
    ${overlay}
  </div>
</li>`;
}

export function releaseRow(ctx, app, r) {
  return `<li class="rel" ${scope(app)}>
  <time datetime="${attr(r.date)}">${esc(date(r.date))}</time>
  <a class="rel-app" href="#app-${attr(app.id)}">${icon(ctx, app, 24, 'rel-icon')}<span>${esc(app.name)}</span></a>
  <span class="rel-ver">${esc(r.version)}</span>
  <span class="rel-title">${esc(r.title)}</span>
</li>`;
}

// The palette mark (the logo): one rounded square per listed app, in catalog order.
export function paletteSvg(apps, size = 20, gap = 4, cols = apps.length) {
  const rows = Math.ceil(apps.length / cols);
  const w = cols * size + (cols - 1) * gap;
  const h = rows * size + (rows - 1) * gap;
  const r = size * 0.2237;
  const rects = apps.map((a, i) => {
    const x = (i % cols) * (size + gap);
    const y = Math.floor(i / cols) * (size + gap);
    return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r.toFixed(2)}" fill="${a.accent}"/>`;
  }).join('');
  return `<svg class="mark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" focusable="false">${rects}</svg>`;
}
