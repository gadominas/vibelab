# VibeLab design

Scandinavian, minimal, joyful. A calm neutral room with lots of light, and the apps as the colourful things in it. Tokens live in [`site/styles/tokens.css`](../site/styles/tokens.css); this document is how to use them. Change a value there, never a copy of it here.

## Principles

1. **Air first.** Whitespace is the main material. Sections breathe (`--s-9` to `--s-10` between them on desktop, `--s-8` on phones). One idea per screenful.
2. **Neutral room, colourful objects.** The page is birch and snow (`--paper`, `--surface`, `--ink`). Colour comes from the apps' accents and screenshots, inside each app's own card. VibeLab's Fjord blue is for interaction only.
3. **Honest materials.** Real app icons, real screens, real release notes from `content/`. Keep to the apps' own pictures: their screens, icons and banners.
4. **Soft geometry.** Rounded corners everywhere (`--r-md` cards, `--r-icon` icons), one hairline (`--line`), flat surfaces. Shadow (`--shadow-lift`) appears only on hover or on something lifted.
5. **Joy in small moments.** One orchestrated moment on the page and motion that answers a touch. Delight lives in the details: the index icons rising into place, an icon lifting, a film starting right where its screens were.

## Type

- **Familjen Grotesk** (display) for the headline, page titles, app names and the wordmark: weight 600, `--tracking-display`, `--leading-tight`.
- **Albert Sans** (body) for everything else: 400 body, 500 labels, 600 emphasis.
- Scale: `--text-xs` … `--text-hero`. `--text-hero` appears once, on the home page. Body text keeps to `--measure`.
- App headline beats ("Scan. Read. Rate.") are set as they come, inline, in the app's `--accent-deep`.
- Sentence case for every heading and button.
- Fonts are self-hosted from `site/assets/fonts/` (from npm `@fontsource-variable/familjen-grotesk` and `@fontsource-variable/albert-sans` 5.3.0, the latin and latin-ext subsets with their `unicode-range`, and each licence beside the files). The page makes no request to any font host or CDN.
- Ship the latin and latin-ext subsets: several apps are Lithuanian.
- No sister app's site uses either face, and none should start to.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--paper` | #F4F5F2 | #101513 | page |
| `--surface` | #FFFFFF | #171D1B | cards |
| `--sunk` | #ECEEEA | #0B0F0E | wells, inactive chips |
| `--line` | #DDE1DC | #27302D | the hairline |
| `--ink` | #18201E | #EEF1EE | text, 15:1 and more |
| `--ink-2` | #47524E | #B8C1BD | secondary text |
| `--muted` | #66716D | #8C9692 | dates, captions, 4.6:1 at least |
| `--fjord` | #2450B8 | #8FB0FF | links, focus, primary button |

Light and dark follow the system (`prefers-color-scheme`). There is no toggle.

### Accent rules (many apps, one page)

Every app's accent (`accent` in its snapshot) is bright and made for a dark ground: as text on `--paper` they measure 1.3 to 3.9:1. So:

- **Where an accent may appear:** only inside an element scoped to that app (`data-app="<id>"` with inline `--accent`). That means the app's index icon, its showcase card, its palette square, its row in the release log and its column in the blueprint grid. One accent per scope.
- **As a fill or decoration:** the palette square, the Watch pill and play disc, a 3px rule, the "New in" box (`--accent-wash`, 12% over surface), chart marks.
- **As text:** use `--accent-deep`, never `--accent`. The build computes two per app, `--accent-deep-light` (OKLCH lightness lowered until 4.5:1 on light `--surface`) and `--accent-deep-dark` (raised until 4.5:1 on dark `--surface`), and `[data-app]` in the tokens picks the one for the current theme. The build fails if either misses 4.5:1.
- **Text on an accent fill:** `--on-accent`, computed per app as whichever of `#18201E` (light `--ink`) or `#FFFFFF` contrasts more. The pair is fixed in both themes, because accents stay bright in dark mode while `--ink` turns light. Only for bold text of 18px or more when the best pair is under 4.5:1 (VisionX's red reaches 4.2 with white).
- **Neighbouring cards** are ordered by `order` in the registry. When two adjacent accents are near-identical hues, change the order there, not the colours.

## Layout

- Max width `--page-max` (1200px), side padding `--gutter`. Content left-aligned; only the home hero may centre.
- App grid: 3 columns from 1024px, 2 from 640px, 1 below. Gap `--s-5`.
- Responsive from 360px wide, with no sideways scroll. Grid children get `min-width: 0`.
- **Phones first:** on a 360×740 phone the hero (headline, stats line, index) and the shelf chips leave room for the first card's screens on the first screen. The chips scroll sideways rather than wrap.

## Components

**Top bar.** Palette mark and wordmark left; Apps, Lab log, How it's made right. Sticky, `--paper` at 85% with backdrop blur; a hairline appears once the page scrolls.

**Index.** Under the hero's stats: every app's real icon (56px, `--r-icon`) with its name under it in `--text-xs`, in catalog order, each a jump to its card. Hover or focus lifts the icon 4px with `--shadow-lift` (`--ease-spring`). One row: it scrolls sideways on phones and spreads across the page on desktop.

**Showcase card** (`data-app`, `#app-<id>`): flat `--surface`, `--line` border, `--r-md`, `overflow: hidden`. Two equal columns on desktop (text left, art right); one column below 900px with the art on top: a Scriptable app's screens at 4:3 on tablets and square on phones, other banners whole at 16:9 on their ground. Text: icon 64px with the platform chip opposite; name in display 600 at `--text-xl`; headline beats inline in `--accent-deep`; `benefit` in `--ink-2`; the "New in" box on `--accent-wash` with the release title in `--accent-deep`; the meta row in `--muted` (absolute dates only: the site is rebuilt by hand, so "3 days ago" would go stale); the actions; then "Release notes" as a hairline-topped disclosure with a + that turns to −, its list scrolling inside 280px. The art sits on the banner's own ground colour. When the card is a link target, its border takes the accent and `--shadow-lift` appears.

**Watch.** A pill in the app's accent with `--on-accent` text and a play disc in `--on-accent` holding an accent triangle, labelled "Watch, 1 min". On the art, a 72px play disc in the accent, centred, scaling to 108% on hover.

**Film in the card.** The film replaces the art in place on black, with the browser's own controls and caption rendering, and a 40px round close button (white on black at 55%) at the top right. On desktop the card turns to one column while it plays, film on top at 16:9. Under Reduce Motion nothing animates on the way in or out.

**Monogram.** An app without an icon (`assets.icon: null`) gets its initial in display 600 on its accent, in the icon's shape, with `--on-accent` text.

**Platform chip.** From `kind`: scriptable → "iPhone · Scriptable", web → "Browser", macos → "Mac", ios → "iPhone", mobile → "iPhone · Android", concept → "In the making". `--sunk` background, `--r-pill`, `--text-xs`.

**Category chips.** One per category in `content/catalog.json`, plus All. Selected uses `--fjord-soft` and `--fjord` text. Filtering is instant and keeps the URL in step (`?c=family`).

**Buttons.** Primary: `--fjord` fill, `--on-fjord` text, `--r-sm`, 44px tall minimum. Secondary: `--line` border, `--ink` text, as "Open the BlogPulse site" beside Watch. Labels say where they go, with no trailing arrows.

**Release row.** Date (`--muted`, tabular figures), app icon at 24px and name (a jump to its card), version, title. Scoped with `data-app`, with a 3px accent rule on the left.

## Motion

- **The one moment:** the index icons rise into place one by one (40ms stagger, `--ease-spring`, `--t-slow`). It plays once per visit.
- **Answering motion:** an index icon lifting, chip selection, the play disc growing under the pointer. `--t-fast` or `--t-base`, `--ease`.
- Sections appear without scroll-triggered entrances.
- Under `prefers-reduced-motion` every duration is 0 (in the tokens) and the index appears already in place.

## Generated-page tells

These mark a page as template-made. Each comes with what VibeLab does instead:

| Tell | VibeLab does |
| --- | --- |
| An all-caps eyebrow label over every heading | A heading alone |
| One accented word in the headline | The headline in one colour (`--ink`) |
| Arrows appended to buttons | Labels that name the destination |
| Identical cards with identical shadows | Flat cards that differ by their app's real screens, icon and accent |
| A fade-in on every section | One orchestrated moment on the page |
| Cream and terracotta, or near-black with one acid accent | Birch neutrals and Fjord blue, with colour from the apps |
| Stock gradients and blobs | Real screens and icons |

## Quality floor

Visible `:focus-visible` rings (2px `--fjord`, 2px offset), a skip link, real `<a>` and `<button>` elements, `alt` on every image (the app's name and what the picture shows), `width` and `height` on every `<img>`, lazy loading below the fold, Lighthouse accessibility 100. Requests go only to the site itself and the lab's own product sites (films, their posters and captions): no fonts, analytics, trackers or embeds from anywhere else.
