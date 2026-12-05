# Biblioteka Polska im. M. Reja w Kitchener — Project Guide

Static catalog website for **Polska Biblioteka im. Mikołaja Reja w Kitchener** (`66 Shanley St. Kitchener, ON N2H 3N9`), backed by public Google Sheets CSV exports and hosted on GitHub Pages.

## Live URLs & Repositories

- **Primary URL (root redirect):** `https://bibliotekareja.github.io/` (repo: `bibliotekareja/bibliotekareja.github.io`)
- **Catalog URL:** `https://bibliotekareja.github.io/biblioteka/` (repo: `bibliotekareja/biblioteka`, branch `main` / `/`)
- **Google Sheet ID (`script.js`):** `1zl6_bYFixtMKgmQr2JdjEunpFzvxB3pNQCYJPX8Jw2A` (owned by `bibliotekareja@gmail.com`, shared as *Anyone with the link → Viewer*)

## Architecture & Key Files

- `index.html`: Page shell in Polish (`lang="pl"`), 5-photo `.banner`, `.header-card` (name, Sunday hours, address), `.intro-box` (with `bibliotekareja@gmail.com`), two catalog tabs (`#tab-polish`, `#tab-foreign`), `#searchInput`, `#bookCount`, and `#bookList`.
- `style.css`: Vanilla CSS with zero build step. Banner images use `aspect-ratio: 11 / 5` (`max-height: 200px; min-height: 56px`) matching `440×200` assets; responsive mobile layout activates at `@media (max-width: 600px)`.
- `script.js`:
  - `CATALOG_TABS` maps `polish` (`Polska1`, `gid: '1517421410'`) and `foreign` (`Swiatowa 1`, `gid: '1647123130'`) and fetches both in parallel on load.
  - `parseCSVRows` parses RFC-4180 CSV; `detectColumns` handles both 1-row/2-row headers (`TYTUŁ`/`TYTUL`, `IMIĘ`/`IMIE`, `WYDANIA`/`ROK WYDANIA`/`ROK`) and headerless sheets (`Swiatowa 1` with `AUTOR` in row 1).
  - `normalizeString` folds diacritics including Polish `ł`/`Ł` for search.
  - `renderBooks` renders via `document.createElement` + `textContent` + `DocumentFragment` (never interpolate sheet data into `innerHTML`).
- `biblioteka-qr.png` / `biblioteka-qr.svg`: High-error-correction (`H`) QR codes pointing to `https://bibliotekareja.github.io/`.

## Guardrails & Conventions

- Keep the site 100% static HTML/CSS/JS with no build toolchain or bundler dependencies.
- Keep user-facing site copy in Polish (`lang="pl"`), matching the library's official wording.
- Never commit local `.xlsx` workbooks, temporary CSV exports, `headeraddendum.jpeg`, or personal Google Drive IDs (`.gitignore` excludes `*.xlsx`, `polska1-import.csv`, and `headeraddendum.jpeg`).
- Resize any banner photos to `440×200` using high-quality Lanczos interpolation (`ffmpeg ... flags=lanczos`) and frame signs/plaques cleanly inside the `11:5` crop.

## Verification & Deployment

1. **Test CSV parsing locally:** Run a Node check against `script.js` (`parseBooksFromCSV` and `normalizeString`) or serve locally with `python3 -m http.server` and verify rendered DOM in headless Chromium.
2. **Deploy:** Commit to `main` and `git push origin main` (GitHub Pages deploys automatically from `main`).
3. **Verify live build:** Check `gh api repos/bibliotekareja/biblioteka/pages/builds/latest --jq '{status, commit, error}'` and fetch with a cache-busting query (`?v=<sha>`) if needed.
