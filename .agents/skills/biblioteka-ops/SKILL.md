---
name: biblioteka-ops
description: >-
  Project maintenance runbook for the Biblioteka Polska website. Use when exporting
  catalog sheets from local Excel workbooks, optimizing 440x200 banner images, or
  verifying live Google Sheets CSV loading and GitHub Pages builds.
---

# Biblioteka Maintenance Runbook

## 1. Export an `.xlsx` Tab to Importable CSV

When the user provides an updated `.xlsx` workbook (kept local and gitignored) and wants to update a tab on the live Google Sheet:

1. Inspect sheets inside the `.xlsx` zip (`xl/workbook.xml`, `xl/sharedStrings.xml`, `xl/worksheets/sheet*.xml`) to confirm the target tab name, column letters (`A`–`G`), and row count.
2. Export columns `A`–`G` to a gitignored CSV (e.g., `polska1-import.csv`) with UTF-8 encoding.
3. Verify `script.js` (`parseBooksFromCSV`) parses the exported CSV cleanly in Node before handing it to the user to import via Google Sheets **File → Import → Upload → Replace current sheet**.

## 2. Prepare `440×200` Banner Images

1. Check source dimensions with `ffprobe` and inspect the image to locate signs, plaques, or titles.
2. Crop to an `11:5` (`2.2:1`) region keeping signs visible, then scale to `440×200` with Lanczos interpolation:
   ```bash
   ffmpeg -y -i input.jpg -vf "crop=<w>:<h>:<x>:<y>,scale=440:200:flags=lanczos" -q:v 2 output.jpg
   ```
3. Visually inspect the resulting `440×200` image before committing.

## 3. Verify Live Site & Google Sheets

1. Confirm both live Google Sheet tabs (`gid=1517421410` and `gid=1647123130`) return HTTP 200 CSV and parse cleanly with `script.js`.
2. After pushing to `origin/main`, confirm the GitHub Pages build completes (`status: built`):
   ```bash
   gh api repos/bibliotekareja/biblioteka/pages/builds/latest --jq '{status, commit, error}'
   ```
3. Verify rendered output via local `python3 -m http.server` or live URL in headless Chromium.
