## MODIFIED Requirements

### Requirement: Message log toolbar and empty state
The Messages view toolbar SHALL show, in this order, Pause, Clear and a Filter field (matching channel and preview); the "Aurelia's own" chip sits by the views (see "Aurelia's own messages checkbox"). The status bar SHALL show "N messages" (and in Subscribers one item per shown group, "N channels", "N message types" and "N signals", a group with none left out, "0 channels" when all are empty) and the match item while the filter has text. With no messages it SHALL say "No messages yet. Publish something in the page, or switch to Subscribers to see who is listening."

#### Scenario: Counter publish (panel e2e and CDP e2e)
- **WHEN** the user clicks + on the fixture's About page
- **THEN** a `counter:changed` row appears with `value:` in its preview and 1 subscriber, and its detail names `onCounterChanged`, not "anonymous"

### Requirement: Received by owner
Each Received by row with an owner SHALL offer "Select in Components" (`aria-label` "Select <owner> in Components", title "Select <owner> in Components. Subscribed while <owner>'s lifecycle ran."), and each row with a subscribe site SHALL offer Open in Sources for that site. A detached owner SHALL get the Components tab's own notice for a component that is gone ("This component is no longer on the page."). Aurelia 1 and Aurelia 2.

#### Scenario: Owner link [unit]
- **WHEN** a selected message's Received by row has `ownerId` `aui-7` and `ownerName` `counter`
- **THEN** the row shows "Select in Components" with "counter" in its title and `aria-label`, and activating it selects `aui-7` in Components

#### Scenario: Open the subscribe site [unit]
- **WHEN** the user activates Open in Sources on a row with `src` `{ url, line: 39, column: 5 }`
- **THEN** `openSourceSite` is called with that site

#### Scenario: Received by owner in Chrome [e2e]
- **WHEN** `counter:changed` is published and selected on the v2 fixture at `/about` (subscribed in `about-page` `attached`) and on the v1 fixture (subscribed in `message-log` `attached`)
- **THEN** its Received by row links that component in Components (or, if Verify first 1 found the routed activation async, the row the design Results name) and Open in Sources opens the subscribe line
