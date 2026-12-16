## ADDED Requirements

### Requirement: Empty log text without a filter
When the log holds only Aurelia's own messages, they are hidden and the message filter is empty, the log SHALL say "Only Aurelia's own messages so far. Check Include Aurelia's own messages to see them." With a filter it SHALL say `No messages match "<filter>".`

#### Scenario: Only framework messages [unit]
- **WHEN** the log holds one `au:router:navigation-end` message, framework messages are hidden and the filter is empty
- **THEN** the log shows "Only Aurelia's own messages so far. Check Include Aurelia's own messages to see them."; with the filter `user` it shows `No messages match "user".`
