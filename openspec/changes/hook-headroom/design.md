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

Rendered bytes per module before minify (`HOOK_SIZES=1 bun x vite build --mode hook`, kept in the `sizeBar` plugin), top 15 on HEAD `6256404b`:

| Module | Bytes |
| --- | --- |
| install.ts | 41,904 |
| reactivity.ts | 27,276 |
| profiler.ts | 23,772 |
| timeline.ts | 23,763 |
| leaks.ts | 19,514 |
| component-info.ts | 17,911 |
| router.ts | 17,679 |
| services.ts | 15,887 |
| debug-values.ts | 15,771 |
| overlay.ts | 15,053 |
| store.ts | 14,194 |
| di-snapshot.ts | 13,730 |
| tree.ts | 13,722 |
| updates.ts | 12,748 |
| expression.ts | 12,322 |

Target: `build.target: 'chrome111'` saves 21 bytes in `hook.js` and takes `prehook.js` from 3,737 to 3,714 bytes; set in both modes (D2).

Dead exports were no lead: Rollup already drops unused exports, and public hook methods stay. The bytes came from repeated text in the minified output:

| Cut | Commit | Bytes |
| --- | --- | --- |
| Size bars (D1), checked by lowering the hook bar to 249,714: "hook.js is 249715 bytes, over the 249714-byte bar" | `d915a906` | 0 |
| Target chrome111 | `50a22474` | 21 |
| Framework name sets as one split template string (generator writes the same form) | `b4eb3b89` | 1,068 |
| One `errorText` helper for 22 modules | `70c2e3b0` | 895 |
| `Object.hasOwn` for own-property checks | `7c5e80e6` | 345 |
| `astKind` helper for expression node kinds | `1b7430be` | 442 |
| One template-parts loop in `unparseExpression` | `99373d34` | 171 |
| `componentNotFound()` for six hook calls | `7c5c2c98` | 106 |

Final: `build/hook.js` 246,667 bytes (3,048 freed, 3,133 under the bar), `build/prehook.js` 3,714 bytes.

Leads left for later, each small: the overlay and update-flash CSS templates keep their spaces (about 200 bytes if written compact), `Object.getOwnPropertyDescriptor(` appears 17 times and `Object.getPrototypeOf(` 24 times in the build.

## Risks

- A newer target emits syntax a page polyfill or a CSP-less eval path might trip on: none known for Chrome 111+, and the e2e suites run the real hook in Chrome.
- A cut that looks dead but is reached through a string method name from the panel (`hookCall(method)`): grep the panel and devtools page for the method name before removing any hook method; removing public methods is out of scope.
