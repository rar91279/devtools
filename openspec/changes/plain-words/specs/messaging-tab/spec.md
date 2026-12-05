## ADDED Requirements

### Requirement: Plain Messaging empty states
The Messaging tab SHALL use: "No event aggregator yet. Aurelia creates it the first time the app injects IEventAggregator."; "No channels yet. They appear when the app subscribes to a message."; "No message types yet. They appear when the app subscribes with a message class."; "No signals yet. They appear after the first binding that uses & signal.".

#### Scenario: Empty app [unit]
- **WHEN** an app has no event aggregator and no signaler
- **THEN** the first and last texts are shown
