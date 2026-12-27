## Why
An app with only i18n gets a Plugins tab that holds one link to the tab beside it, and Overview names i18n and Validation a second time. Feature: round 97 item 7, points 13 and 14, decided by the user on 2026-12-26. Depends on: `no-false-or-old-texts` (same tab).

## What Changes
- The Plugins tab lists panels only, and shows only when there is one.
- The "Plugins" line of Overview lists only plugins without a tab of their own.

## Capabilities
### Modified Capabilities
- `plugin-ui`, `plugin-api`, `devtools-panel`, `overview-tab`.

## Impact
`panel-app.ts` (`hasPluginPanels`), `plugins-tab.ts` and `.html`, `overview-tab.ts`. 0 hook bytes. The same on Aurelia 1 and 2.
