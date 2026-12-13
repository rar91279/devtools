# Tasks

TDD: the failing unit test first in each group (e2e where it needs DevTools). Re-grep every line reference before editing. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite and the `HOOK_MEASURE=1` A/B against `f2d320f2` (the lazy Computed must not raise cost). Never assert DOM elements with `toBe`/`toEqual`. `hook.js` under its bar; pre-hook, `manifest.json` and `package.json` unchanged. Never a git worktree. Commit each finished group. Aurelia 1 first.

## 1. Aurelia 2 class-level observable (audit 5)

- [x] 1.1 Failing unit test in `tests/hook-computed-setters.spec.ts`: an Aurelia 2 `@observable('status')` accessor is listed; the Aurelia 1 bindable accessor `email` still is not.
- [x] 1.2 D3; 1.1 passes.

## 2. Computed reads only getters Aurelia runs (audit 4)

- [x] 2.1 Failing unit tests: counting getter-only and unobserved getter-and-setter accessors do not run on a section read; an observed accessor, an Aurelia 1 `@computedFrom` getter and an Aurelia 2 `@observable` accessor are read; `readComputed(id, name)` reads one getter and returns a typed row.
- [x] 2.2 D1 in `extractComputedProperties`; `readComputed` in the hook (inside the `#computed` root) and the debug host.
- [x] 2.3 Failing unit test in the inspector-view spec: the `(…)` button "Read draft" asks `readComputed` once and the row turns into an editable value row.
- [x] 2.4 D2 in `inspector-view.ts|html` (plain CSS, tokens; the button looks like a value, not a toolbar button); 2.1 and 2.3 pass.
- [x] 2.5 Update unit and e2e tests that expect eager values on unobserved setter rows; targeted e2e: the Computed setter spec on both fixtures.
- [x] 2.6 `docs/user-guide.md` Computed row, the Antora Components page, and the docs screenshot of the Computed section if a `(…)` row is visible (`e2e/docs/screenshots.spec.ts`); revert unrelated image noise.

## 3. Debug values freed on close (audit 11)

- [x] 3.1 Failing unit tests in `tests/hook-devtools-closed.spec.ts`: lookups are empty after close; a throwing step does not skip the rest.
- [x] 3.2 D4; 3.1 passes.

## 4. Named lookups create nothing (audit 16)

- [x] 4.1 Failing unit tests: a registered, unresolved singleton is not constructed by `getByName`; a resolved one is returned (Aurelia 1 and 2 container doubles).
- [x] 4.2 D5; 4.1 passes. Targeted e2e: Messaging, Router and Store on both fixtures.

## 5. Stale ids skip the scan (audit 17)

- [x] 5.1 Failing unit test: `aui-999` returns no component without `querySelectorAll`.
- [x] 5.2 D6; 5.1 passes.

## 6. Close

- [x] 6.1 `hook.js` size against round 38 (234,536 bytes); note it in Results.
- [x] 6.2 `openspec validate audit2-hook-inspect --strict` and `openspec validate --all --strict`.
- [x] 6.3 Senior Engineer code-quality review; fix should-fix findings.
- [x] 6.4 `bun run build`.
