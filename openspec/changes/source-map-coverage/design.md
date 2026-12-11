# Design

## Context

HEAD `8cc1a3a6` (names binding, lines not). `source-map.ts`: `INDEX_MAP_ERROR` (:1), `SourceMap` (:43) throws it when `raw.sections` is set (:47), decodes lines lazily (`decoded`), `sourceMappingUrl(script)` (:89) reads the last comment, `readDataUrl` (:94). `source-locator.ts`: `LocatorDeps` (:11) with `scripts()` (resources from `getResources`) and `fetchText(url)` (:13); `findFunction` (:64) searches script texts; `locate` (:77) maps a URL position; `byName` (:89) and `templateFor` (:102) list map sources; `loadMap` (:142-153) reads only the comment and returns `NO_SOURCE_MAP`, `MAP_NOT_LOADED` or `INDEX_MAP_ERROR`. Stack frames of an inline script carry the document URL and a line counted in the HTML.

## Decisions

**D1 Index maps.** `SourceMap` accepts `sections`: each `{ offset: { line, column }, map }` is decoded and its segments shifted (line by `offset.line`, column by `offset.column` on the section's first line only); source indexes are shifted by the count of sources before it; `sources` is the concatenation; sections are sorted by offset. A section with `url` instead of `map` is loaded by the locator first (one fetch, cached in `maps`); if it fails, `INDEX_MAP_ERROR` as today. `sourceRoot` per section is folded into its sources.

**D2 Header.** `LocatorDeps.fetchText(url)` becomes `fetchScript(url): Promise<{ text: string | null; sourceMap: string | null }>`; `sidebar-debug-host.ts` reads `response.headers.get('SourceMap') ?? response.headers.get('X-SourceMap')`. `loadMap` uses the comment first, then the header; a script known from `getResources` without a comment is fetched once for the header (cached per page with the other texts). No request is made while a comment exists.

**D3 Inline scripts.** `scripts()` also returns the document resource (`type: 'document'`) split into its inline `<script>` blocks (no `src`): each block is a `ScriptSource` with the document URL, a line offset and a column offset of its first character. `findFunction` and `locate` add the offset; `loadMap` reads a `sourceMappingURL` comment inside the block, resolved against the document URL. First task: confirm `getResources` returns the document with `getContent` in the panel's inspected frame; record it in Findings.

**D4 Messages.** "No source map for <file>. Turn on source maps in your build to open the original file." stays for a script with neither comment nor header (the current spec text "Ship source maps …" is corrected to the shipped text in the MODIFIED requirement).

**D5 Fixture.** The v2 fixture gets one small extra built script with a two-section index map (checked in under the fixture's `public/` with its map, generated once by a script in `e2e/fixtures/aurelia-app/scripts/`) whose function a fixture component calls, and one inline `<script>` with a helper and an inline map. First task: check whether the e2e static server can send a `SourceMap` header (else the header case is unit-only; recorded here).

ASK USER default: the header is read by one `GET` of the script from the extension page (existing host permissions, cached per page).

## Measurement

Not a recording path. Open in editor time on the v2 fixture for `user-card` (panel `performance.now` from the click to the announced result, median of 7) before and after: must not rise beyond noise (no extra request when a comment exists).

## Results

Open in editor for `user-card` on the v2 fixture, real DevTools headless, click to announcement, each of 7 clicks on a fresh page load (`MEASURE=1` case in `e2e/tests/open-in-editor-devtools.spec.ts`):

| | First click (cold page) | Median of 7 |
| --- | --- | --- |
| Before (`38f08450`), 3 runs | 122.8, 123.6, 117.5 ms | 60.3, 64.9, 71.4 ms |
| After, first version, 3 runs | 126.3, 131.2, 131.7 ms | 65.7, 77.8, 90.7 ms |
| After, HTML searched last and known maps skip the resource list, 3 runs | 121.9, 126.6, 126.2 ms | 65.0, 61.7, 79.8 ms |

The single values spread from 43 to 106 ms in every run, so the final medians are within noise of the baseline. The first version read the page's HTML before the bundle (the document comes first in `getResources`) and asked for the resource list once more per locate; both were removed. No request is made for a script with a `sourceMappingURL` comment (unit test "No request while a comment exists").

## Findings

- `getResources` in the panel's inspected frame returns the document (`type: 'document'`, the page URL) and `getContent` gives the HTML as served (checked in real DevTools on the v2 fixture). The resource list also holds the extension's own content scripts.
- The e2e static server (Vite preview) can send a `SourceMap` header: a small `configurePreviewServer` middleware in the fixture's `vite.config.ts` sets it for `/indexed/indexed.js`, so the header case is covered end to end, together with the index map.
- D3 was built inside the locator rather than in `scripts()`: the hosts only mark the document (`document: true`), and the locator splits its HTML into inline blocks. Both hosts (`devtools.ts` and `sidebar-debug-host.ts`) stay one line each, and `findFunction` finds code in the HTML at its HTML position without offsets.
- D2: `LocatorDeps` keeps `fetchText` for maps and adds `fetchScript` (`src/shared/editor-link.ts`); the response of one request serves both the text of a script outside the resource list and its header.
- An index map with an empty `sections` list is now a valid map with no mappings ("Could not find this code …"), not "Unsupported source map (index map)".
- A section loaded by `url` resolves its sources against the index map, not against the section's own file (a `shortcut:` comment in `source-locator.ts`); tools write both in one folder.
- Stack frames of a thrown inline script carry the page URL and the line in the HTML, as expected; the e2e throws from a timer so the frame is the inline function.
- The fixture's originals (`src/indexed/*.js`, `src/inline/inline-helper.js`) are turned into `public/indexed/*` and the inline block of `index.html` by `scripts/source-maps.ts`.
- Aurelia 1: no e2e; the locator is version-free and the v1 fixture's webpack build has no index map, header or inline map to test.
- Senior Engineer review (self-review): no should-fix findings. Noted, not changed: the inline block scan is a regex, so a `</script>` inside a JavaScript string of an inline block ends the block early (the browser does the same); a block without a map names the page URL in "No source map for …".
