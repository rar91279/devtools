## ADDED Requirements

### Requirement: Way to the event of a message
When a message has a stack without a line of app code, no cause is known and the Timeline does not record, "Published from" SHALL show the same sentence and link as the Store.

#### Scenario: Publish from a template [unit]
- **WHEN** a message was published by framework code only
- **THEN** the section reads "Record the Timeline and repeat to see the event." and its link starts the recording
