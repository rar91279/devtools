## MODIFIED Requirements

### Requirement: Message detail
Selecting a message SHALL show its name, time and subscriber count, the payload (object payloads in the shared property list, other values as text), and "Received by" with one row per subscriber as "Received by rows" says. **Log to console** (Alt+L, title "Log the payload to console (Alt+L)") SHALL log the payload to the console and **Copy as JSON** in "More actions" SHALL copy the hook's JSON of the payload.

#### Scenario: Detail and actions (unit)
- **WHEN** a `user:saved` message delivered to `onUserSaved` (site `app.ts:39`, owner `app`) and to a subscribeOnce arrow (site `app.ts:41`) is selected
- **THEN** "Received by" lists "onUserSaved" with the link "app" and a Sources title ending "(app.ts:39)", and the arrow row with "subscribeOnce"; Log to console logs console target `{ kind: 'message', seq }` and Copy as JSON writes the hook's JSON and announces "Copied the user:saved payload as JSON"

#### Scenario: Group defaults
- **WHEN** the tab is first shown
- **THEN** Channels, Message types and Signals are expanded and Framework channels is collapsed
- **AND** the Channels group's title says "Root container only"

### Requirement: Select in Components
Select in Components SHALL switch to the Components tab, select the owner and focus its tree row; for a detached owner it SHALL announce "This component is no longer on the page." and stay.

#### Scenario: Keyboard path to the owner (panel e2e)
- **WHEN** the user focuses the selected tab, goes to Messaging with End (or ArrowLeft from Components), presses Ctrl+F, types `refresh`, presses Escape twice, ArrowDown to `refresh`, Enter, Escape, Alt+Enter and Alt+C
- **THEN** the Components tab is active and the owning component's row is focused
