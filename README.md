# daniele22-u.github.io

Personal portfolio of **Daniele Uras**, biomedical engineer (EEG, signal processing, machine learning).

**Live:** https://daniele22-u.github.io

## Stack

Plain HTML, CSS and JavaScript: no framework, no build step. GitHub Pages serves the files as they are (`.nojekyll` turns Jekyll off).

```
index.html            page content (English)
404.html              custom "signal lost" page for broken links (self-contained)
privacy.html          privacy notice (EN/IT)
robots.txt, sitemap.xml   search-engine basics
i18n.js               Italian translations + EN/IT switch
style.css             layout, themes (dark default, light toggle), responsive rules
main.js               canvas drawings: hero trial averaging, timeline, project waveforms (also used by project pages)
assets/
  og.png              1200×630 link-preview card (LinkedIn, WhatsApp, …)
  fonts/              self-hosted woff2 fonts + SIL OFL licences (no Google Fonts)
  img/                portrait used in About
  js/home.js          home page motion (Motion + anime.js), skills spectrum
  js/vendor/          Motion and anime.js, self-hosted ES modules (MIT, see LICENSES.txt)
  js/count.js         GoatCounter script, served locally
  favicon.svg
  Daniele_Uras_CV.pdf
```

## Motion

The hero is pinned while you scroll: `home.js` passes the scroll progress to `main.js`, which averages simulated trials (n = 1 → 128, noise falls as 1/√n) until the evoked response is clean. With reduced motion on, the final averaged state is shown and nothing is pinned. If `home.js` fails to load, the content stays visible.

To update the libraries, bundle only what is imported in `home.js`:

```bash
npm i motion animejs esbuild
echo "export { animate, inView, scroll, hover } from 'motion';" | npx esbuild --bundle --minify --format=esm --outfile=assets/js/vendor/motion.min.js
echo "export { animate, createTimeline, stagger, splitText, createDrawable } from 'animejs';" | npx esbuild --bundle --minify --format=esm --outfile=assets/js/vendor/anime.min.js
```

## Project pages

`projects/*.html` are generated from the content in `tools/build_projects.py` (EN + IT). Edit the text there and run:

```bash
python3 tools/build_projects.py
```

## Staging

The intro splash lives in `assets/js/splash.js` (shown when arriving from outside the site, not when navigating between its pages; skippable; off with reduced motion; add `?splash` to the URL to force it). To disable it, remove its `<script>` line at the top of `<body>` in `index.html`.

Changes can be previewed at `https://daniele22-u.github.io/staging/` before going live. `tools/stage.sh <source> staging` copies the site there with `noindex`, no visit counter and a red STAGING banner; `robots.txt` also blocks `/staging/`. Delete the folder once the changes are merged.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

A local server is recommended so that fonts and paths behave exactly as on GitHub Pages.

## Editing

- **Text:** edit `index.html` for English and the matching key in `i18n.js` for Italian. Elements with `data-i18n="key"` are translated.
- **Projects:** each card in the *Work* section is an `<article class="ch" data-wave="…">`. `data-wave` picks the animation in `main.js` (`gnn`, `icu`, `sea`, `nda`, `sleep`, `eeg`, `mri`, `cop`).
- **Cache:** after changing `style.css`, `main.js` or `i18n.js`, bump the `?v=` number on their tags in `index.html`, otherwise browsers may mix the new page with old cached files.
- **CV:** replace `assets/Daniele_Uras_CV.pdf`, keeping the same name.
- **Language:** `?lang=it` or `?lang=en` in the URL forces a language. Otherwise the site follows the last choice, then the browser language.
