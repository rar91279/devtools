## MODIFIED Requirements

### Requirement: Message detail
Selecting a message SHALL show its name, time and subscriber count, the payload (object payloads in the shared property list, other values as text), and "Received by" with one row per subscriber as "Received by rows" says. **Log to console** (Alt+L, title "Log the payload to the console") SHALL log the payload to the console and **Copy as JSON** in "More actions" SHALL copy the hook's JSON of the payload.

#### Scenario: Detail and actions (unit)
- **WHEN** a `user:saved` message delivered to `onUserSaved` (site `app.ts:39`, owner `app`) and to a subscribeOnce arrow (site `app.ts:41`) is selected
- **THEN** "Received by" lists "onUserSaved" with the link "app" and a Sources title ending "(app.ts:39)", and the arrow row with "subscribeOnce"; Log to console logs console target `{ kind: 'message', seq }` and Copy as JSON writes the hook's JSON and announces "Copied the user:saved payload as JSON"

#### Scenario: Group defaults
- **WHEN** the tab is first shown
- **THEN** Channels, Message types and Signals are expanded and Framework channels is collapsed
- **AND** the Channels group's title says "Root container only"

### Requirement: Exclude messages
The message detail SHALL offer "Exclude this message" in "More actions", which adds a message rule for the message's name and announces "<name> rows will not be recorded". The hook SHALL NOT log, hold or count a message whose channel or type name matches a message rule, on Aurelia 1 and Aurelia 2. While message rules exist, a "Not recorded" chip list under the Messages toolbar SHALL show them, each with a × button labelled "Record <name> again".

#### Scenario: Excluded channel [unit]
- **WHEN** the rules hold `{ on: 'message', name: 'tick' }` and the page publishes `tick` and `user:saved`
- **THEN** `getMessageLog(0)` holds `user:saved` only and the `tick` publish count is unchanged

#### Scenario: Exclude from the detail [e2e]
- **WHEN** the user excludes a channel from its message detail on the Aurelia 2 and the Aurelia 1 fixture and the page publishes it again
- **THEN** no new message of that channel appears and its chip shows
