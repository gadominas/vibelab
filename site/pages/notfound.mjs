import { layout } from './layout.mjs';
import { appIndex } from './partials.mjs';

export function notFound(ctx) {
  const body = `
<section class="hero lost" aria-labelledby="lost-title">
  <div class="wrap">
    <h1 id="lost-title" class="hero-title">Nothing here.</h1>
    <p class="hero-lead">That page doesn’t exist. Every app in the lab is one tap away.</p>
    ${appIndex(ctx, ctx.apps).replace(/href="#app-/g, `href="${ctx.url('')}#app-`)}
  </div>
</section>`;
  return layout(ctx, {
    path: '404.html',
    title: 'Not found · VibeLab',
    description: 'This page doesn’t exist. Every VibeLab app is one tap away.',
    body,
  });
}
