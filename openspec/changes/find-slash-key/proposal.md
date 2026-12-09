## Why

In Chrome DevTools, GitHub and most web tools `/` jumps to the search field; here only Ctrl/Cmd+F does, and eight handlers each test that key their own way. Closes backlog #69.

Roadmap feature id: `find-slash-key` (roadmap "Next: round 31", item 5). Dependencies: `timeline-duration-filter` and `profiler-binding-detail` (they touch `timeline-tab.ts` and `profiler-tab.ts` first).

## What Changes

- `/` focuses the current tab's Find or Filter field wherever Ctrl/Cmd+F does today: Components, Timeline, Services, Router, Messaging, Profiler (Ranked), Resources and the inspector's property filter.
- Never while the user types in a text field, select or editable element; never with Ctrl, Cmd or Alt held.
- One `isFindShortcut` check in `src/shared/shortcuts.ts`, used by all eight handlers, next to `isClearShortcut`.
- The shortcut list and `shortcuts.adoc` read "Ctrl+F / Cmd+F or /".

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: ADDED "One Find shortcut".

## Impact

`src/shared/shortcuts.ts` (`isFindShortcut`, `SHORTCUTS`), the eight handlers (`components-tab.ts`, `timeline-tab.ts`, `messaging-tab.ts`, `profiler-tab.ts`, `router-tab.ts`, `services-tab.ts`, `resources-tab.ts`, `inspector-view.ts`), `tests/shortcuts.spec.ts`, unit tests, e2e on both fixtures, guide Keyboard shortcuts, Antora `shortcuts.adoc`. Panel-side only; not a recording path. No permission, dependency or pre-hook byte.
