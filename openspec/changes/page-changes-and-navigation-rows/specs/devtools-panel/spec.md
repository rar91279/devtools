## ADDED Requirements

### Requirement: Page change means a new document
The debug host SHALL treat `chrome.devtools.network.onNavigated` as a page change only when the inspected page's `performance.timeOrigin` differs from the last value read, or cannot be read. A same-document URL change (router `pushState`, `replaceState`, hash change) SHALL NOT clear the Timeline, Messaging, Store, update counts or error counts, SHALL NOT end a running pick and SHALL NOT reinstall the hook.

#### Scenario: Router navigation in Chrome 158 [unit]
- **GIVEN** the stored `timeOrigin` is 1733480000000.5
- **WHEN** `onNavigated` fires and the page still reports 1733480000000.5
- **THEN** no page listener runs, `onInspectedUrlChanged` runs once and a running pick continues

#### Scenario: Reload [unit]
- **WHEN** `onNavigated` fires and the page reports a different `timeOrigin`
- **THEN** every page listener runs once, as before
