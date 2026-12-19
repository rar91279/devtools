## ADDED Requirements

### Requirement: Scoped tabs
Picking an app in the app switcher SHALL show only that app in Components (its root and descendants), Services (its containers) and Messaging (its group in Subscribers and its entries in Messages); every other tab SHALL stay page-wide. "All apps" SHALL show every app again. The scope SHALL NOT be saved and SHALL go back to All apps on a page navigation, a frame change or when the picked app is gone.

#### Scenario: Components scoped [unit]
- **WHEN** the user picks `second-app`
- **THEN** the Components tree's only top-level row is `second-app` and "Components, Services and Messaging now show second-app." is announced

#### Scenario: Services and Messaging scoped [unit]
- **WHEN** the user picks the second app
- **THEN** Services lists only "Root container (app 2)" and its children, and Messaging shows only "App 2" and messages with `appIndex` 1

#### Scenario: Selection from elsewhere widens the scope [unit]
- **WHEN** the scope is `second-app` and the picker selects a component of `app`
- **THEN** the scope goes back to All apps, it is announced, and the component is selected

#### Scenario: Reset on navigation [unit]
- **WHEN** an app is picked and the inspected page navigates
- **THEN** the switcher reads "All apps ▾"

#### Scenario: Scoped tabs in Chrome [e2e]
- **WHEN** the user picks the second app on the v2 and v1 fixtures with `?twoApps`
- **THEN** Components, Services and Messaging show only the second app, and Timeline is unchanged
