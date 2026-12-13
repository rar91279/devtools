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

D2 (audit 13). `FRAMEWORK_URL` becomes `/\/(?:@aurelia\/|aurelia-[\w-]+(?:@[^/]+)?\/(?:dist|src)\/|node_modules\/)|^chrome-extension:/`: an Aurelia 1 package (`aurelia-binding/dist/…`, also a CDN `aurelia-binding@2.5.4/dist/…`), any `@aurelia/` package, anything under `node_modules` (Vite's `/node_modules/.vite/deps/`) and the extension. `/aurelia-admin/assets/index.js` is app code.

D3 (audit 14). In `decoded()` a segment whose line field is missing (`dl === undefined`, 2 or 3 fields) maps the column only, like a 1-field segment: it returns `[column]` and leaves `source`, `originalLine` and `originalColumn` unchanged. A source delta in such a segment is not applied, since a segment is either 1, 4 or 5 fields by the spec.

## Risks / Trade-offs

- D2: a self-hosted Aurelia 1 copy outside `dist/` or `src/` (for example `/vendor/aurelia-binding.js`) now counts as app code; rare, and showing an extra frame is better than hiding app code.
- D3: a broken segment loses its own mapping instead of every later line.

## Results

(Filled in when built.)
