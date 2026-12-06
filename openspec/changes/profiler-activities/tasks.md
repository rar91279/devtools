# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Types and activities

- [x] 1.1 `src/shared/types.ts`: v3 types from `architecture.md` §17.1.
- [x] 1.2 `hook-profiler` unit: two clicks 500 ms apart give two activities; a span waiting 300 ms keeps one open; 30 s cut sets `cut: true`; 501 activities stop with `truncated: 'activities'`.

## 2. View-model, template and navigation spans

- [x] 2.1 New `src/hook/vm-hooks.ts` unit: wraps prototype and inherited hooks once, skips arrow fields and `Object.prototype`, restores, keeps a wrapper added after ours.
- [x] 2.2 `hook-profiler` unit with a fake controller: `binding` settling after 30 ms gives a `hook` span with `waiting` 30 under its `activate`; rejection passes through.
- [x] 2.3 Unit: `TemplateCompiler.compile` wrapper records one `compile` span per compiled definition; `Rendering.render` records custom elements only.
- [x] 2.4 Unit: `loading()` gives a `router-hook` span under the `navigation` span labelled with the path; cancel and error end it.
- [x] 2.5 Unit: owner stack top during a wrapped call, empty after it returns or throws.

## 3. Cost, stop and source

- [x] 3.1 Unit: 1,000 wrapped calls with profiling off read no clock and store nothing; no view-model wrapper installed while off.
- [x] 3.2 `hook-lifecycle` unit: `lifecycleHookSource` returns the original through a profiler wrapper and accepts `loading`.
- [x] 3.3 `profile` unit: the adapter maps v3 to frames; `profiler-tab` unit still green.

## 4. E2E, docs, build

- [x] 4.1 E2E (real DevTools): while recording, Open in Sources on `user-detail`'s `loading` hook opens `user-detail.ts`; `profiler.spec.ts` still green.
- [x] 4.2 Sync `openspec/specs/profiler-recording` and `component-source-navigation`; user guide Profiler "What is measured" (arrow-field hooks note); architecture §17 if anything changed.
- [x] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
