## ADDED Requirements

### Requirement: Plain Messaging empty states
The Messaging tab SHALL use: "No event aggregator yet. Aurelia creates it the first time the app injects IEventAggregator."; "No channels yet. They appear when the app subscribes to a message."; "No signals yet. They appear after the first binding that uses & signal.".

#### Scenario: Empty app [unit]
- **WHEN** an app has no event aggregator and no signaler
- **THEN** the first and third texts are shown

### Requirement: Aurelia 1 Messaging notice
On Aurelia 1 the tab SHALL show heading "Messaging needs Aurelia 2", text "Aurelia 1 event aggregator messages appear in the Timeline's Event bus layer." and a button "Open Timeline" that switches to the Timeline tab.

#### Scenario: v1 notice [e2e]
- **WHEN** the Messaging tab is opened on the v1 fixture and the user activates "Open Timeline"
- **THEN** the Timeline tab is active
