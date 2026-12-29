## MODIFIED Requirements

### Requirement: Received by owner
Each Received by row with an owner SHALL link it (title "Select <owner> in Components. Subscribed while <owner>'s lifecycle ran."); on a message from before a reload the owner SHALL be plain text. A row with a subscribe site SHALL offer Open in Sources for it. A detached owner SHALL get the Components tab's own notice for a component that is gone ("This component is no longer on the page."). Aurelia 1 and Aurelia 2.

#### Scenario: Owner link [unit]
- **WHEN** a selected message's Received by row has `ownerId` `aui-7` and `ownerName` `counter`
- **THEN** the row shows the link "counter" with "Select counter in Components" in its title, and activating it selects `aui-7` in Components

#### Scenario: Open the subscribe site [unit]
- **WHEN** the user activates Open in Sources on a row with `src` `{ url, line: 39, column: 5 }`
- **THEN** `openSourceSite` is called with that site

#### Scenario: Received by owner in Chrome [e2e]
- **WHEN** `counter:changed` is published and selected on the v2 fixture at `/about` (subscribed in `about-page` `attached`) and on the v1 fixture (subscribed in `message-log` `attached`)
- **THEN** its Received by row links that component in Components (or, if Verify first 1 found the routed activation async, the row the design Results name) and Open in Sources opens the subscribe line

#### Scenario: Owner of an old message [unit]
- **WHEN** the page or the selected frame reloads while that message is kept and selected
- **THEN** the row names "counter" as text, without a link
