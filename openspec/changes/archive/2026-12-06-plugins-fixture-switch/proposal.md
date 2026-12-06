## Why

"I still couldn't test the Plugins tab, do fixtures have activated plugins?" The v2 fixture loads i18n, validation, dialog and a page-API Cart plugin only with the hidden `?plugins` parameter, and round 10 hides the Plugins tab until a plugin registers a panel, so the user never saw it. The v1 fixture has no plugin at all outside the e2e test.

Roadmap feature id: `plugins-fixture-switch` (roadmap "Next: round 12", item 3; architecture §18 R12-3).
Dependencies: none.

## What Changes

- v2 fixture home page: a visible "Plugins" card with a link that turns plugins on or off (`?plugins`), and a "Forms" link in the nav bar while on.
- v1 fixture: the same card with `?plugin`, which registers a page-API "V1 Cart" plugin.
- Plugins stay off by default, so "no Plugins tab without plugin panels" keeps its e2e.
- A real-DevTools check that the Plugins tab shows real content for every plugin; gaps found are fixed here or go to the backlog with the reason.

Aurelia 1: the v1 fixture gets the page-API plugin; built-in plugin panels (i18n, dialogs, validation) remain Aurelia 2 only, as today.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `plugin-ui`: ADDED "Plugins tab shows real content on the fixtures".

## Impact

`e2e/fixtures/aurelia-app/src/app.html`, `pages/home-page.*`, `components/nav-bar.*`, `e2e/fixtures/aurelia1-app/src/main.js`, `app.html`; `e2e/tests/plugins-devtools.spec.ts`, `aurelia1-devtools.spec.ts`; user guide "Plugins" (how to try it on the fixture), `e2e/fixtures/README` if present. No extension code unless the check finds a defect.
