## Why
Timeline and Profiler show a dot on their tab and a line in the Overview while they record. Recording creations slows the page down and shows nothing outside its tab. Feature: round 98 item 20, audit group 10. Depends on: `one-sentence-per-state`.

## What Changes
- Memory (creations) and i18n (missing keys) show the same dot and the same line in the Overview while they record.
- `Reload and record` in the Profiler too.
- `Record where they come from` in place of `Record origins`.
- The event limit is called `limit` everywhere.

## Capabilities
### Modified Capabilities
- `devtools-panel`, `devtools-settings`, `message-bus-inspection`, `messaging-tab`, `overview-tab`, `profiler-recording`, `profiler-tab-ui`, `store-tab`, `timeline-tab-ui`, `user-docs`.

## Impact
`panel-app.ts`, `tab-bar.*`, `overview-tab.*`, `memory-tab.ts`, `i18n-tab.ts`, `profiler-tab.*`, `store-tab.*`, `messaging-tab.*`, `settings-page.*`, `origin-note.ts`; memory.adoc, i18n.adoc, profiler.adoc, store.adoc, messaging.adoc, settings.adoc.
