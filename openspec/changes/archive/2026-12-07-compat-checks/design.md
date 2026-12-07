# Design

## Context

`evaluateInComponentContext` (`src/hook/install.ts`) and `logExpression` (`src/hook/console-refs.ts`) call `new Function('return (' + expression + ')')` in the page. Under `script-src` without `'unsafe-eval'` page code gets an `EvalError` from `new Function`. Built and checked: the hook calls arrive through `chrome.devtools.inspectedWindow.eval`, which runs with eval allowed, so Evaluate and Log to console keep working on such a page; the `csp` mapping below is a fallback for a policy that still blocks them. The hook itself is evaluated with `chrome.devtools.inspectedWindow.eval`, which page CSP does not block, and the pre-hook is a MAIN-world content script. The v2 fixture pins `2.0.0-rc.2` and already supports `?delayStart=<ms>`. Default e2e ports: 4173-4175; docs screenshots 4176; the user's servers 4180/4181.

## Decisions

**D1 CSP message.** Both hook calls catch `EvalError` (`error instanceof EvalError` or `error.name === 'EvalError'`) from creating the function and return `error: 'csp'` in their existing shapes (`{ success: false, error: 'csp' }`, `{ error: 'csp' }`). The inspector shows "This page's Content Security Policy blocks Evaluate." in the Evaluate result area (`role=alert`), and the Log to console paths show the same sentence in their existing error notice. Other errors keep today's text.

**D2 Strict-CSP e2e.** `csp-devtools.spec.ts` adds `Content-Security-Policy: script-src 'self'; object-src 'none'` to the v2 fixture's document response through the browser context's route (no fixture change). Checks: page code gets an `EvalError` from `new Function`; the Components tree lists `user-card`; Evaluate `this.users.length` shows `2` with no alert and Log to console announces; the Timeline records a click.

**D3 Tree stress.** The v2 fixture gets a section shown only with `?stress`: a 200-item `repeat` and an `if`, with a button "Toggle stress" that flips both. `tree-stress-devtools.spec.ts` presses it 50 times (even number), waits for the tree to settle (row count the same for two reads), and compares the Components count with the count after "Refresh"; no page or panel console error.

**D4 Late start.** `late-start-devtools.spec.ts` loads `?delayStart=5000` (after the pre-hook's 3 s stand-down) with DevTools open: the app is detected, the tree shows `user-card`, and the Store tab shows "Time travel is off: this store does not keep past states." (the known limit of R14-2).

**D5 Compat run.** `e2e/fixtures/aurelia-app-compat/` commits only a Vite config and a `.gitignore`. `e2e/compat/prepare.ts` resolves `AURELIA_TAG` (an npm dist-tag or a version, `latest` by default; npm has no `next` tag; its `dev` tag is a 2.1 pre-release from 2025-09-10, older than rc.2) through the npm registry, writes a `package.json` with that version for `aurelia` and every `@aurelia/*` package of the v2 fixture, and copies the v2 fixture's `src/`, `public/`, `index.html` and `tsconfig.json` there, so imports resolve the compat `node_modules`; it is installed with `bun install` without a lock file (git-ignored, so no registry URL is stored). `e2e/compat/playwright.config.ts` runs `prepare.ts`, builds, serves on 4177 and runs `e2e/compat/smoke.spec.ts`: tree with `user-card`, inspector edit of `users[0].name`, Timeline navigation row after clicking User 1, Store action row after a store click, Profiler activity after a click, Warnings layer present. Command: `AURELIA_TAG=next bun x playwright test --config=e2e/compat/playwright.config.ts`. Results (version installed, pass/fail per check) go into the round's status line in `docs/team/roadmap.md`; a failure there is a finding, not a red default suite.

## Copy

- "This page's Content Security Policy blocks Evaluate."
- Fixture button "Toggle stress"

## Risks

`next` may not build at all; the compat run then reports the build error as its result. Installing from npm needs the network; the default suite never does.
