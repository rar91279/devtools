## Why

#85 asks for six plugin API extras. The round 33 review found three of them small, contract-neutral and useful to both versions' built-ins: row hints, closing dialogs and i18n missing keys. The other three wait on the user (editing plugin values, plugin Timeline layers) or are out under "local only" (the npm helper).

Roadmap feature id: `plugin-extras-a` (roadmap "Next: round 34", item 4). Dependencies: after item 2; before item 3 (both rebuild `hook.js`, one bytes baseline at a time).

## What Changes

- **Row hints.** A plugin row's `hint` shows as the row's hover text, as other hover notes in property lists do.
- **Close a dialog.** The Dialogs built-in gains the action "Close dialog" with one choice per open dialog (`<order>. <Component>`), the topmost picked first. It calls that controller's `cancel()`, so the app's own `canDeactivate` and cancel paths run. Hidden when no dialog is open. A dialog closed meanwhile answers "That dialog is already closed".
- **Missing translation keys.** The i18n built-in gains the action "Watch missing keys" / "Stop watching". While watching, each `tr` call whose key `i18next.exists` reports missing in the current locale is recorded once (key, namespace, locale; at most 200, then "and N more") and shown in a "Missing keys" table. Stop, a reload and DevTools closing restore the original `tr`.

Aurelia 1: all three work on Aurelia 1 (`aurelia-dialog` `DialogController.cancel`, `aurelia-i18n` `I18N.tr`); the v1 fixture registers both plugins (`main.js:49-51`). v1 e2e three times.

Not included: editing plugin values, plugin Timeline layers, the npm helper, an i18next `missingKey` listener (it fires only with `saveMissing`), a new plugin contract field.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `plugin-ui`: ADDED "Plugin row hints".
- `plugin-api`: ADDED "Close a dialog from the Dialogs panel" and "Watch missing translation keys".

## Impact

`src/sidebar/components/plugin-content.ts` (`sections`), `src/hook/plugins/dialog.ts`, `src/hook/plugins/i18n.ts`, `src/hook/install.ts` (DevTools-closed restore), `tests/plugin-content*.spec.ts`, `tests/hook-plugins*.spec.ts`, the v2 fixture's `?plugins` page (a `t` on a key missing from its resources), the v1 fixture (the same), `e2e/tests/plugins*-devtools.spec.ts`, `docs/user-guide.md` (Plugins), `docs/antora/modules/ROOT/pages/plugins.adoc`. No permission, dependency or pre-hook byte; the `tr` patch exists only while watching.
