## ADDED Requirements

### Requirement: Reveal the event target in Elements
In the detail of an `events` row with a target, the Event section SHALL have a button "Reveal in Elements" with `aria-label` "Reveal <target> in Elements". It SHALL select the recorded target element in the Elements panel. When the element is gone it SHALL announce "This element is no longer on the page.". Rows without a target SHALL have no button.

#### Scenario: Click target revealed [e2e]
- **WHEN** the user records a click on a fixture button, selects that row and activates its Reveal button
- **THEN** the Elements panel's selected node is that button

#### Scenario: Element gone [unit]
- **WHEN** `getTimelineTarget` returns `{ error: 'gone' }`
- **THEN** "This element is no longer on the page." is announced

### Requirement: Show a navigation row in the Router
The detail of a `navigation` row SHALL have a button "Show in Router". It SHALL open the Router tab with the same navigation selected in History when the row has a navigation id that History lists, else the route matching the row's path in Routes. The path comes from `detail.instructions`, else from `detail.to` (an Aurelia 1 URL, whose hash route counts when it starts with `#/`), without query, hash and leading slashes.

#### Scenario: Navigation selected in History [e2e]
- **WHEN** the user records a fixture navigation, selects its navigation row and activates "Show in Router"
- **THEN** the Router tab is active and the History item marked current has the row's navigation id

#### Scenario: Aurelia 1 navigation opens its route [e2e]
- **WHEN** the user records a navigation in the Aurelia 1 fixture, selects its `pushState` row and activates "Show in Router"
- **THEN** the Router tab is active with the `about` route selected

#### Scenario: Aurelia 1 history row [unit]
- **WHEN** an Aurelia 1 row with `detail.to` `http://localhost:4175/#/users` is shown in the Router
- **THEN** `showNavigation` receives `{ path: 'users' }` without an id

### Requirement: Show a moment from another tab
The Timeline tab SHALL expose `showMoment(t)`: it SHALL select, scroll into view and focus the row with the smallest time distance to `t` within 1,000 ms, first clearing a text filter or turning on a layer that hides it. With no row within 1 s it SHALL announce "The Timeline has no events from this moment. Record in the Timeline, then dispatch again.".

#### Scenario: Nearest row [unit]
- **WHEN** rows exist at t = 1000, 1400 and 2600 and `showMoment(1500)` runs
- **THEN** the row at 1400 is selected

#### Scenario: Hidden by the filter [unit]
- **WHEN** the nearest row is hidden by the text filter
- **THEN** the filter is cleared and the row is selected

#### Scenario: Nothing near [unit]
- **WHEN** no row is within 1 s
- **THEN** the sentence is announced and the selection is unchanged
