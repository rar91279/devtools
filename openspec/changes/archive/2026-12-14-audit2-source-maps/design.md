## Context

Audit file `audit-round-39.md`, change `audit2-source-maps`; HEAD `f2d320f2`. `editor-link.ts`: `decodeURIComponent(url.pathname)` near 74. `source-locator.ts`: `byName` near 128-137 (`nameMatches(entry, name)`), `templateFor` near 140-150 (`source.replace` near 146). `stack.ts`: `FRAMEWORK_URL` at 27, used by `appFrameFirst`. `source-map.ts`: `decoded()` near 85-102. Re-grep before editing.

## Goals / Non-Goals

**Goals:**
- One odd entry in one map never breaks navigation for the page.
- Stack sites skip framework code only.

**Non-Goals:**
- Validating source maps beyond what navigation needs.

## Decisions

D1 (audit 7). Every loop over `map.sources` in `source-locator.ts` skips an entry that is not a string (`typeof source !== 'string'`). The `sources` array itself is not filtered, because mapping segments refer to sources by index. In `editor-link.ts` a `safeDecode(text)` returns `decodeURIComponent(text)` or, when it throws, the raw text.

D2 (audit 13). `FRAMEWORK_URL` becomes `/\/(?:@aurelia\/|aurelia-[\w-]+(?:@[^/]+)?\/(?:dist|src)\/|node_modules\/|jspm_packages\/)|^chrome-extension:/`: an Aurelia 1 package (`aurelia-binding/dist/…`, also a CDN `aurelia-binding@2.5.4/dist/…`), any `@aurelia/` package, anything under `node_modules` (Vite's `/node_modules/.vite/deps/`) or `jspm_packages` (the Aurelia 1 jspm skeleton installs `jspm_packages/npm/aurelia-binding@1.7.3/aurelia-binding.js` with no `dist/`) and the extension. `/aurelia-admin/assets/index.js` is app code.

D3 (audit 14). In `decoded()` a segment whose line field is missing (`dl === undefined`, 2 or 3 fields) maps the column only, like a 1-field segment: it returns `[column]` and leaves `source`, `originalLine` and `originalColumn` unchanged. A source delta in such a segment is not applied, since a segment is either 1, 4 or 5 fields by the spec.

## Risks / Trade-offs

- D2: a self-hosted Aurelia 1 copy outside `dist/` or `src/` (for example `/vendor/aurelia-binding.js`) now counts as app code; rare, and showing an extra frame is better than hiding app code.
- D3: a broken segment loses its own mapping instead of every later line.

## Results

- Built in 978d6682 (audit 7 and 14) and 97f5eda0 (audit 13); docs and spec sync in the close commit.
- D1: `SourceMap.sources` and `OriginalPosition.source` are typed `(string | null)[]` / `string | null`, so the compiler finds every loop; `byName` and `templateFor` skip non-strings, an index-map section keeps a `null` source as `null`, and `sourcePath` uses `safeDecode`.
- D3, small deviation: the check is `doc === undefined` rather than `dl === undefined`, so a 3-field segment (line present, column missing) also maps the column only instead of turning later columns into `NaN`.
- D2 as designed. The user guide and the Antora Settings page now name the framework paths; no screenshot shows them.
- Tests: editor-link, source-locator, stack, source-map, stack-trace and hook-message-log specs 106/106, each new test failing first; `bun run lint` clean. E2E headless: aurelia1-devtools and aurelia1-hook 53/53; messaging-devtools, messaging, store-devtools, open-in-editor-devtools, sources-pane-devtools, member-sources-devtools and console-references-devtools 63 passed, 1 skipped.
- Sizes: hook.js 235,941 bytes (bar 249,800); pre-hook unchanged at 3753 bytes.
