## Why

The built-in i18n, Dialogs and Validation panels work on Aurelia 2 only, while aurelia-i18n, aurelia-dialog and aurelia-validation are common in Aurelia 1 apps. Aurelia 1 parity part 2 (architecture §22 R16-5).

Roadmap feature id: `aurelia1-plugin-panels` (roadmap "Next: round 19", item 4, draft item 6; architecture §25 R19-4).
Dependencies: none.

## What Changes

- On Aurelia 1 the hook finds the aurelia-i18n, aurelia-dialog and aurelia-validation services by shape and offers the built-in i18n panel, Dialogs panel and Validation inspector section.
- The Aurelia 1 Dialogs table has the columns Component, Lock and Order (Aurelia 1 dialogs have no modal setting).
- The v1 fixture gets the three plugins (fixture only) behind its existing `?plugin` switch, with a demo page.

Aurelia 2: unchanged.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `plugin-api`: ADDED "Aurelia 1 built-in i18n panel", "Aurelia 1 built-in dialog panel", "Aurelia 1 built-in validation section".
- `plugin-ui`: MODIFIED "Plugins tab shows real content on the fixtures".

## Impact

`src/hook/install.ts` (`builtIns`), `src/hook/plugins/dialog.ts` (v1 name and columns), `src/hook/v1.ts` (shape tests), `tests/hook-plugins.spec.ts` (or the existing built-in plugin spec), `e2e/fixtures/aurelia1-app/package.json`, `bun.lock`, `src/main.js`, `src/plugin.js`, `src/app.js|html`, `src/pages/plugin-demo.*`, `src/components/fixture-dialog.*`, `e2e/tests/aurelia1-devtools.spec.ts`. User guide "Plugins", "Aurelia 1 limitations"; Antora `plugins.adoc`, `aurelia-1.adoc`.
