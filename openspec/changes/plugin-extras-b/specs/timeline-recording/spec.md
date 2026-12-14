## ADDED Requirements

### Requirement: Plugins layer rows
The Timeline SHALL have the layer `plugins` for rows that plugins record (plugin-api "Plugin Timeline rows"). It SHALL be part of the layer list and filtered, buffered, cleared and streamed like every other layer. Titles SHALL be cut to 200 characters and details sanitized like other payloads.

#### Scenario: Layer off [unit]
- **WHEN** recording runs without the `plugins` layer
- **THEN** no plugin `timeline` is called and no `plugins` row is added
