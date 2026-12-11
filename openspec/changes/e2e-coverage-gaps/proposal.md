## Why

Two notes rows are unit-covered only because the e2e lacked a dev server and could not see DevTools switch tabs: the Aurelia 2 dev-server template name for Open template (round 29 QA) and the real switch of DevTools to the Aurelia tab from the Elements pane's Open in Aurelia panel (round 28 QA).

Roadmap feature id: `e2e-coverage-gaps` (roadmap "Next: round 34", item 5). Dependencies: after item 1; test-only.

## What Changes

- (1) `open-template-devtools.spec.ts` gains a case against the v2 fixture's `vite` dev server: Open template shows `Template: user-card.html`. The spec starts the server itself on port 4178 (4176 is the docs screenshot preview) and stops it afterwards; the default `webServer` list is unchanged.
- (2) `open-in-aurelia-panel-devtools.spec.ts` runs 20 times headless on both fixtures and its `switched` annotations are counted. If any run switched, the condition is found and the spec asserts the switch on that path; otherwise the count is recorded and the row stays open as a manual check (round 34 ASK USER 4).
- The guide's dev-server sentence on Open template loses "unit-checked only" if it says so.

Aurelia 1: (1) is Aurelia 2 only (the v1 fixture has no dev server); (2) runs on both fixtures.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None. Test-only; `.openspec.yaml` sets `skip_specs: true`.

## Impact

`e2e/tests/open-template-devtools.spec.ts`, `e2e/tests/open-in-aurelia-panel-devtools.spec.ts`, possibly `docs/user-guide.md` and Antora. No product code, permission, dependency or pre-hook byte; no hook code, not a recording path.
