## Context

HEAD `a56caa41`. Checked at HEAD:
- `src/hook/apps.ts:7` `version: 1 | 2`, the only version the hook knows. `settings-page.ts:52` `aureliaVersion: number | null`, `:234` "Aurelia <n> on this page". `overview-tab.ts:83` `showVersion` only when apps differ or in a frame, `:96` `Aurelia ${app.version}`; `overview-tab.html:15` muted span.
- `plugins-tab.ts:20` own-tab rows `au:i18n`, `au:validation`; built-in panel `au:dialog` (`src/hook/plugins/dialog.ts:19`); `plugins-tab.html:25` detail header `<span class="plugins-title">`. `src/hook/plugins.ts:49` `head()` copies `id`, `label`, `order`, `builtIn`; `:165-171` registration from the window event.
- `src/shared/open-resource.ts:8-29` and `sidebar-debug-host.ts:263` already call `chrome.devtools.inspectedWindow.getResources` and read `script`, `document` and `sm-script` URLs; no new permission.
- Bytes at HEAD: `build/hook.js` 254,598 (bar 260,000), `hook-plugins.js` 16,707, pre-hook 3,714.

## Research (done in planning, 2026-12-22)

Built packages in `e2e/fixtures/aurelia-app/node_modules` (2.0.0-rc.2) and `e2e/fixtures/aurelia1-app/node_modules`:
- `grep` for semver string literals (`'x.y.z'`, `"x.y.z-rc.n"`) in `@aurelia/*/dist/esm/index.mjs`, `aurelia/dist/esm/index.mjs`, `aurelia-*/dist/*/aurelia-*.js` and `i18next/dist/esm/i18next.js`: no match. The only `version` fields are observer counters (`this.version = 0` in runtime and runtime-html, `_version` in aurelia-binding).
- No license or version banner at the top of any of these files; `index.mjs.map` `sources` are `../../src/*.ts` without a version.
- `~/Code/aurelia-core` and `../aurelia-core` are not on this machine; the built packages are what pages run, so they decide.
- Conclusion: the running code never states its version. Proof exists only in URLs DevTools already lists: the served script URL or the `sm-script` original URL, when the path names `<package>@<version>`. A bundled build (Vite build, webpack production, the two fixtures as built) has none: version unknown, nothing shown. Aurelia 1 is covered the same way (jspm, CDN, isolated installs); bundled Aurelia 1 apps stay unknown.
- Rejected sources: fetching `package.json` or a source map (a request to the app's server), `performance.getEntriesByType('resource')` in the page (hook bytes, a 250-entry buffer, misses source-mapped originals), Vite `?v=` hashes (a hash, not a version), `aurelia-script` bundle versions as Aurelia versions (the bundle's own version, not the framework's; shown only as the package `aurelia-script` if ever listed, not as "Aurelia x").

## Verify first

1. Unit, failing first in `tests/package-versions.spec.ts`, with real URL shapes: `https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs`, `https://unpkg.com/@aurelia/kernel@2.0.0-rc.2/dist/esm/index.mjs`, `https://esm.sh/@aurelia/runtime-html@2.0.0-rc.2`, `https://ga.jspm.io/npm:aurelia-framework@1.4.1/dist/native-modules/aurelia-framework.js`, `http://localhost:9000/jspm_packages/npm/aurelia-framework@1.4.1/aurelia-framework.js`, `http://localhost:5173/node_modules/.pnpm/@aurelia+kernel@2.0.0-rc.2/node_modules/@aurelia/kernel/dist/esm/index.dev.mjs`, the same with a peer suffix (`@aurelia+i18n@2.0.0-rc.2_i18next@23.0.0`), `node_modules/.bun/@aurelia+kernel@2.0.0-rc.2/...`, `webpack://app/./node_modules/.pnpm/aurelia-framework@1.4.1/node_modules/aurelia-framework/dist/native-modules/aurelia-framework.js`. Negative: `/node_modules/.vite/deps/aurelia.js?v=1a2b3c4d`, `/node_modules/@aurelia/kernel/dist/esm/index.mjs`, `/assets/index-4f2a.js`, `aurelia-fake@1.0.0`, an unknown package. Two URLs with different versions of one package: that package is unknown.
2. Check what Chrome lists as `sm-script` for a Vite dev server with prebundled deps (the user's server on 5173 may be read, never stopped or reused for tests): whether prebundled dep source maps name `node_modules/...` paths. Record the answer; it decides only the docs sentence, not the parser.
3. Measure the read: time of one `getResources` pass with the URL parse on the v2 fixture and on a page with at least 1,000 resources (synthetic unit input); record it. No hook bytes (check `build/hook.js` stays within +100 for D5).

## Decisions

**D1 Parser.** `packageVersions(urls: string[]): Map<string, { version: string; url: string }>`. Regex on each URL for `(@scope/name | @scope+name | name)@x.y.z(-prerelease)?` followed by `/`, `_`, `?`, `#` or the end, after `/`, `:` or the start; `+` turns into `/`. Only names on a fixed list: `aurelia`, `@aurelia/*`, `aurelia-*` packages the hook knows (framework, binding, templating, router, i18n, validation, store, dialog, and the v2 plugins). A package with more than one version is dropped.

**D2 Read.** `SidebarDebugHost.getPackageVersions()` lists `script` and `sm-script` URLs through `getResources` and parses them; no `getContent`. Called when Overview, Plugins or Settings is shown; cached per document (cleared on the existing navigation listener). The Elements pane reads it only when its Settings opens.

**D3 App version.** For Aurelia 2 the first of `@aurelia/runtime-html`, `@aurelia/kernel`, `aurelia`, `@aurelia/runtime`; for Aurelia 1 `aurelia-framework`. Used only when its major equals the detected version. One version for the page (several apps on one page share the resource list, so an exact version per app is not proven when two Aurelia copies load: then D1 drops it).

**D4 Where shown.** Settings footer: "Aurelia 2.0.0-rc.2 on this page" instead of "Aurelia 2 on this page", `title` "From <package> in <url>". Overview: the header shows "Aurelia 2.0.0-rc.2" when proven (the muted slot that shows "Aurelia N" when apps differ), same title; unproven keeps today's rule. Panel and pane headers keep "Aurelia N" (short; the exact version is one click away). UX expert reviews; ASK USER 1.

**D5 Plugins tab.** Map `au:dialog` to `@aurelia/dialog` or `aurelia-dialog`, `au:i18n` to `@aurelia/i18n` or `aurelia-i18n`, `au:validation` to `@aurelia/validation` or `aurelia-validation`, by detected version. The detail header shows a muted "<package> <version>" after the title when proven, title "From <url>". A registration (both the v2 window event and the legacy path) may carry `version`: a string of at most 32 characters, else ignored; `head()` passes it; the detail header shows "<version>, reported by the plugin". Cap: +100 bytes in `hook.js`. No row text in the list (noise rule); empty means hidden.

**D6 E2E.** The fixtures are bundled (version unknown): assert that the Settings footer still reads "Aurelia 2 on this page" and no version shows. Positive case on both fixtures without changing them: `context.route` serves the fixture's built entry script at a versioned path (Aurelia 2: rewrite the `index.html` script `src` to `/cdn/npm/aurelia@<version from the fixture's node_modules/aurelia/package.json>/app.js`; Aurelia 1: `/jspm_packages/npm/aurelia-framework@<its package.json version>/app.js`), so the URL tells the truth about the code it serves; assert the Settings footer and the Overview header show that version. Hosts: `panel.spec.ts` or `overview-devtools` and `aurelia1-devtools.spec.ts`. Plugins: one unit for each mapped row and for a reported `version`; e2e Plugins row version only with the routed URL on the v2 `?plugins` page if the route covers it, else unit only.

**D7 Agent tools not built.** `aurelia_read apps` runs in the page; the page cannot read the DevTools resource list, and reading `performance` entries costs hook bytes and misses source-mapped originals. Backlog row, deferred.

## Copy

- "Aurelia 2.0.0-rc.2 on this page"; title "From @aurelia/runtime-html in <url>"
- Overview header "Aurelia 2.0.0-rc.2"
- Plugins detail "@aurelia/i18n 2.0.0-rc.2"; "1.2.0, reported by the plugin"
- Guide: "DevTools shows the exact Aurelia version only when a loaded script URL names it, for example a CDN or jspm path or a pnpm dev server. A bundled app shows the major version only."

## Risks

- Coverage is narrow: most production apps are bundled and stay unknown. That is the honest answer, written in the guide.
- A URL that names a version but serves other code (a renamed file) would mislead; only package-shaped paths on the known list count.

## Verify results (2026-12-22, developer)

1. Parser, failing first (the module did not exist): `tests/package-versions.spec.ts` 29 pass with every URL shape from "Verify first" 1, the negatives, the two-versions rule, the major check and the plugin mapping. Two extra negatives: a version without a patch (`aurelia@2.0`) and a name that only ends in aurelia (`myaurelia@2.0.0`).
2. Vite dev server with prebundled deps (the user's server on 5173, read only): `/src/main.ts` imports `/node_modules/.vite/deps/aurelia_development.js?v=69558d12`; the dep entry maps are empty and the shared chunk maps list `../../@aurelia/kernel/src/utilities.ts` and the like, so Chrome lists flat `node_modules/@aurelia/kernel/src/...` originals without a version. A flat install (npm, Yarn, bun hoisted) therefore shows no exact version on a Vite dev server; a pnpm install resolves real paths under `node_modules/.pnpm/<name>@<version>/`, which the parser reads. The guide says so.
3. Read cost: parsing 1,001 URLs takes 0.2 to 0.9 ms (bun, three runs); the unit test bounds it at 50 ms. One `getResources` call per read, URLs only, never `getContent`. No install time and no hook code for the read. `hook.js` 254,598 to 254,698 bytes (+100, the cap) for the plugin `version` pass-through; `hook-plugins.js` 16,707 and pre-hook 3,714 unchanged.

Built as designed, with two decisions made while building:
- Cache: a found answer is kept until the page changes (cleared with the other per-document state in `onNavigated`); an empty answer is not kept, so source maps that attach after the first read still count. The cost of a repeated empty read is one `getResources` call.
- Reported version beats package version in the Plugins header, since only third-party plugins report one and built-in rows never do. An empty or blank `version` is left out like any other invalid value.

E2E (written, not run; QA runs it): `e2e/tests/package-versions-devtools.spec.ts`, both fixtures. As built: no Overview version, footer "Aurelia N on this page" without a title. Routed: the document's entry `src` is rewritten to `/cdn/npm/aurelia@<node_modules/aurelia version>/assets/...` (v2) or `/jspm_packages/npm/aurelia-framework@<its version>/app.js` (v1) and that prefix is served from the real files, so the URL names the version of the code it serves; the Overview header and the footer show "Aurelia <version>" with "From <package> in <url>" in the title. The Plugins version is unit only (the routed entry names only the core package).

## UX review (developer, against docs/team/design-constraints.md)

No separate UX expert could be started in this session; QA should look again in light, dark and the narrow Elements pane.
- Settings footer: the same muted line, only its text changes when proven; the tooltip says where the version comes from. No new line, button or badge.
- Overview: the version shows in the existing muted slot; with one app on a page it now shows when proven (it shows nothing otherwise), which answers "which Aurelia is this" without a click. Panel and pane headers stay "Aurelia N".
- Plugins: the version is muted text right after the bold title in the detail toolbar, cut with an ellipsis when narrow; the list rows do not change; nothing shows when nothing is known (empty means hidden).

## ASK USER 1 (default built)

Default kept: the exact version shows in the Settings footer and the Overview app header only, and only when proven; a single-app Overview now shows it too. The panel and pane headers keep "Aurelia N" with no tooltip change. Checked at 73892857: the footer (panel and Elements pane) and `appCards` already follow it; a unit test pins the single-app case (`tests/overview-tab.spec.ts`). No product code changed. If the user picks the alternative (the version also in the headers' tooltip), it is a small follow-up in the panel and pane header templates.

## ASK USER 3 (default built)

Default kept: a third-party plugin may pass its own `version` in its registration (optional, a non-blank string of at most 32 characters, else left out), shown in the Plugins detail header as "<version>, reported by the plugin". Checked at ad46851b: the hook passes it on the v2 register event and the legacy path (`src/hook/plugins.ts`, `tests/hook-plugins.spec.ts`), the header shows it (`tests/plugins-tab.spec.ts`), and the plugin-api and plugin-ui specs, the user guide and `plugins.adoc` describe it. Added end to end: both fixtures' Cart plugins register `version: '1.2.0'`, and `plugins-devtools.spec.ts` (Aurelia 2) and `aurelia1-devtools.spec.ts` (Aurelia 1) expect "Cart 1.2.0, reported by the plugin" and "V1 Cart 1.2.0, reported by the plugin" in the detail header (written, not run; QA rebuilds both fixtures first). The docs registration samples carry the field, and the `plugins.png` alt text names it; QA regenerates that screenshot. No product code changed. If the user declines, the field, its two template lines and the docs rows come out.
