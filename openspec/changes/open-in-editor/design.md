# Design

## Context

- Every Open in Sources action runs `inspect(fn)` through `inspectedWindow.eval` on a page-side lookup (`getComponentType`, `getRouteSource`, `getMessagingSource`) or, for stack sites, `chrome.devtools.panels.openResource(url, line, column)` (`openSite` in `sidebar-debug-host.ts`).
- There is no API that returns the location DevTools reveals for `inspect(fn)` without `chrome.debugger`, which we do not use (round rules).
- The v2 fixture ships source maps (`build.sourcemap: true`); Vite production maps list sources relative to the map file (`../../src/components/user-card.ts`).
- The manifest already has `host_permissions` for `http://*/*`, `https://*/*` and `file:///*`, so the devtools-side code can fetch maps cross-origin.
- `chrome.devtools.inspectedWindow.getResources()` lists the page's resources (`type: 'script'` for scripts) and `getContent` returns their text; it is part of the devtools API every devtools page has.

## Goals / Non-Goals

**Goals:** one click from a component, route, subscriber or error to the original file and line in the user's editor, configured once, safe by construction.

**Non-Goals:** native launching, `SourceMap:` header, index maps, inline scripts, HTML views.

## Decisions

**D1 Targets.** `EditorTarget = { kind: 'function'; eval: string } | { kind: 'site'; site: SourceSite }`. As built, the targets are `component` (id, name), `route` (id, hook target, component name), `messaging` (app, group, name, index) and `site`; the debug host builds the eval itself so no expression leaves it. Function targets reuse the existing page-side lookup expression and return `Function.prototype.toString.call(fn)` (cut to 200 KB) instead of calling `inspect`. Site targets come from stacks already parsed (Messaging subscribe sites, Timeline errors).

**D2 Find the function.** Scripts from `getResources()` (`type === 'script'`), content fetched lazily with `getContent` and cached by URL. The needle is the first 400 characters of the function text; the first script containing it wins, and its offset becomes a 0-based generated line and column. No match: D5 fallback.

**D3 Map.** The last `//# sourceMappingURL=` comment of the script; a `data:` URL is decoded in place, else the URL is resolved against the script URL and fetched. `src/shared/source-map.ts` decodes `mappings` once on the first lookup (source, line and column deltas carry across lines, so per-line laziness would still walk every earlier line; Base64 VLQ, hand-written, ~80 lines) and answers `originalPositionFor(line, column)` by binary search within the generated line, returning `{ source, line, column }` (1-based line, 1-based column for editors). Maps with `sections` return the error "Unsupported source map (index map)". Decoded maps are cached by URL; caches clear on `chrome.devtools.network.onNavigated`. As built, the script list, the content cache and the map cache live in `src/sidebar/source-locator.ts`, which takes `scripts()` and `fetchText()` from the debug host, so it is unit-tested without `chrome.*`.

**D4 Path.** `sourceRoot` + source resolved against the map URL. If the result is `http(s):`, its pathname (decoded, leading `/` removed, Vite prefixes `@fs/` handled) is project-relative; `webpack://<name>/` and `webpack:///` prefixes are stripped to a relative path; `file:` URLs and `/@fs/<abs>` give absolute paths. Relative paths are joined to the project root; `..` segments are resolved; the result must stay inside the root (case-insensitive compare on Windows drive paths), else "The source file is outside the project root." Backslashes are normalised to `/` for the template; Windows drive letters keep their colon.

**D5 Fallback by name.** Only for components: when D2 finds nothing, the custom element name and its PascalCase class name are matched against the basenames of all cached maps' `sources` (`user-card.ts`, `UserCard.ts`, `.js` variants). Exactly one match opens at line 1; several give "Several files match user-card: <first three>"; none gives "Could not find this code in the page's scripts.".

**D6 Template and presets.** Placeholders `{path}` (absolute, `/` separators, URI-encoded per segment for `http(s)` templates only), `{relativePath}`, `{line}`, `{column}`. Presets, in this order: JetBrains IDEs (the default, user decision 2026-12-04) `http://localhost:63342/api/file/{path}:{line}:{column}` (IDE built-in server; requires Settings > Build, Execution, Deployment > Debugger > "Allow unsigned requests", stated in the hint); VS Code `vscode://file/{path}:{line}:{column}`; Custom URL (the template field, required). Stored as `au-devtools.editor` = `{ root, preset, template }` JSON through the prefs helpers, synced by the existing `storage` event.

**D7 Opening.** `http(s)` URLs: `fetch(url, { mode: 'no-cors' })` from the extension page; success is assumed when the request does not throw. Other schemes: `window.open(url)` from the panel or sidebar page (task 1.1: in headless Chrome `window.open('vscode://…')` from the panel returns a window, opens no visible tab and leaves the panel working; whether the OS prompt appears could not be checked headless. A `null` result or a throw falls back to D8). Success announces "Opened <relativePath>:<line> in <editor name>".

**D8 Fallback when opening is impossible.** Copy `<absolute path>:<line>:<column>` to the clipboard and announce "Copied <relativePath>:<line>. Open it in your editor." (this is also the behaviour when the template opens nothing visible, which the extension cannot detect).

**D9 Availability.** The action is rendered wherever Open in Sources is, with the same availability rules. A Custom URL preset without a valid template is unavailable with "Set a URL template in Settings to open files in your editor.". The settings state and the one open path every view uses live in `src/sidebar/editor-opener.ts` (`IEditorOpener`), which announces every outcome. With no project root it stays focusable, `aria-disabled="true"`, title "Set a project root in Settings to open files in your editor.".

**D10 Where chrome.* is called.** `getResources`, `getContent` and `onNavigated` are called only in `sidebar-debug-host.ts` (architecture §1.5). `source-map.ts` and `editor-link.ts` are pure and unit-tested.

## Data flow

Page lookup -> function text or known site (eval) -> debug host: scripts (`getResources`) -> generated position -> map (fetch, decode) -> original source -> root join and guard -> template -> open (fetch or `window.open`) or clipboard.

## Aurelia 1 vs 2

Same availability as Open in Sources: v2 components, routes, subscribers and errors; v1 Messaging subscriber sites and error sites. v1 inspector components stay unavailable ("Not supported in Aurelia 1").

## Performance budget

| Item | Budget | Check |
|---|---|---|
| First open on the fixture (content + map fetch + decode) | ≤ 1.5 s | e2e timing (loose) |
| Later opens in the same page | ≤ 100 ms | unit with cached fakes |
| Memory | script texts and decoded maps cached per page, dropped on navigation | unit |
| Page cost | one eval returning a string; no hook change | - |

## Risks / Trade-offs

- [Identical function text in two bundles] -> the first match wins; rare for whole classes; documented.
- [Functions built at runtime or by `eval`] -> no script contains them; D5 fallback for components, else the clear error.
- [Custom URL schemes may be blocked or prompt] -> D7 spike, D8 clipboard fallback.
- [Opening arbitrary local paths] -> only paths inside the configured root are ever put into a URL (D4); the root is set by the user.
- [JetBrains built-in server needs a setting] -> said in the hint and the guide.
- [Production apps without maps] -> error "No source map for <script file>. Ship source maps to open the original file." linking nothing (R9).

## Open Questions

- Default preset: answered 2026-12-04, JetBrains IDEs.
