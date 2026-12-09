## Why

Open in editor, Open template and stack-site navigation fail with "Unsupported source map (index map)" or "No source map for …" on builds that ship index maps (some Rollup, esbuild and older webpack setups), that announce the map in a `SourceMap` HTTP header instead of a `sourceMappingURL` comment, or that define code in inline `<script>` blocks of the page. These are the last Open in editor gaps the guide lists. Closes backlog #79.

Roadmap feature id: `source-map-coverage` (roadmap "Next: round 31", item 6). Dependencies: none (alone in the source locator).

## What Changes

- Index maps: a map with `sections` is read by offsetting each section's mappings; a section with its own `url` is fetched once.
- `SourceMap` and the old `X-SourceMap` response headers are read when the script has no `sourceMappingURL` comment, from one `GET` of the script by the extension page (its text is used too).
- Inline scripts: code whose stack site or source text is in the document's own HTML is found in its inline `<script>` blocks, with a `sourceMappingURL` comment inside the block used for mapping.
- The messages for a script with no map at all stay; "Unsupported source map (index map)" stays only for a section whose `url` cannot be loaded.
- Aurelia 1 and Aurelia 2 alike (the locator is version-free).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: MODIFIED "Opening and feedback" (the index-map message only for a section that cannot be loaded; the missing-map text as shipped); ADDED "Index source maps", "Source map from the response header", "Inline script sources".

## Impact

`src/shared/source-map.ts` (`SourceMap` with sections), `src/sidebar/source-locator.ts` (`LocatorDeps`, `loadMap`, `findFunction`, `locate`), `src/sidebar/sidebar-debug-host.ts` (the one `fetch` site, returning the header), v2 fixture served files (one index-mapped script, one inline script), unit tests, e2e on the v2 fixture, guide Open in editor, Antora source navigation page. Panel-side only; not a recording path. No new permission (existing host permissions), dependency or pre-hook byte.
