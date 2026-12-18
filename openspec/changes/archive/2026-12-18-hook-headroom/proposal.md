## Why

`build/hook.js` is 249,715 bytes against the 249,800-byte bar (roadmap round 59 status), so every remaining hook-side backlog row (warnings attributed to components, update causes part 2, component time travel) is blocked: hook growth must be paid for by savings in the same round. Nothing enforces either bar today; QA reads the sizes by hand. This change frees hook bytes without changing behaviour and makes the build fail above the bars.

Feature id: `hook-headroom` (roadmap round 60 item 1; new backlog row "Hook headroom"). Dependencies: none.

## What Changes

- Measure first: bytes per source module in the minified hook bundle, and the effect of building for the manifest's `minimum_chrome_version` (111) instead of Vite's default target.
- Cut at least 3,000 bytes from `build/hook.js` with no behaviour change, from what the measurement finds: build target, dead code, helpers duplicated between hook modules, `src/shared` code the hook pulls in but does not use.
- The hook build fails when `build/hook.js` exceeds 249,800 bytes; the pre-hook build fails above 3,840 bytes. Each failure names the file, its size and the bar.

Aurelia 1: works as before; the hook is shared by both versions and the Aurelia 1 hook specs prove it unchanged.

## Capabilities

### Modified Capabilities
- `release-packaging`: built page scripts stay within their byte bars, enforced by the build.

## Impact

- `vite.config.mjs` (hook and pre-hook modes: size check, build target), hook modules the measurement points at (`src/hook/**`, shared helpers the hook imports).
- No new dependency, permission or manifest change; the pre-hook source is not changed (only its build gets the check).
- Unit tests stay green unchanged; the Aurelia 1 and Aurelia 2 hook e2e specs run against the smaller hook.
