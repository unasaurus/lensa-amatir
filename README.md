# Scenes

A small, static photo gallery for the web. No framework, no build step,
and no database: one HTML page, one stylesheet, one script, and a JSON
list of photographs.

Live at [scenes.unasaleansa.com](https://scenes.unasaleansa.com/), the
photography companion to [unasaleansa.com](https://unasaleansa.com/).

## Features

- **Mosaic layout** — photographs sit in a tight grid with larger
  feature tiles woven through it in a repeating rhythm. The order in
  the data file is the order on the page; certain positions
  automatically become feature tiles.
- **Lightbox** — clicking a photograph opens it large, at its natural
  aspect ratio, with a short description and a position counter.
  Navigate with the arrow buttons, keyboard arrows, or touch swipe;
  `Esc` closes. Full screen is available from a button on desktop and
  a double tap on mobile.
- **Links per photograph** — every photograph has its own address,
  built from its description: `#mirror-selfie`, `#obelix-sea-view-2`
  and so on. Opening a link goes straight to that photograph; clicking
  a tile updates the address, the browser Back button closes the
  lightbox, and the copy button in the lightbox copies the link.
- **Black-and-white toggle** — one button switches the mosaic between
  color and monochrome. The lightbox always stays in color.
- **Responsive** — the grid adapts from a six-column desktop layout to
  a simpler mobile arrangement with full-width feature photographs.
- **System theme** — dark by default, with a light variant that
  follows the visitor's operating system setting. No theme switcher.
- **Lightweight images** — only display-sized WebP variants are stored
  in this repository. Original camera files are kept elsewhere, so the
  repository stays small and no camera metadata (EXIF) is published.

## How it works

The page loads `data/photos.json`, builds the mosaic in the browser,
and picks the right image size for each tile. Each photograph exists in
three widths:

| File | Width | Used for |
| --- | --- | --- |
| `thumbs/name-480.webp` | 480 px | small mosaic tiles |
| `thumbs/name.webp` | 800 px | feature tiles |
| `thumbs/name-1600.webp` | 1600 px | lightbox |

The lightbox shows the already-loaded smaller image first, swaps in
the 1600 px variant when it arrives, and preloads the neighboring
photographs so navigation feels instant.

## Repository structure

```text
.
├── index.html              page shell: header, mosaic, lightbox, footer
├── 404.html                not-found page
├── assets/
│   ├── css/style.css       all styling
│   └── js/main.js          mosaic, hover labels, lightbox
├── data/
│   └── photos.json         the photograph list, in display order
├── thumbs/                 WebP display variants (see table above)
├── .github/
│   ├── scripts/            check_site.py, make_thumbs.py, og-preview.jpg.b64
│   └── workflows/          check.yml, thumbs.yml
├── favicon.svg             icon for light browser chrome
├── favicon-white.svg       icon for dark browser chrome
├── apple-touch-icon.png    home-screen icon
└── CNAME                   custom domain for GitHub Pages
```

## Adding a photograph

1. Export three WebP variants of the photograph into `thumbs/`,
   following the naming pattern in the table above. Strip EXIF
   metadata during export.
2. Add an entry to `data/photos.json` at the position where the
   photograph should appear:

   ```json
   {
     "src": "thumbs/kali-kebo.webp",
     "place": "Vacation",
     "description": "Camping at Kali Kebo."
   }
   ```

   - `src` — the 800 px variant; the other sizes are derived from
     this name.
   - `place` — a short label shown while hovering on desktop.
   - `description` — one line shown in the lightbox, and the source of
    the photograph's link (`#tilde-description`; a repeated description
    gets `-2`, `-3`, ...). The link falls back to `title` if present,
    then the file name, when the description is empty.

3. Commit and push. GitHub Pages republishes automatically.

To remove a photograph, delete its JSON entry and its three variant
files. To reorder, move entries within the JSON list.

## Automation

Two GitHub Actions workflows keep the repository in shape. Neither is
needed to preview the site locally.

- **Check site files** (`check.yml`) runs on every push to `main` and on
  pull requests. It syntax-checks the JavaScript in `assets/js/` with
  `node --check`, then runs `.github/scripts/check_site.py`: every local
  `src` in `data/photos.json` must be a flat `thumbs/name.webp` path
  (no duplicates) whose file exists together with its `-480` and
  `-1600` variants, no `src` may point at `photos/`, and the local
  stylesheet, script, and icons named in `index.html` must exist.
  External image URLs are skipped. The workflow only reads the
  repository.
- **Update share card** (`thumbs.yml`) runs when something under
  `.github/scripts/`, the workflow file itself, or `thumbs/*.webp`
  changes, and can be started by hand with `workflow_dispatch`. It
  decodes `og-preview.jpg.b64` into `thumbs/og-preview.jpg` (a white
  logo on a black background, 1099×1099) and commits the result back to
  `main` only if the image changed.

## Running your own copy

1. Fork this repository.
2. Replace the photographs: clear `thumbs/` and `data/photos.json`,
   then add your own following the steps above.
3. Make it yours in `index.html`: title, description, header name and
   link, footer, social link in the lightbox, and the Open Graph
   image (`thumbs/og-preview.jpg`).
4. Remove `CNAME`, or change it to your own domain.
5. In the fork's settings, enable GitHub Pages from the `main` branch.

There is nothing to install. To preview locally, serve the folder
with any static file server, for example:

```sh
python3 -m http.server
```

Then open <http://localhost:8000>. Opening `index.html` directly from
disk will not work, because the browser blocks loading the JSON file
that way.

One maintenance note: when `assets/css/style.css` or
`assets/js/main.js` changes, bump the `?v=` version in `index.html`
so returning visitors do not mix a new page with cached assets.

## License

The code in this repository is available under the MIT License.

All photographs are © Unas Aleansa, all rights reserved. They may not be copied, downloaded for reuse, redistributed, modified, or used commercially without written permission. This includes the WebP display versions stored in this repository.

The site name and logo are also © Unas Aleansa and are not covered by the code license. If you fork this project, replace the photographs and branding with your own.
