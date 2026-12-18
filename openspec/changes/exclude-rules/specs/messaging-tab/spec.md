## ADDED Requirements

### Requirement: Exclude messages
The message detail SHALL offer "Exclude this message", which adds a message rule for the message's name and announces "<name> rows will not be recorded". The hook SHALL NOT log, hold or count a message whose channel or type name matches a message rule, on Aurelia 1 and Aurelia 2. While message rules exist, a "Not recorded" chip list under the Messages toolbar SHALL show them, each with a × button labelled "Record <name> again".

#### Scenario: Excluded channel [unit]
- **WHEN** the rules hold `{ on: 'message', name: 'tick' }` and the page publishes `tick` and `user:saved`
- **THEN** `getMessageLog(0)` holds `user:saved` only and the `tick` publish count is unchanged

#### Scenario: Exclude from the detail [e2e]
- **WHEN** the user excludes a channel from its message detail on the Aurelia 2 and the Aurelia 1 fixture and the page publishes it again
- **THEN** no new message of that channel appears and its chip shows
