## Context

Read on HEAD `a4a9c47e`. Bytes: `build/hook.js` 254,451 (unchanged by this change).

At HEAD (open):
- `src/hook/router.ts:112` (Aurelia 2) always sends `viewport` (`'default'` when empty), `transitionPlan` (route, else router option, else `'replace'`), `caseSensitive`, `nav` (default true); `src/hook/router-v1.ts:47` sends `viewport` (`'default'`), `transitionPlan` from `activationStrategy` (default `'no-change'`), `caseSensitive`, `nav` (`!!cfg.nav`).
- `router-tab.ts:392` `configProperties` feeds `property-list` (quoted strings, copy buttons).
- The section is always rendered (`router-tab.html:145`).

## Verify first

1. Unit: `users/:id` on Aurelia 2 with the four defaults leaves no Config row and no section; fails at HEAD.
2. Aurelia 2: a router-level `transitionPlan` other than "replace" shows on every route. That is right (it differs from Aurelia's default and is the plan that runs); note it in the commit body.
3. Grep `e2e/tests/router-tab.spec.ts` (lines 363-375 at HEAD), `aurelia1-devtools.spec.ts` and `e2e/docs/` for Config assertions and shots.

## Decisions

**D1** `const DEFAULTS = { 2: { viewport: 'default', transitionPlan: 'replace', caseSensitive: false, nav: true }, 1: { …, transitionPlan: 'no-change', nav: false } }` keyed by `shell.status.version`; `configFacts` keeps entries whose value differs and is not undefined (the fallback-function rule stays).

**D2** `dl.facts` in the section body; values as plain text; the `fallback` function row keeps its existing open action.

**D3** `if.bind="configFacts.length || configError"` on the section.

## Not done

- No "defaults hidden" note or toggle (empty means hidden).
- No copy buttons on Config values (short words; the dev can select the text).
