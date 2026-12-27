## Why
"No dialog is open." stands there while a dialog is open. A field with an error is marked "Validated: no", which on Aurelia 2 with the default trigger can never say yes. The Elements pane speaks of a tree it does not have. Feature: round 97 item 6, point 4 of the review. Depends on: `hook-headroom-round-97` for the room in hook-plugins.js.

## What Changes
- A shown built-in Dialogs view follows the page. An open dialog is outside the component tree, so the tab asks for that one panel once a second.
- The column "Validated" goes. The errors follow the page.
- The Elements pane shows one notice outside the app; the empty Missing view of i18n says where missing keys are.

## Capabilities
### Modified Capabilities
- `plugin-ui`, `plugin-api`, `validation-tab`, `elements-sidebar`, `i18n-tab`.

## Impact
`plugins-tab.ts`, `validation-tab.ts` and `.html`, `src/hook-plugins/validation.ts`, `i18n-tab.ts`, one CSS rule. 15 bytes in hook.js (planned 0). Aurelia 1 and 2.
