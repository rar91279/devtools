## ADDED Requirements

### Requirement: Hydrated app
An app whose root controller has an SSR manifest (`ssrScope`, set by `Aurelia.hydrate()`) SHALL carry `hydrated: true` in `getApps`, and its Overview section header SHALL show the muted word "Hydrated" after the host tag. Other apps SHALL show no such word.

#### Scenario: Hydrated card [unit]
- **WHEN** `getApps` returns an app with `hydrated: true`
- **THEN** its card header reads "Hydrated", and a card for an app without the flag does not

#### Scenario: Hydrated fixture in Chrome [e2e]
- **WHEN** the Overview tab is shown on the fixture's `hydrate.html`
- **THEN** the `ssr-app` section header reads "Hydrated", and on `index.html` no section does
