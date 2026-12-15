## Why

The IDE marks problems on files nobody changed, which hides real ones:

1. 27 unit test files (about 1,200 call sites) call `tearDown` on the `@aurelia/testing` fixture. The installed types mark it `@deprecated use \`stop(true)\` instead` (`node_modules/@aurelia/testing/dist/types/startup.d.ts`), so every call is struck through.
2. `e2e/` has no `tsconfig.json`. The IDE falls back to defaults without Node types or `lib` ES2022, so `process`, `Buffer`, `Object.hasOwn` and `Array.prototype.at` show as errors in most e2e files. `bun run typecheck` never looks at `e2e/`, so real type errors there go unnoticed. A probe with Node, Bun and Chrome types and `lib` ES2022 leaves three errors: `import.meta.dir` in `e2e/compat/prepare.ts` (Bun's `ImportMeta`, needs `bun` types) and the `webServer` override in `e2e/docs/playwright.config.ts` (an entry typed `{}`).

Roadmap feature id: `test-type-hygiene` (roadmap "Next: round 47", item 1). No product code changes.

## What Changes

- Every `tearDown` call on an `@aurelia/testing` fixture in `tests/` becomes `stop(true)`, including destructured `{ tearDown }` (renamed to `stop`) and local helpers that return or wrap it. Behaviour is the same (`tearDown` calls `stop(true)`).
- New `e2e/tsconfig.json` using only installed types (`@types/node`, `@types/bun`, `@types/chrome`, Playwright's own types), `lib` ES2022 plus DOM, `noEmit`, the fixtures excluded. `bun x tsc -p e2e --noEmit` reports no errors; the three remaining errors are fixed in the e2e code, not silenced.
- `typecheck` in `package.json` gains `tsc -p e2e/tsconfig.json`, the same pattern as `tests/tsconfig.json`, so `bun run lint` keeps e2e at zero errors.

Not built: stricter compiler flags for e2e, a type-aware ESLint config, changes to product code or fixtures, any new dependency.

## Capabilities

### New Capabilities
- `test-type-checks`: the unit tests and the e2e code type-check without errors and without deprecated testing APIs.

### Modified Capabilities
None.

## Impact

- `tests/*.spec.ts` and `tests/helpers.ts`-style helpers (27 files), `e2e/tsconfig.json` (new), `e2e/compat/prepare.ts`, `e2e/docs/playwright.config.ts`, the `typecheck` script in `package.json` (a script line, no dependency).
- No product file, no `manifest.json` change, no `hook.js` or pre-hook bytes.
