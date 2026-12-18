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
- **THEN** the tree's top level is "App 1" and "App 2", and `second:ping` is a channel under "App 2" only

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
