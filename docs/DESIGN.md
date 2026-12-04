# VibeLab design

Scandinavian, minimal, joyful. A calm neutral room with lots of light, and the apps as the colourful things in it. Tokens live in [`site/styles/tokens.css`](../site/styles/tokens.css); this document is how to use them. Change a value there, never a copy of it here.

## Principles

1. **Air first.** Whitespace is the main material. Sections breathe (`--s-9` to `--s-10` between them on desktop, `--s-8` on phones). One idea per screenful.
2. **Neutral room, colourful objects.** The page is birch and snow (`--paper`, `--surface`, `--ink`). Colour comes from the apps' accents and screenshots, inside each app's own tile or page. VibeLab's Fjord blue is for interaction only.
3. **Honest materials.** Real app icons, real screens, real release notes from `content/`. Keep to the apps' own pictures: their screens, icons and banners.
4. **Soft geometry.** Rounded corners everywhere (`--r-md` tiles, `--r-icon` icons), one hairline (`--line`), flat surfaces. Shadow (`--shadow-lift`) appears only on hover or on something lifted.
5. **Joy in small moments.** One orchestrated moment per page and motion that answers a touch. Delight lives in the details: the palette mark assembling, an icon lifting, a tile warming to its app's colour.

## Type

- **Familjen Grotesk** (display) for the headline, page titles, app names and the wordmark: weight 600, `--tracking-display`, `--leading-tight`.
- **Albert Sans** (body) for everything else: 400 body, 500 labels, 600 emphasis.
- Scale: `--text-xs` … `--text-hero`. `--text-hero` appears once, on the home page. Body text keeps to `--measure`.
- App headline beats ("Scan. Read. Rate.") are set as they come, each beat on its own line on app pages, inline on tiles.
- Sentence case for every heading and button.
- Fonts are self-hosted from `site/assets/fonts/` (from npm `@fontsource-variable/familjen-grotesk` and `@fontsource-variable/albert-sans`, with each `OFL.txt` beside the files). The page makes no request to any font host or CDN.
- Ship the latin and latin-ext subsets: several apps are Lithuanian.
- No sister app's site uses either face, and none should start to.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--paper` | #F4F5F2 | #101513 | page |
| `--surface` | #FFFFFF | #171D1B | tiles, sheets |
| `--sunk` | #ECEEEA | #0B0F0E | wells, inactive chips |
| `--line` | #DDE1DC | #27302D | the hairline |
| `--ink` | #18201E | #EEF1EE | text, 15:1 and more |
| `--ink-2` | #47524E | #B8C1BD | secondary text |
| `--muted` | #66716D | #8C9692 | dates, captions, 4.6:1 at least |
| `--fjord` | #2450B8 | #8FB0FF | links, focus, primary button |

Light and dark follow the system (`prefers-color-scheme`). There is no toggle.

### Accent rules (many apps, one page)

Every app's accent (`accent` in its snapshot) is bright and made for a dark ground: as text on `--paper` they measure 1.3 to 3.9:1. So:

- **Where an accent may appear:** only inside an element scoped to that app (`data-app="<id>"` with inline `--accent`). That means the app's tile, its palette square, its row in the release log, and its own page. One accent per scope.
- **As a fill or decoration:** the palette square, a 4px rule, the hover wash (`--accent-wash`, 12% over surface), the app page's hero band, chart marks.
- **As text:** use `--accent-deep`, never `--accent`. The build computes `--accent-deep` per app by lowering the accent's OKLCH lightness until it reaches 4.5:1 on `--surface` (light) and raising it to 4.5:1 on `--surface` (dark).
- **Text on an accent fill:** `--on-accent`, computed per app as whichever of `#18201E` (light `--ink`) or `#FFFFFF` contrasts more. The pair is fixed in both themes, because accents stay bright in dark mode while `--ink` turns light. Only for bold text of 18px or more when the best pair is under 4.5:1 (VisionX's red reaches 4.2 with white).
- **Neighbouring tiles** are ordered by `order` in the registry. When two adjacent accents are near-identical hues, change the order there, not the colours.

## Layout

- Max width `--page-max` (1200px), side padding `--gutter`. Content left-aligned; only the home hero may centre.
- App grid: 3 columns from 1024px, 2 from 640px, 1 below. Gap `--s-5`.
- Responsive from 360px wide, with no sideways scroll. Grid children get `min-width: 0`.
- **Phones first:** on a phone the home hero (headline, stats line, palette) stays within about 60% of the first screen, so the first app tiles show without scrolling.

## Components

**Top bar.** Palette mark and wordmark left; Apps, Lab log, How it's made right. Sticky, `--paper` at 85% with backdrop blur; a hairline appears once the page scrolls.

**App tile** (`data-app`; the app's name is the link to `/apps/<id>/`, stretched over the whole tile with a pseudo-element, so the Watch button can sit above it as its own `<button>`):
icon 64px (`--r-icon`); name in display 600; headline beats inline in `--ink-2`; `benefit` as one line; a meta row with platform chip, version and "updated 29 Nov 2026" in `--muted` (absolute dates only: the site is rebuilt by hand, so "3 days ago" would go stale). A **Watch** button sits on the tile when the app has a film (see Film player); it is its own button, not part of the tile's link. Flat `--surface`, `--line` border, `--r-md`. On hover or focus the background warms to `--accent-wash`, the icon lifts 2px, and `--shadow-lift` appears (`--t-fast`, `--ease`).

**Fresh tile.** The app with the newest release spans two columns on desktop, showing its banner and its latest release's three highlights. The data decides it (`content/releases.json[0]`), never an editor.

**Monogram.** An app without an icon (`assets.icon: null`) gets its initial in display 600 on its accent, in the icon's shape, with `--on-accent` text.

**Platform chip.** From `kind`: scriptable → "iPhone · Scriptable", web → "Browser", macos → "Mac", ios → "iPhone", mobile → "iPhone · Android", concept → "In the making". `--sunk` background, `--r-pill`, `--text-xs`.

**Category chips.** One per category in `content/catalog.json`, plus All. Selected uses `--fjord-soft` and `--fjord` text. Filtering is instant and keeps the URL in step (`?c=family`).

**Buttons.** Primary: `--fjord` fill, `--on-fjord` text, `--r-sm`, 44px tall minimum. Secondary: `--line` border, `--ink` text. Labels say where they go: "Open the BlogPulse site", "Source on GitHub", with no trailing arrows.

**Film player.** A `<dialog>` on a `--ink` backdrop at 70%, holding a `--surface` sheet with `--r-lg` corners: the 16:9 film on the left at up to 760px wide, with the app's icon, name, headline beats, the film's story line and the two buttons beside it (stacked under the film on phones, where the sheet goes full-screen). The sheet is scoped to the app (`data-app`): a 4px accent rule along its top edge is the only accent. The Watch button is secondary style with a small play triangle drawn in CSS, labelled "Watch, 1 min". Opening it scales the sheet from 96% to 100% while the backdrop fades (`--t-base`, `--ease`); closing reverses it. Under Reduce Motion it simply appears. Captions use the browser's own rendering.

**Release row.** Date (`--muted`, tabular figures), app icon at 24px, app name, version, title. Scoped with `data-app`, with a 3px accent rule on the left.

## Motion

- **The one moment (home):** the palette squares drop into the mark one by one (40ms stagger, `--ease-spring`, `--t-slow`), then the headline settles. It plays once per visit.
- **Answering motion:** tile hover, chip selection, the film player opening and closing. `--t-fast` or `--t-base`, `--ease`.
- Sections appear without scroll-triggered entrances.
- Under `prefers-reduced-motion` every duration is 0 (in the tokens) and the palette appears already assembled.

## Generated-page tells

These mark a page as template-made. Each comes with what VibeLab does instead:

| Tell | VibeLab does |
| --- | --- |
| An all-caps eyebrow label over every heading | A heading alone |
| One accented word in the headline | The headline in one colour (`--ink`) |
| Arrows appended to buttons | Labels that name the destination |
| Identical cards with identical shadows | Flat tiles that differ by their app's icon and accent, plus the data-driven fresh tile |
| A fade-in on every section | One orchestrated moment per page |
| Cream and terracotta, or near-black with one acid accent | Birch neutrals and Fjord blue, with colour from the apps |
| Stock gradients and blobs | Real screens and icons |

## Quality floor

Visible `:focus-visible` rings (2px `--fjord`, 2px offset), a skip link, real `<a>` and `<button>` elements, `alt` on every image (the app's name and what the picture shows), `width` and `height` on every `<img>`, lazy loading below the fold, Lighthouse accessibility 100. Requests go only to the site itself and the lab's own product sites (films, their posters and captions): no fonts, analytics, trackers or embeds from anywhere else.
