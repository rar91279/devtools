## ADDED Requirements

### Requirement: Hydrated apps are found
When no Aurelia 2 app started through `start()` on the page, the hook's app list SHALL also hold each element whose custom-element controller (`$au`) has no parent and is hosted on that element, as made by `Aurelia.hydrate()`, which sets no `$aurelia` and fires no `au-started`. Such an app SHALL show in the Components tree, the Overview and `getApps` like a started one. Aurelia 1 has no `hydrate()`: not supported in this version.

#### Scenario: Root without start [unit]
- **WHEN** the page has an element whose `$au` controller has no parent, no `$aurelia`, and the pre-hook has no app
- **THEN** `getAppRecords` returns one version 2 record with that host and `aurelia.root.controller` the controller

#### Scenario: Child controllers are not apps [unit]
- **WHEN** that root has child custom elements with their own `$au`
- **THEN** no record is added for them

#### Scenario: Hydrated fixture in Chrome [e2e]
- **WHEN** DevTools opens on the fixture's `hydrate.html`
- **THEN** the Aurelia panel is detected as Aurelia 2 and the Components tree shows `ssr-app` with `ssr-child`, and editing `count` in the inspector changes the page text
