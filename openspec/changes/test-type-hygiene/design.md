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

(Filled by the developer.)
