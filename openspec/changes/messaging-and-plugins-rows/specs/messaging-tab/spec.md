## MODIFIED Requirements

### Requirement: Message detail
Selecting a message SHALL show its name, time and subscriber count, the payload (object payloads in the shared property list, other values as text), and "Received by" with one row per subscriber as "Received by rows" says. **Log payload** (Alt+L) SHALL log the payload to the console and **Copy as JSON** SHALL copy the hook's JSON of the payload.

#### Scenario: Detail and actions (unit)
- **WHEN** a `user:saved` message delivered to `onUserSaved` (site `app.ts:39`, owner `app`) and to a subscribeOnce arrow (site `app.ts:41`) is selected
- **THEN** "Received by" lists "onUserSaved" with the link "app" and a Sources title ending "(app.ts:39)", and the arrow row with "subscribeOnce"; Log payload logs console target `{ kind: 'message', seq }` and Copy as JSON writes the hook's JSON and announces "Copied the user:saved payload as JSON"

#### Scenario: Group defaults
- **WHEN** the tab is first shown
- **THEN** Channels, Message types and Signals are expanded and Framework channels is collapsed
- **AND** the Channels group's title says "Root container only"

## ADDED Requirements

### Requirement: Received by rows
A Received by row SHALL read like a Subscribers row: the subscriber name, `subscribeOnce` or `bound`, then its owner as a link titled "Select <owner> in Components", and a compact Sources button whose title names the subscribe site ("Open onUserSaved in Sources (app.ts:39)"). Without a Sources target the site SHALL show as muted text.

#### Scenario: Site in the title [unit]
- **WHEN** a delivered subscriber has site `app.ts:39` and a Sources target
- **THEN** its row shows no site text and the Sources title ends with "(app.ts:39)"
