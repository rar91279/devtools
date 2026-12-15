## MODIFIED Requirements

### Requirement: Pre-hook records every started Aurelia 2 app from the au-started event
The pre-hook SHALL record each app announced by an `au-started` event that bubbles to `document`, with the app object from the event detail, its host element and a start time. Recording SHALL NOT depend on `$au` or `$aurelia` properties being present. On `au-stopped` the pre-hook SHALL remove the app's entry, so a stopped app and its host are not kept alive, with DevTools open or closed.

#### Scenario: One app on the fixture
- **WHEN** the fixture page has loaded and the app has started
- **THEN** `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.apps.length === 1`
- **AND** that entry's host is the fixture's `<app>` element

#### Scenario: App recorded when Aurelia hides its element properties
- **WHEN** the fixture is loaded with the `?hideProp` query flag, which sets `refs.hideProp = true` before the app starts
- **THEN** `hook.apps.length === 1`

#### Scenario: Stopped app is removed
- **WHEN** an app fires `au-started` and then `au-stopped`
- **THEN** `apps` is empty and an `app-stopped` event is buffered

#### Scenario: Start and stop many times [unit]
- **WHEN** a widget app starts and stops 50 times
- **THEN** `apps` is empty and the built pre-hook is at most 3840 bytes
