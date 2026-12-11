## Why

Round 32 added a Console custom formatter for listed view-models, but its rendered output was never seen: the round 32 e2e checks the page side only, and the QA left "type `$au0` with Chrome's custom formatters on" as a manual headed check, which takes focus. The e2e can turn Chrome's setting on in its temporary profile and read the DevTools front end headless.

Roadmap feature id: `console-formatter-rendered` (roadmap "Next: round 33", item 4). Dependencies: after item 1 (`v1-at-scale` rebuilds the v1 fixture it runs on). No backlog row; it turns the round 32 QA's manual checklist item 1 into a check.

## What Changes

- One real-DevTools e2e per fixture: Chrome starts with "Enable custom formatters" on in the test's temporary profile; the test selects `user-card` in the panel, logs `$au0` from the page, opens the Console drawer, and reads the rendered header `UserCard <user-card>`; expanding it shows the bindables first and `$controller` last. A plain object logged next to it renders as Chrome's own (v2).
- One docs screenshot of a formatted view-model in the guide's Console references and the Antora console page.
- If the setting cannot be turned on this way, the item records how in `design.md`, keeps the page-side check and closes; the QA manual checklist item stays manual.

No product code and no hook code.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `console-references`: MODIFIED "Console formatter for view-models" (adds the rendered Console scenario).

## Impact

`e2e/tests/console-formatter-devtools.spec.ts`, `e2e/helpers/devtools-cdp.ts` (read only, unless a small helper for a deep text search is missing), `e2e/docs/screenshots.spec.ts`, `docs/user-guide.md` (Console references), `docs/antora/modules/ROOT/pages/console.adoc` and one image. No permission, dependency, UI change or pre-hook byte. Not a recording path.
