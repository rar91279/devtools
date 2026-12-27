## Why

Feature R99/11 (group 4, audit 7, S). Build after R99/10 (same texts).

Some texts are wrong or lead astray: Aurelia does not re-render components, "not tracked" stands right after "not observed", "the page runs an older inspector" names a thing nobody knows.

## What Changes

- Settings: "Outlines a component on the page when it updates."
- "not observed" instead of "not tracked".
- "The page still runs the old version of Aurelia DevTools. Reload the page."
- "Close and reopen DevTools to reconnect."
- "Select Root container" without the doubled word; "Origin" without "res".
- "Stop recording click (DOM event)" as the title of Exclude this event.
- "aliases: …" instead of "a.k.a."
- "type" instead of "layer" in the texts of the Timeline.
- Tooltip of the icon: "Aurelia 2 DevTools".

**Aurelia 1:** same words.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `devtools-settings`: Outline updates setting
- `component-inspector`: Not observed mark; One name per injected service
- `reactivity-section`: Unobserved state without rows
- `detection-status-ui`: Reconnect says what to do; Older inspector notice
- `timeline-tab-ui`: Exclude from Event detail; Layer chips filter capture and view
- `services-tab`: Container and origin in plain words

## Impact

- `settings-page.html:82`, `observe-text.ts:28`, `state-notice.ts:38`, `services-tab.html:45`, `services-tab.ts:63`, `timeline-tab.ts|html`, `inspector-view.ts:262`, `src/shared/shortcuts.ts`, `src/background.ts:15`
- Bytes: 0 in the hook files.
