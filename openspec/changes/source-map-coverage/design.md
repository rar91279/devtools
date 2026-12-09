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

## Findings
