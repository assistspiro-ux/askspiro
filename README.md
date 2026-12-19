# Ask Spiro (non-production preview)

Static preview scaffold for [askspiro.com](https://askspiro.com) — Direction 3 “Dining Room Letter” design with Option D masthead.

## Stack

- Pure HTML / CSS / JavaScript (no build step)
- Self-hosted fonts in `/fonts`
- Question box posts to Web3Forms when `WEB3FORMS_ACCESS_KEY` is set in `js/config.js`

## Local preview

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/

## Verification

```bash
node scripts/verify.mjs
```

## Deploy

Cloudflare Pages: publish the repository root as a static site. `robots.txt` disallows all crawlers for this preview; each HTML page includes `noindex, nofollow`.