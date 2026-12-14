## Why

The second read-only audit (2026-12-14, `audit-round-39.md`, change `audit2-source-maps`) found three parsing defects in source navigation:
- Audit 7: `decodeURIComponent` in `src/shared/editor-link.ts` throws on a raw `%` in a source path (`src/50%.ts`), and `source.replace` in `src/sidebar/source-locator.ts` throws on a `null` source, which the source-map spec allows. Either one rejects the whole lookup, so Open in Sources and Open in editor fail for every component on that page.
- Audit 13: `FRAMEWORK_URL` in `src/shared/stack.ts` matches any path segment starting with `aurelia-`, so app code served from `/aurelia-admin/assets/index.js` counts as framework code and stack sites skip it.
- Audit 14: `src/shared/source-map.ts` decodes a 2- or 3-field mapping segment as if it had a line field; `dl` is `undefined`, the original line becomes `NaN` and every later line of the map is wrong.

Roadmap feature id: `audit2-source-maps` (roadmap "Next: round 39", item 5). Dependencies: none.

## What Changes

- Map sources that are not strings are skipped; a path that does not decode stays as it is.
- Framework frames need a package path: `@aurelia/`, `aurelia-<name>[@version]/dist/` or `/src/`, `node_modules`, `jspm_packages`, or the extension.
- A mapping segment without a line field maps the column only.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-source-navigation`: odd but valid source maps and app paths named `aurelia-*` keep navigation working.

## Impact

`src/shared/editor-link.ts`, `src/sidebar/source-locator.ts`, `src/shared/stack.ts`, `src/shared/source-map.ts`, tests `tests/editor-link*.spec.ts`, `tests/source-locator*.spec.ts`, `tests/stack*.spec.ts`, `tests/source-map*.spec.ts`. Shared by the panel, the sidebar and the hook bundle only where these modules are already imported; no pre-hook, manifest, permission or dependency change.
