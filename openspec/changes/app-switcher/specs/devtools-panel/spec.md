## ADDED Requirements

### Requirement: App switcher
When the selected frame runs two or more Aurelia apps, the toolbar SHALL show an app switcher before the version label, reading "All apps ▾" while no app is picked and "<root name> ▾ 1 of 2" once one is. It SHALL open a menu with "All apps" and one item per app, each with its root name and one fact line, read when the menu opens. With one app the toolbar SHALL show the version label alone, as before.

#### Scenario: One app [unit]
- **WHEN** `getApps()` answers one app
- **THEN** no switcher is rendered and the toolbar reads "Aurelia 2"

#### Scenario: Two apps [unit]
- **WHEN** `getApps()` answers two apps whose roots are `app` and `second-app`
- **THEN** the switcher reads "All apps ▾", and its menu lists "All apps" checked, then `app` and `second-app`, each with a fact line, and the line "Scopes Components, Services and Messaging."

#### Scenario: Switcher in Chrome [e2e]
- **WHEN** the panel opens on the v2 and v1 fixtures with `?twoApps`, and again without it
- **THEN** the switcher is shown with `?twoApps` and absent without it

### Requirement: Narrow app switcher
Below 720 px of panel width the app switcher SHALL be one icon button among the panel actions, with the same accessible name and menu, so the tab bar loses at most that button's width and only on pages with two or more apps.

#### Scenario: Narrow switcher [unit]
- **WHEN** the panel is 554 px wide on a two-app page
- **THEN** the text switcher is hidden and an icon button labelled "App: All apps" opens the same menu

#### Scenario: Tab bar room [e2e]
- **WHEN** the panel is 420, 554 and 760 px wide on the v2 fixture with and without `?twoApps`
- **THEN** with `?twoApps` the bar shows the same tabs as without it, or at most one tab fewer
