# VibeLab brand

## Name

**VibeLab**: one word, capital V, capital L, no space. Never "Vibe Lab", "Vibelab" or "VIBELAB". In running text it is just VibeLab, never "the VibeLab".

## Tagline

**Vibed apps.** Two words and a full stop. It shortens the owner's brief, "a vibed apps", and is open to change.

*Vibed* means made in conversation with AI coding agents: an idea described in plain words, built, used and refined until it feels right. The site says this once, at the top of How it's made. Everywhere else the apps speak for themselves.

## What VibeLab is

A small lab of apps, each made for one real job in someone's day: catching up on blogs, a child's school diary, pricing things to sell, keeping kids moving. VibeLab is the shelf they all sit on. Each app keeps its own name, colour and product site; VibeLab gives them one calm home and one voice for introducing them.

## Voice

Write like a friendly Scandinavian shopkeeper: warm, brief, honest about what a thing does.

- **Plain and concrete.** Say what goes in and what comes out. "Your stocks go in. The news around them comes out." Name the real thing: Strava, TAMO, Vinted, Scriptable.
- **Short.** One idea per sentence. Headlines are beats of one to three words ("Scan. Read. Rate.").
- **Joy through specifics.** A sneezing giraffe or a grill bar is delightful. Adjectives are not. Use exclamation marks rarely.
- **True to the version.** Every claim holds for the app as it is at its synced version. Numbers, dates and versions come from `content/`, never from memory.
- **Invented people, labelled as such.** Story characters come from each app's own scenario. VibeLab shows no testimonials, user counts or ratings.
- **British-leaning plain English** as in the apps: "summarised", "colour".

These words promise more than they show, so use concrete ones instead: *revolutionary, seamless, effortless, supercharge, unlock, game-changer, cutting-edge, leverage, empower, magic*.

## The mark: the palette

VibeLab's logo is **made from the apps**. It is a row (or a small grid) of rounded squares, one per listed app, in catalog order, each filled with that app's accent. Next to it sits the wordmark "VibeLab" in Familjen Grotesk 600.

- The mark is generated from `content/catalog.json` at build time, so it grows when an app is added. This is the brand's one piece of play: the lab's colour comes from its apps.
- **Favicon and small sizes** use a 2×2 grid of the first four listed apps' accents (catalog order, so it changes only when the order does), on `--paper`.
- **Mono version** (one colour, for print or a busy background) uses `--ink` squares at four opacities.
- Square corners use `--r-icon` (the iOS app icon curve), so the mark reads as "apps" at a glance.

## Colour of its own

VibeLab's own colour is **Fjord** (`--fjord`), a clear northern blue used only for links, focus rings and the primary button. The page is birch and snow neutrals; the joyful colour on the page comes from the apps' accents. Tokens: [`site/styles/tokens.css`](../site/styles/tokens.css). Rules: [DESIGN.md](DESIGN.md).

## Sister brands

Each app's name, accent, headline beats and icon belong to that app. They come from its own repository (`docs/site/header.json`, `docs/icon-1024.png`) and VibeLab shows them unchanged. Keep VibeLab's typefaces off the apps' pages and the apps' typefaces off VibeLab.
