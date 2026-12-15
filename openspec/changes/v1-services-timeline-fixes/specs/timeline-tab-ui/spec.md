## MODIFIED Requirements

### Requirement: Reveal the event target in Elements
In the detail of an `events` row with a target, the Event section SHALL have a `nav-action` button "Elements" with `aria-label` "Reveal <target> in Elements", first in the open actions at the right end of the links line. It SHALL select the recorded target element in the Elements panel, on Aurelia 1 and Aurelia 2. When the element is gone it SHALL announce "This element is no longer on the page.". Rows without a target SHALL have no button.

#### Scenario: Click target revealed [e2e]
- **WHEN** the user records a click on a fixture button, selects that row and activates its Reveal button
- **THEN** the Elements panel's selected node is that button

#### Scenario: Aurelia 1 click target revealed [e2e]
- **WHEN** on the v1 fixture the user records a click on `button.scope-ping`, selects that row and activates "Elements"
- **THEN** the Elements panel's selected node is that button

#### Scenario: Element gone [unit]
- **WHEN** `getTimelineTarget` returns `{ error: 'gone' }`
- **THEN** "This element is no longer on the page." is announced

#### Scenario: Aurelia 1 row target kept [unit]
- **WHEN** an Aurelia 1 Listener (`click.trigger`) handles a click while the Events layer records
- **THEN** `getTimelineTarget(<that row id>)` returns the listener's element

## ADDED Requirements

### Requirement: Visible reveal failure
A failed Reveal of an event target SHALL show its text in the detail under the links until the selection changes, besides the announcement: "This element is no longer on the page." for a gone element, else "Could not reveal the element in Elements: <error>".

#### Scenario: Gone element shown [unit]
- **WHEN** `getTimelineTarget` returns `{ error: 'gone' }` after "Elements" is activated
- **THEN** the detail shows "This element is no longer on the page." and selecting another row removes it
