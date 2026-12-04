// The frame both pages share: head, top bar and footer.

import { esc, attr, jsonLd, dateLong } from '../lib/format.mjs';
import { paletteSvg } from './partials.mjs';

export function layout(ctx, { path, title, description, body, og, ld = [] }) {
  const canonical = ctx.abs(path);
  const ogImage = og ? og.image : ctx.abs('assets/og.png');
  const ogAlt = og ? og.alt : 'The VibeLab palette: one coloured square for each app';
  const home = path === '' ? '' : ctx.url('');
  const nav = [['#apps', 'Apps'], ['#log', 'Lab log'], ['#how', 'How it\u2019s made']]
    .map(([href, label]) => `<a href="${home}${href}">${label}</a>`).join('');

  const footerApps = ctx.apps.map((a) =>
    `<li><a href="${attr(a.links.site || a.links.repo)}">${esc(a.name)}</a></li>`).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${attr(description)}">
<link rel="canonical" href="${attr(canonical)}">
<meta name="theme-color" content="#F4F5F2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#101513" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="VibeLab">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:url" content="${attr(canonical)}">
<meta property="og:image" content="${attr(ogImage)}">
<meta property="og:image:alt" content="${attr(ogAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${ctx.url('favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${ctx.url('favicon.png')}" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="${ctx.url('apple-touch-icon.png')}">
<link rel="preload" href="${ctx.url('assets/fonts/familjen-grotesk-latin.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${ctx.url('assets/fonts/albert-sans-latin.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${ctx.url('assets/site.css')}">
<script>document.documentElement.classList.add('js')</script>
<script src="${ctx.url('assets/site.js')}" defer></script>
${ld.map((x) => `<script type="application/ld+json">${jsonLd(x)}</script>`).join('\n')}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="bar">
  <div class="bar-in">
    <a class="brand" href="${ctx.url('')}" aria-label="VibeLab, home">${paletteSvg(ctx.apps, 9, 2, Math.ceil(ctx.apps.length / 2))}<span class="wordmark">VibeLab</span></a>
    <nav class="nav" aria-label="Main">${nav}</nav>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="foot-in">
    <div class="foot-brand">
      <p class="wordmark">VibeLab</p>
      <p class="foot-tag">Vibed apps.</p>
    </div>
    <nav class="foot-apps" aria-label="Product sites">
      <p class="foot-h">Product sites</p>
      <ul>${footerApps}</ul>
    </nav>
    <div class="foot-meta">
      <p><a href="https://github.com/gadominas">github.com/gadominas</a></p>
      <p>Built from the apps on ${esc(dateLong(ctx.builtOn))}.</p>
      <p>No cookies, no tracking.</p>
    </div>
  </div>
</footer>
</body>
</html>
`;
}
