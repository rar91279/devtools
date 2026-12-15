## Context

`@aurelia/testing` (installed version) declares `tearDown(): void | Promise<void>` as `@deprecated use \`stop(true)\` instead` next to `stop(dispose?: boolean)`. The tests call `tearDown` in these shapes (counted at `8819fe4e`): `await tearDown()` after `const { …, tearDown } = await render(…)` / `createFixture(…)` / local helpers, `f.tearDown()`, `fixture.tearDown()`, `first.tearDown()` and similar, and a few helpers that return `tearDown: () => fixture.tearDown()`.

`tsconfig.json` covers `src`, `tests/tsconfig.json` covers `tests`; `e2e/` has none. A probe config (ES2022, DOM, `types` node, chrome, `bundler` resolution) gave 3 errors over `e2e/**/*.ts` without the fixtures.

## Decisions

### D1 `stop(true)`, never `stop()`
`tearDown` calls `stop(true)`, which also disposes the container. `stop()` alone would keep containers alive across tests (memory in a 3,600-test run). Destructured names become `stop`; where a file already has a `stop` in scope, use the fixture object (`fixture.stop(true)`) instead of renaming twice. Local helper properties named `tearDown` that the tests call may keep their name only if they are not the fixture API; prefer renaming them to `stop` too, so a grep for `tearDown` in `tests/` returns nothing.

### D2 `e2e/tsconfig.json`
`target`/`lib` ES2022 with DOM and DOM.Iterable (page callbacks in `page.evaluate` use DOM types), `module` esnext, `moduleResolution` bundler, `types` `["node", "bun", "chrome"]` (all in `node_modules/@types`), `skipLibCheck`, `noEmit`, `strict` false like the root config, `include` `["**/*.ts"]`, `exclude` `["fixtures"]` (the fixtures have their own configs and dependencies). If `bun` and `node` types conflict, keep `node` and type `import.meta.dir` locally instead.

### D3 Fix, do not silence
The remaining errors are fixed in code: the docs config builds its `webServer` array with the Playwright `TestConfigWebServer` type, so the spread entries type-check. No `@ts-ignore`, no `any` casts added to hide an error.

### D4 Keep it in lint
`typecheck` runs `tsc -p e2e/tsconfig.json` after the two existing runs, so `bun run lint` fails on a new e2e type error. Cost: one more `tsc` run in lint, measured in Results.

## Risks / Trade-offs

- A large mechanical diff in `tests/`: done with a script plus `bun test` on every touched file and `bun run typecheck`; no assertion changes.
- A file that passes `tearDown` as a callback (`afterEach(tearDown)`) must become `() => stop(true)`, not `stop` (which would get the hook's argument): grep for `tearDown` without `(` before the script runs.

## Results

- tearDown in `tests/`: 1,199 occurrences in 27 files: 529 bare calls `tearDown()`, 141 member calls (`f.tearDown()` 94, `fixture.tearDown()` 18, others 29), 533 names in destructuring or helper properties, 1 unbound `fixture.tearDown`, no callback form. Script: `tearDown()` became `stop(true)`, then every remaining `tearDown` became `stop`; the three helpers returning `tearDown: () => fixture.tearDown()` now return `stop: fixture.stop` (a closure, safe unbound), so callers still pass `true`. No existing `stop` shared a scope with a renamed one; `tsc -p tests/tsconfig.json` is clean and the 27 files pass (1,035 tests).
- e2e probe with D2: 1 error, not 3. `import.meta.dir` in `e2e/compat/prepare.ts` type-checks once `bun` types are in the list, and `node` plus `bun` types do not conflict. The remaining error, the docs config `webServer` spread, is fixed with `[base.webServer].flat().slice(2)` instead of a cast (TestConfigWebServer is not exported by @playwright/test); the loaded config still lists the 4176 docs server plus the 4175 server, and `--list` finds the 43 screenshot tests.
- `bun run typecheck`: 7.4 s before, 9.6 s after (one more `tsc` run, about 2 s). `bun run lint` passes with zero warnings.
