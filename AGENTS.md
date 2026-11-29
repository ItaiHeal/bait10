# AGENTS.md — `bait10.co.il` Remake

## Mission & Context

This repository is for restoring and remaking **`bait10.co.il`** (*"איך לבנות בלי לטעות"*), the website of the late civil engineer **יונתן שחר** (Yonatan Shachar, B.Sc.).

- Two days before he passed away, he finished writing his book so anyone building or renovating a home could avoid costly contractor mistakes.
- His wish was to give the book away **for free** to anyone who needs it.
- The original site (built on TM WebsiteBuilder / Exai) went offline a few years ago; this repo currently holds a partial Wayback Machine snapshot and recovery scripts.
- **The owner has all original chapter PDFs** that are missing from the Wayback snapshot.

## Product Goal

Remake the site so it **keeps the original look, warmth, and feel** while fixing usability for modern visitors:

- **Preserve:** Hebrew RTL layout, color-coded pill navigation and chapter grouping, peaceful canal/garden header banner with the "יונתן שחר" logo, teal title bar (`איך לבנות בלי לטעות`), bulleted intro copy, left-column pinned "Did you know?" tip cards, author bio, and legal/copyright footer.
- **Improve:**
  - True mobile & tablet responsiveness (original hardcoded `viewport width=1240` and hover-only dropdowns).
  - Clean, reliable PDF reading & direct download on desktop and mobile (plus optional "download full book" or clear chapter labels).
  - Keyboard/touch-accessible dropdown menus (tap/click to open, not hover-only).
  - Fast, self-contained assets — zero runtime dependency on dead `cloudfront.net`, `exai.com`, or Universal Analytics (`UA-77943330-1`) URLs.
  - Clean SEO/Open Graph metadata in Hebrew so people searching for home-building help can still find the book.

## Original Site Structure (Reference)

Source reference: `bait10.co.il/index.html` (Wayback snapshot `2022-04-15`) and user screenshots.

### Navigation Bar (RTL, right → left) — 25 PDF Chapters + Guestbook

| # | Category (Pill) | Color | Chapters / Target |
|---|---|---|---|
| 1 | בית קיים | `#008000` (green) | `סדקים`, `נזילות`, `תוספות בניה`, `אסבסט` |
| 2 | בית חדש | `#1677a8` (blue) | `עבודות שלד`, `ממ"ד`, `איטומים`, `דלתות`, `אינסטלציה`, `חשמל` |
| 3 | בית חדש המשך | `#1677a8` (blue) | `טיח`, `ריצוף`, `שיש מטבח`, `צבע`, `אלומיניום`, `מזגנים` |
| 4 | נספחים | `#1677a8` (blue) | `קירות גבס`, `ניקוז סביב הבית`, `גג רעפים`, `בניה קלה`, `משטח מרפסת` |
| 5 | איך מקבלים את המחיר הטוב ביותר | `#dd1919` (red) | `איך מקבלים את המחיר הטוב ביותר` |
| 6 | התנעת הבניה | `#2c9b86` (teal) | `התנעת הבניה` |
| 7 | מסלולי בניה | `#b43e3e` (maroon) | `מסלולי הבניה`, `שלבי הבניה` |
| 8 | ספר אורחים למבקרי האתר | `#f99705` (amber) | Guestbook page (`/ספר-אורחים-למבקרי-האתר`) |

### Visual Tokens (from original CSS)

- **Fonts:** `Open Sans Hebrew` (body/UI), `Tinos` (serif accents) — load cleanly via Google Fonts or self-hosted `.woff2`.
- **Title bar:** `#408080` with white text.
- **Main content card:** `#e9e9e9` background, `#1e1f20`–`#262626` body text.
- **Left sidebar:** Vertical stack of pinned rounded "הידעתם..." ("Did you know?") construction-tip cards. (In Wayback, 6 of the tip images and the favicon/header image may still need extraction from older snapshots or clean HTML/CSS recreation.)

## Current Repository Layout

### Published Site (`docs/` — deploy directly via GitHub Pages `main /docs`)

- `docs/index.html` — Remade homepage preserving original colors, Giethoorn banner, circular logo, RTL pill menus, verbatim intro/bio/disclaimer, clickable chapter index, and pinned "הידעתם..." sidebar.
- `docs/reader.html` + `docs/js/reader.js` — Scrollable book-like PDF reader powered by locally bundled PDF.js (`docs/vendor/pdfjs/`), with lazy Retina canvas rendering, live page counter, zoom controls, collapsible TOC, prev/next chapter navigation, and optional PDF download.
- `docs/guestbook.html` — Guestbook / memorial page (`ספר אורחים למבקרי האתר`).
- `docs/css/style.css` — Responsive RTL stylesheet using the exact original palette.
- `docs/js/chapters.js` — Single source of truth for the 8 nav groups, 25 chapter PDFs, and 9 unique pinned tip cards.
- `docs/js/nav.js` — Accessible RTL pill navigation bar (desktop hover + click/touch + mobile accordion).
- `docs/pdfs/` — All 25 canonical chapter PDFs (with the 8 updated `חדשים 20.5.16/` files overriding earlier copies) + `odot.pdf`, stored under clean ASCII slugs to avoid Unicode path issues on GitHub Pages (downloads preserve original Hebrew filenames via the `download` attribute).
- `docs/assets/images/` — Optimized Giethoorn banner (`header-banner.jpg`), circular logo (`logo.png`), and all 15 original pinned tip PNGs (`tips/001.png`–`015.png`).
- `docs/vendor/pdfjs/` — Self-hosted `pdf.min.mjs` + `pdf.worker.min.mjs` (v4.10.38) for zero external JS dependency rot.
- `docs/.nojekyll` — Disables Jekyll processing on GitHub Pages.

### Archival Reference (kept outside `docs/`)

- `bait10.co.il/index.html` — Archived Wayback homepage HTML (read-only reference).
- `scripts/` — Earlier Wayback Machine mirroring scripts and `urls.txt`.
- `manifest.json`, `README.txt`, `*.log`, `bait10-mirror.zip` — Artifacts from earlier mirror runs.

## Engineering & Hosting Direction

- **Target hosting: GitHub Pages** (Settings → Pages → Source: `main` / `/docs`) — plain static site (HTML + CSS + minimal vanilla JS), free, zero ops, custom domain support (`CNAME`), direct PDF hosting, git-backed forever. All asset/PDF paths are relative so the site works identically on `<user>.github.io/<repo>/`, custom domains, and local preview.
- Avoid heavy frameworks, build pipelines, databases, or paid services unless explicitly requested.
- Guestbook (`ספר אורחים למבקרי האתר`): static hosting has no server backend — currently displays a memorial/visitor page and can be wired to a Google Form embed or Giscus whenever desired.
## Guardrails for Agents

1. **Respect the text.** Keep Yonatan Shachar's Hebrew writing, bio, disclaimer, and copyright (`כל הזכויות שמורות ליונתן שחר ©`) verbatim unless the owner explicitly asks to edit them.
2. **Preserve the archive.** Treat `bait10.co.il/index.html` and original snapshots as read-only reference; build the new site in a clean directory (or separate branch/folder agreed with the owner) until cutover.
3. **Hebrew RTL first.** Always set `<html lang="he" dir="rtl">`, test logical spacing/margins, and verify punctuation/bullets render cleanly in RTL.
4. **Zero broken links or external rot.** Every image, font, icon, and PDF must be local (or a rock-solid standard font CDN with local fallback) — never leave `cloudfront.net` or `exai.com` URLs in the rebuilt site.
5. **Visual verification.** Any layout or styling change must be checked in a real browser at both desktop (~1280px) and mobile (~390px) widths, with dropdowns opened and PDF links verified.
6. **Do not commit, push, or delete archival files** unless the owner asks.
