## Why

Feature R100/8 (group 3, review point 8, S). Depends on nothing.

The Overview lists only Aurelia's own plugins, although the Plugins tab knows the panels of the app. A navigation in the Timeline does not say where it came from.

## What Changes

- Overview: `Plugins  Cart  Dialogs`, from the list of the Plugins tab, each a link.
- Timeline, a navigation: `From /` above Path when the page before is in the recording. Its Payload section starts closed.
- Not taken: lines for parameters and query.

**Aurelia 1:** the same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `overview-tab`: Own plugins of an app
- `timeline-tab-ui`: Navigation row detail

## Impact

- `src/panel/tabs/overview-tab.ts|html`, `plugins-tab.ts`, `timeline-tab.ts|html`
- Bytes: 0 in the hook files.
