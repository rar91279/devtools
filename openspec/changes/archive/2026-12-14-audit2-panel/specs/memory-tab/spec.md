## ADDED Requirements

### Requirement: Every snapshot finishes measuring
The Memory tab SHALL apply each page memory answer to every snapshot still measuring, so a second snapshot does not leave the first at "Measuring…". Clear SHALL be disabled while a snapshot is being taken.

#### Scenario: Two snapshots while measuring [unit]
- **WHEN** snapshot 1 is measuring, snapshot 2 is taken and the next poll answers with a measured page memory
- **THEN** both snapshots show that page memory and polling stops

#### Scenario: Clear while taking [unit]
- **WHEN** a snapshot is being taken
- **THEN** the Clear button is disabled
