# Deploying VibeLab to vibelab.page

The site is served by GitHub Pages from `gadominas/vibelab`, built and deployed by a GitHub Actions workflow, on the custom domain **vibelab.page**. Its DNS lives at Cloudflare. The site's own URL and base path are in [`site/site.json`](../site/site.json); every page, canonical link, sitemap and OG tag is built from it.

## Facts that shape the setup

- **`.page` is HTTPS-only.** The whole TLD is on the browsers' HSTS preload list (hstspreload.org: `page` is preloaded), so the site doesn't open until GitHub has issued its certificate.
- **Order matters.** GitHub says to verify the domain and add it to the repository *before* pointing DNS at GitHub; otherwise someone else could claim it. Never add a wildcard record (`*.vibelab.page`).
- **No CNAME file.** With an Actions deploy, GitHub ignores a `CNAME` file. The domain is set in the repository's Pages settings or through the API.
- **Cloudflare stays DNS only** (grey cloud) on the Pages records. This is recommended practice rather than something GitHub's docs state: GitHub checks that the records point at its own addresses before it requests the Let's Encrypt certificate, and Cloudflare's proxy would hide them.
- **A project-site domain affects only this repository.** The apps' product sites stay at `gadominas.github.io/<App>/`, and VibeLab streams their films from there (cross-origin, served with `access-control-allow-origin: *`).

## One-time setup

### 1. Verify the domain for the GitHub account (GitHub, then Cloudflare)

1. GitHub › your profile **Settings › Pages › Add a domain** › `vibelab.page` › **Add domain**. GitHub shows a TXT record.
2. Cloudflare › vibelab.page › **DNS › Records › Add record**: type `TXT`, name `_github-pages-challenge-gadominas`, content as shown by GitHub. TTL Auto.
3. Back on GitHub, **Verify**. DNS can take a few minutes, up to 24 hours. Keep the TXT record for good.

### 2. Turn Pages on for the repository, with the domain (GitHub)

In **gadominas/vibelab › Settings › Pages**, set **Source: GitHub Actions** and **Custom domain: `vibelab.page`**, then Save. Or, with `gh` logged in:

```bash
gh api -X POST repos/gadominas/vibelab/pages -f build_type=workflow
gh api -X PUT  repos/gadominas/vibelab/pages -f cname=vibelab.page
```

### 3. Point DNS at GitHub Pages (Cloudflare)

Remove any parking or default records on `@` and `www` first. Then add these, all with **Proxy status: DNS only**:

| Type | Name | Content |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `gadominas.github.io` |

GitHub redirects `www.vibelab.page` to `vibelab.page` once both resolve.

Check:

```bash
dig vibelab.page +short                 # the four 185.199.x.153 addresses
dig www.vibelab.page +short             # gadominas.github.io. then the same addresses
dig _github-pages-challenge-gadominas.vibelab.page TXT +short
```

### 4. HTTPS

Once DNS resolves, GitHub requests the certificate by itself; the Pages settings show a check mark when it's done (minutes, up to 24 hours). Then tick **Enforce HTTPS**, or `gh api -X PUT repos/gadominas/vibelab/pages -F https_enforced=true`. If nothing happens after a while, remove the custom domain, add it again and Save; that restarts the request.

### 5. The deploy workflow (phase 2)

`.github/workflows/site.yml` arrives with the site: on every push to `main` touching `content/`, `site/` or `tools/build.mjs`, it runs `node tools/build.mjs` and deploys `dist/` with `actions/upload-pages-artifact` and `actions/deploy-pages`. It never runs sync: CI has no clones. Until then the domain shows GitHub's 404, which is expected.

## Checklist

- [ ] Domain verified on the account (TXT record kept)
- [ ] Pages on, source GitHub Actions, custom domain `vibelab.page`
- [ ] Cloudflare: 4 A, 4 AAAA, `www` CNAME, all DNS only; no wildcard, no leftover `@` records
- [ ] Certificate issued, Enforce HTTPS on
- [ ] After the first deploy: `https://vibelab.page/` and `https://www.vibelab.page/` open on a phone, and a film plays with captions
