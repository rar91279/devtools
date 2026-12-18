## Context

Code read on HEAD `eea83f81`. Contracts: architecture section 4 (the hook is evaluated in the page through `inspectedWindow.eval`; its public surface is `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__`, typed in `src/shared/types.ts`). No `types.ts` addition.

- `vite.config.mjs` hook mode: lib IIFE from `src/hook/index.ts`, `minify: 'esbuild'` (off under `--watch`), plugin `wrapHook()` wraps the chunk in `generateBundle`; no `build.target`, so Vite's default (`modules`: es2020, Chrome 87) applies. Pre-hook mode builds `src/prehook/prehook.ts` the same way.
- `manifest.json` `minimum_chrome_version` is `111`; the hook only runs in pages of a Chrome that loaded the extension.
- Sizes on HEAD: `build/hook.js` 249,715 bytes, `build/prehook.js` 3,737 bytes.

## Measure first

1. Bytes per module: in hook mode, a temporary `generateBundle` step logs `chunk.modules[id].renderedLength` for each module, sorted (no new dependency; remove it after measuring, or keep it behind `HOOK_SIZES=1` only if it stays under 10 lines). Record the top 15 in Results.
2. Target: build once with `build.target: 'chrome111'` and record the size change.
3. Leads to check, in order: unused exports and branches (`knip`-like reading, not a new tool: grep each exported hook function for callers); helpers written twice in hook modules (stack parsing, value previews, name lookup); `src/shared` modules pulled in for one constant; long literal text that the panel already holds.

Stop rule: if the leads give less than 3,000 bytes together, build what they give, record the gap in Results and the backlog, and do not rewrite working code for bytes.

## Decisions

**D1 Size bars in the build.** One `sizeBar(file, max)` plugin used by the hook (`hook.js`, 249,800) and pre-hook (`prehook.js`, 3,840) modes: in `generateBundle`, after `wrapHook`, `this.error("<file> is <n> bytes, over the <max>-byte bar")` when `Buffer.byteLength(chunk.code)` is above `max`. Watch builds (unminified) skip the check. The bars are the user's numbers; the check does not lower them after savings.

**D2 Target.** If the target measurement saves bytes and the hook unit tests and the hook e2e specs pass, set `build.target: 'chrome111'` in hook and pre-hook modes (the pre-hook must not grow; if it does, hook mode only).

**D3 Cuts.** Only cuts that keep every public hook method, its arguments and results. Each cut is its own commit naming the bytes saved. Merged duplicates keep their error handling. No renames of hook globals or message types (older panels and the stale-hook stamp depend on them only through the stamp, which changes anyway).

## Results

(filled by the Developer: module table, target result, each cut with bytes, final sizes)

## Risks

- A newer target emits syntax a page polyfill or a CSP-less eval path might trip on: none known for Chrome 111+, and the e2e suites run the real hook in Chrome.
- A cut that looks dead but is reached through a string method name from the panel (`hookCall(method)`): grep the panel and devtools page for the method name before removing any hook method; removing public methods is out of scope.
