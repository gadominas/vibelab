# VibeLab data

Two layers. People edit the **registry**; `tools/sync.mjs` writes the **content**; the site reads only content.

```
catalog/apps.json  ──sync──▶  content/apps/<id>.json      one snapshot per public app
(hand-edited)                 content/apps/<id>/icon.png  copied from the app's repository
                              content/apps/<id>/banner.png
                              content/catalog.json        listed apps, categories, lab stats
                              content/releases.json       every listed app's releases, newest first
```

## The registry: `catalog/apps.json`

Holds only what an app's repository cannot tell: which projects exist, where their clones are, whether they're shown, their shelf and position, and hand-written copy for projects that have no `header.json`. Every field is defined in [`schema/apps.schema.json`](../schema/apps.schema.json); editors that read `$schema` validate and autocomplete it.

- **`status`**: `listed` shows the app on the site. `unlisted` keeps a public project harvested and ready but hidden; flipping it to `listed` and rebuilding is all it takes.
- **Private projects stay out of this file**, because the repository is meant to be public. Add a project when its repository goes public. `visibility: private` exists for one case: a listed project whose repository later turns private. Set it, and sync deletes the snapshot and the project leaves the site.
- **`copy`** is required for every kind except `scriptable`. For a Scriptable app, prefer fixing copy in the app's own `docs/site/header.json` (so its README, banner and product site agree); a `copy` field here overrides just that field on VibeLab.
- **`order`** leaves gaps of 10, so inserting an app touches one line.

## The source files sync reads

Paths are relative to the app's clone at `$VIBELAB_SOURCES/<dir>` (default `../github_gadominas/<dir>`).

| Field in the snapshot | Scriptable apps | Other kinds |
| --- | --- | --- |
| `name`, `accent`, `headline`, `sentence`, `benefit`, `facts` | `docs/site/header.json` (`facts` split on ` · `) | registry `copy` |
| `description`, `topics` | `docs/site/repo.json` | registry `copy.description`, no topics |
| `links.site` | `docs/site/site.json` `url`, or registry `site` | `docs/site/site.json` if present, or registry `site` |
| `links.repo` | `https://github.com/<repo>` from the registry | same |
| `version` | `const VERSION` in the script | macOS: `CFBundleShortVersionString` in `Info.plist`; otherwise null |
| `latest`, `releases`, `releaseCount`, `updated`, `started` | `releases.json` (newest first) | no releases: `updated` is the last commit date, `started` the first |
| `assets.icon`, `assets.banner` | `docs/icon-1024.png`, `docs/banner.png` | registry `assets`, else the same defaults; `null` means none |
| `source` | the clone's short commit and its date | same |

These files are owned by each app's repository and its own process (app-blueprints' repository-site and release flow). VibeLab reads them and leaves them untouched.

## A snapshot: `content/apps/<id>.json`

```jsonc
{
  "id": "stockit", "name": "Stockit", "kind": "scriptable",
  "status": "listed", "category": "catch-up", "order": 30,
  "accent": "#34D399",
  "headline": ["Track.", "Read.", "Decide."],
  "sentence": "…", "benefit": "…", "facts": ["Free", "iPhone and iPad", "…"],
  "description": "…", "topics": ["…"],
  "links": { "site": "https://gadominas.github.io/StockIt/", "repo": "https://github.com/gadominas/StockIt" },
  "version": "1.29.0", "updated": "2026-11-29", "started": "2026-10-29", "releaseCount": 46,
  "latest": { "version": "1.29.0", "date": "2026-11-29", "title": "Pull to refresh", "highlights": [{ "icon": "⬇️", "title": "…", "text": "…" }] },
  "releases": [{ "version": "1.29.0", "date": "2026-11-29", "title": "Pull to refresh" }],
  "assets": { "icon": "apps/stockit/icon.png", "banner": "apps/stockit/banner.png" },
  "source": { "repo": "gadominas/StockIt", "branch": "main", "commit": "66701af", "commitDate": "2026-12-04" }
}
```

Asset paths are relative to `content/`. Snapshots carry no timestamps, so sync is deterministic: same clones in, same bytes out.

## Sync

```bash
node tools/sync.mjs              # every public app
node tools/sync.mjs vintly       # one app; catalog.json and releases.json are rebuilt too
node tools/sync.mjs --check      # change nothing; exit 1 if content/ differs from the clones
node tools/sync.mjs --strict     # also exit 1 on any warning
VIBELAB_SOURCES=~/code node tools/sync.mjs   # clones somewhere else
```

**Warnings and what they mean:**

| Warning | Meaning | Do |
| --- | --- | --- |
| `no clone at …` | The clone is missing; its committed snapshot is kept | Clone it next to the others, or set `VIBELAB_SOURCES` |
| `clone HEAD is not origin/<branch>` | The clone is behind or ahead of what was last fetched | `git -C <clone> pull`, then sync again |
| `clone is on "<x>"` | The clone is on another branch than the registry's | Check out the registry's branch, or fix the registry |
| `clone's origin is …` | The registry's `repo` disagrees with the clone's remote | Fix the registry; URLs are built from it |
| `clone has uncommitted changes` | Sync read files not yet pushed | Commit and push in the app first, or the site will show unreleased copy |
| `script VERSION … differs from releases.json` | The app's release is half done | Fix it in the app repository |
| `listed without an icon` | The site will show a monogram | Fine for web projects; otherwise add `docs/icon-1024.png` in the app |
| `no product site URL` | The app page's primary button falls back to GitHub | Fine for unlisted projects |

A snapshot whose app has left the registry (or turned private) is deleted by sync and reported by `--check`.
