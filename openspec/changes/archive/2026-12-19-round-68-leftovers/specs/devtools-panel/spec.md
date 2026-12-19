## MODIFIED Requirements

### Requirement: Narrow app switcher
Below 900 px of panel width the app switcher SHALL be one icon button among the panel actions, with the same accessible name and menu, so the tab bar loses at most that button's width and only on pages with two or more apps.

#### Scenario: Narrow switcher [unit]
- **WHEN** the panel is 554 px wide on a two-app page
- **THEN** the text switcher is hidden and an icon button labelled "App: All apps" opens the same menu

#### Scenario: Tab bar room [e2e]
- **WHEN** the panel is 420, 554 and 760 px wide on the v2 fixture with and without `?twoApps`
- **THEN** with `?twoApps` the bar shows the same tabs as without it, or at most one tab fewer
