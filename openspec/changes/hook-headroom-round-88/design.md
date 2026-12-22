## Context

HEAD `c494507b`, `dist/` current. `build/hook.js` 259,648 of 260,000; `hook-plugins.js` 16,707 of 20,000; pre-hook 3,714 of 4,096. Earlier cuts: round 60 `hook-headroom` (-3,048: build target, merged duplicates) and the round 80 merges; this round does not repeat them.

Measured at HEAD (`HOOK_SIZES=1`, all modules, rendered length before minify-wide renames):
- Largest: `install.ts` 43,444, `reactivity.ts` 29,210, `timeline.ts` 25,444, `profiler.ts` 23,660, `leaks.ts` 19,624, `services.ts` 17,692, `router.ts` 17,567, `component-info.ts` 16,420, `debug-values.ts` 15,702, `agent-tools.ts` 15,520, `overlay.ts` 15,117, `di-snapshot.ts` 14,621, `store.ts` 14,115, `updates.ts` 13,944, `tree.ts` 13,909, `expression.ts` 11,509, `v1.ts` 10,750, `resources.ts` 10,118, `framework-names.ts` 9,492.
- Prose strings in the built `hook.js`: about 5.2 KB in all, most of it agent tool descriptions and error texts that a reader needs; moving them panel-side would change what agents and the console read, so they are not the main lever.
- `framework-names.ts`: `FRAMEWORK_NAMES` 463 names, 8,253 characters joined; `FRAMEWORK_RESOURCES` 46 entries, 1,118 characters. A word dictionary over the CamelCase words of `FRAMEWORK_NAMES` saves about 3,270 characters before the decoder (scratch estimate: top 40 words, cost of the dictionary included). `FRAMEWORK_RESOURCES` saves nothing that way.
- `getNodeBindingInfo` (`install.ts:956-1056`, about 100 source lines): readers at HEAD are `component-info.ts:145` (reads `overrideContext` only, through `hooks.getNodeBindingInfo`) and the method-name pin (`tests/hook-api-names.spec.ts`). No panel, sidebar, sources, agent-tool, e2e or guide reader of `bindings`, `interpolations` or `nearestComponent` was found.
- Duplicates (`grep -E "^(export )?(const|function) <name>"` over `src/hook`): `deepStack` in `creations.ts` and `origins.ts` (frame limit +8 vs +10, otherwise equal); `isFramework` in `message-log.ts` and `messaging.ts` (identical); `isObject` in `property-path.ts` and `scope-chain.ts` (identical), a third narrower one in `plugins.ts`; `kebab` in `reactivity.ts` and `v1.ts` (different rules, not merged).
- Not chosen: moving modules into `hook-plugins.js`. Its 3,293 free bytes would not hold any on-demand module large enough to matter (`memory.ts` 5,512, `template-snapshot.ts` 8,908), and `agent-tools.ts` must answer agents without the panel. A new on-demand file would be an unbarred bypass of the user's bars.

## Verify first

1. Run `HOOK_SIZES=1 bun run build` and note `hook.js` at the start of the change.
2. H1: `tmp/aurelia` may not be checked out. If it is not, add the encoding to the generator's write step and re-encode the current list from `framework-names.ts` once (a small script step or a `--from-current` switch), so the set does not change this round. A unit test compares the decoded set with the current plain list (kept as a test fixture under `tests/`, not in the bundle): same size, same names.
3. H2: grep every reader of `getNodeBindingInfo` and of the field names `interpolations`, `nearestComponent` and `bindings` on its result in `src/`, `tests/`, `e2e/`, `e2e/docs/`, `docs/` and the agent tools. Remove only what nothing reads. The method name stays (pinned).
4. H3: diff each duplicate pair; merge only identical behaviour (the `deepStack` frame margin: keep the larger one, +10, and say so).
5. After each step: `bun run build`, note the bytes; the unit tests of the touched modules stay green.

## Decisions

**D1 Order and stop.** H1, then H2, then H3, then H4 only while the total is under 3,000. Each step is its own commit with "hook.js <before> -> <after> (-n)" in the body. A step that saves under 20 bytes is dropped.

**D2 Word coding (H1).** Generator output: a dictionary string of words and a coded list where each dictionary word is one character from a set the names never use (checked by the generator, which fails if a name contains a code character). Decoding once at module load: split the coded list, replace each code character by its word, build the `Set`. `FRAMEWORK_NAMES` keeps its name, type and contents; `FRAMEWORK_RESOURCES` and `V1_FRAMEWORK_NAMES` stay plain. Decode cost is one pass over about 5 KB at install, well under 1 ms; QA's `HOOK_MEASURE` install time shows it.

**D3 getNodeBindingInfo (H2).** Keeps its name and signature. It returns the same object shape minus the parts no reader uses, or `{ overrideContext }`; the error branch stays. If the verify step finds any reader of the removed fields, that part stays and the step reports it.

**D4 Shared helpers (H3).** One home per helper: the module that already exports related helpers (`origins.ts` for `deepStack` and `callerStack`, `messaging.ts` or a tiny `src/hook/names.ts` for `isFramework`, `natives.ts` for `isObject`). No behaviour change; imports only.

**D5 No bar change.** The bars stay at 260,000 / 20,000 / 4,096. If the round ends under -3,000, the Results say what was tried and why it stopped; nothing is raised.

## Copy

None. No visible text changes; error texts stay word for word.

## Risks

- A minified app whose framework class names are mangled: unchanged, the set holds the same names as before.
- Third-party scripts calling `getNodeBindingInfo` from the console: undocumented; the method stays and still returns `overrideContext`.
- Decode at install time: measured by QA (`HOOK_MEASURE` A/B install time and heap).

## Verify results

1. Start: `hook.js` 259,641 after round 87's follow-ups (259,648 at the plan; 6f584959 saved 7).
2. H1: `tmp/aurelia` is checked out (af62886); the generator reproduces the current list unchanged, so no re-encode switch was needed. The encoder lives in `scripts/framework-names-code.ts`; the plain list is the fixture `tests/fixtures/framework-names.txt`. Front coding (a digit for the prefix shared with the name before) was added to the word coding because the 25 safe code characters alone saved about 2,900 characters.
3. H2: readers of `getNodeBindingInfo` are `component-info.ts` (`overrideContext` only) and the method-name pin. No reader of `bindings`, `interpolations` or `nearestComponent` in `src/`, `tests/`, `e2e/`, `e2e/docs/`, `docs/` or the agent tools. The result is now `{ overrideContext }`; `nodeType` and `nodeName` went too (no reader).
4. H3: `deepStack` differed in its frame count (creations 32 + 8, origins 20 + 10): it now takes the count, and creations asks for 32 + 10. `isFramework` and the two wide `isObject` were identical; the narrower `isObject` in `plugins.ts` (no functions) and the two `kebab` stay. Also found equal: `errorOf` (message-log, messaging) and `sizeOf` (memory, messaging); `errorOf` now also replaces the 40 inline `{ error: errorText(e) }` objects.
5. The decoded set from the built `hook.js` equals the fixture; decoding takes about 0.3 ms (Bun, 100 runs).

## Results

| Step | Commit | hook.js | Saved |
|------|--------|---------|-------|
| Start | 6f584959 | 259,641 | |
| H1 word- and front-coded framework names | a5dcaa42 | 256,059 | -3,582 |
| H2 `getNodeBindingInfo` keeps `overrideContext` | 1d35ab6b | 255,190 | -869 |
| H3 shared helpers and `errorOf` | 6eb832ff | 254,595 | -595 |
| Total against 259,648 | | 254,595 | -5,053 |

H4 was not needed. `hook-plugins.js` 16,707 and the pre-hook 3,714 are unchanged; no bar changed. The delta is synced into `openspec/specs/release-packaging`; archive with `--skip-specs`.
