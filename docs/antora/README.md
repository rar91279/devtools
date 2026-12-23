# Aurelia DevTools user docs (Antora)

Antora component `aurelia-devtools`, version 2.0. Pages are in `modules/ROOT/pages`, the navigation in `modules/ROOT/nav.adoc`, and screenshots in `modules/ROOT/images`.

The look (Aurelia purple, dark mode that follows the system setting, header links, self-hosted Source Sans 3 and IBM Plex Mono under the SIL OFL, favicon) comes from `supplemental-ui/`, layered over the default Antora UI: `css/aurelia.css`, `font/`, `img/` and the `head-styles`, `head-icons`, `header-content` and `toolbar` (no home icon) partials.

Preview locally. Pushes to `main` that touch `docs/antora/` publish the site to GitHub Pages (`.github/workflows/docs-pages.yml`):

```bash
antora-tools watch docs/antora/antora-playbook.yml
```

`antora-tools` (the company CLI) bundles Antora 3.2. The playbook loads `@antora/lunr-extension` for the search box, so run `npm ci` in `docs/antora` once; then `npm run build` there builds the site (CI does the same). The output goes to `docs/antora/dist/` (ignored).

Regenerate the screenshots after UI changes:

```bash
bun run build
bun x playwright test --config=e2e/docs/playwright.config.ts
```

The spec `e2e/docs/screenshots.spec.ts` is not part of the default e2e run. It uses the bridged panel on an unminified build of the v2 fixture (port 4176), and real DevTools for the Elements pane and the Aurelia 1 fixture (port 4175).

These pages are the only full user guide: update them with every behaviour change. `docs/user-guide.md` is a short start with links to each page on the published site; add a line there when a page is added to `nav.adoc`. The release PDF is built from these pages.
