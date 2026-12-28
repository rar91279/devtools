# multi-app-pages Specification

## Purpose

What the panel shows when one document runs two Aurelia apps: each tab reads every app on the page, in start order, and skips an app that lacks what the tab shows.

## Requirements

### Requirement: Two apps in the Components tree
When one document runs two Aurelia apps, the Components tree SHALL show two top-level app roots, in start order, each with its own components.

#### Scenario: Two roots [e2e]
- **WHEN** the panel opens on the v2 or v1 fixture with `?twoApps`
- **THEN** the Components tree has the top-level rows `app` and `second-app`, and `second-note` is under `second-app`

### Requirement: Two apps in Messaging
With two apps in one document, the Messaging tab SHALL show one top-level row per app, and each app's channels under its own row.

#### Scenario: Channel under the second app [e2e]
- **WHEN** the Messaging tab is shown on the v2 or v1 fixture with `?twoApps`
- **THEN** the tree's top level is `app` and `second-app`, and `second:ping` is a channel under `second-app` only

### Requirement: Two apps in Services
With two apps in one document, the Services tab SHALL list one root container per app.

#### Scenario: Second root container [e2e]
- **WHEN** the Services tab is shown on the v2 or v1 fixture with `?twoApps`
- **THEN** the Containers tree lists "Root container" and "Root container (app 2)", and selecting the second lists `SecondService` (singleton)

### Requirement: Router with an app without a router
With two apps in one document where only one has a router, the Router tab SHALL show that app's routes.

#### Scenario: Second app has no router [e2e]
- **WHEN** the Router tab is shown on the v2 or v1 fixture with `?twoApps`
- **THEN** it shows the same route table as without `?twoApps`

### Requirement: Scoped tabs
Picking an app in the app switcher SHALL show only that app in Components (its root and descendants), Services (its containers) and Messaging (its group in Subscribers and its entries in Messages); every other tab SHALL stay page-wide. "All apps" SHALL show every app again. The scope SHALL NOT be saved and SHALL go back to All apps on a page navigation, a frame change or when the picked app is gone.

#### Scenario: Components scoped [unit]
- **WHEN** the user picks `second-app`
- **THEN** the Components tree's only top-level row is `second-app` and "Components, Services and Messaging now show second-app." is announced

#### Scenario: Services and Messaging scoped [unit]
- **WHEN** the user picks the second app
- **THEN** Services lists only "Root container (app 2)" and its children, and Messaging shows only `second-app` and messages with `appIndex` 1

#### Scenario: Selection from elsewhere widens the scope [unit]
- **WHEN** the scope is `second-app` and the picker selects a component of `app`
- **THEN** the scope goes back to All apps, it is announced, and the component is selected

#### Scenario: Reset on navigation [unit]
- **WHEN** an app is picked and the inspected page navigates
- **THEN** the switcher reads "All apps ▾"

#### Scenario: Scoped tabs in Chrome [e2e]
- **WHEN** the user picks the second app on the v2 and v1 fixtures with `?twoApps`
- **THEN** Components, Services and Messaging show only the second app, and Timeline is unchanged

### Requirement: Which selections widen the scope
A selection of another app's component from the picker or an in-panel link, or from the Elements panel while the Aurelia panel is hidden, SHALL widen the app scope to All apps; a selection DevTools makes itself while the Aurelia panel is shown SHALL keep the scope.

#### Scenario: DevTools selection keeps the scope [unit]
- **WHEN** the scope is `second-app`, the Aurelia panel is shown and DevTools selects `<body>`, which hosts `app` on Aurelia 1
- **THEN** the scope stays `second-app`

#### Scenario: Pick kept on Aurelia 1 [e2e]
- **WHEN** the user picks `second-app` on the v1 fixture with `?twoApps`, waits 2 s and opens Messaging
- **THEN** Subscribers shows only `second-app`
