## Why

Every time DevTools opens on an Aurelia page, the extension sends the whole page hook (459 509 bytes of readable code in the round 28 build) into every inspected frame and evaluates it, and Reload and profile injects it again; the page keeps that source text in its heap as long as it lives. The panel bundle has been minified since RC1; the hook never was. A smaller hook means a shorter install and less page memory per frame.

Roadmap feature id: `hook-minify` (roadmap "Next: round 30", item 2). Dependencies: `v1-require-as-names` first (build order); items 3-6 run their e2e on the minified hook.

## What Changes

- `bun run build` minifies `build/hook.js` with esbuild and `keepNames`, so any function or class name the hook shows or logs stays readable.
- `bun run start` (watch) keeps the hook readable for debugging.
- No hook source map is shipped. Same IIFE, same global, same install path; no user-visible change.
- Aurelia 1 and Aurelia 2 work as before (the same hook serves both).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `release-packaging`: ADDED "Minified page hook".

## Impact

`vite.config.mjs` (mode `hook`), a size check next to the pre-hook size check, `docs/team/architecture.md` §3.2. No source change in `src/hook`, no permission, dependency or pre-hook byte. Install path and page memory measured; recording cost measured to show no rise.
