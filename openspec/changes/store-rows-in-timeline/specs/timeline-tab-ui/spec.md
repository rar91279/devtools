## ADDED Requirements

### Requirement: Store actions as rows
While the Timeline records, each action of a store SHALL be a row of the type "Store", titled as in the Store log, at its time, with its cause when that has a row. The start entries of a store and the entries of the extension SHALL be no rows. Without a recording there SHALL be none. The row SHALL offer "Show in Store". Values SHALL follow Hide values, also in the filter. Aurelia 1 and Aurelia 2.

#### Scenario: Action of a click [unit]
- **WHEN** a recorded click dispatches `addItem`
- **THEN** a Store row "addItem" stands after the click and names it as cause

#### Scenario: Action of a timer [unit]
- **WHEN** a timer dispatches `tick` while recording
- **THEN** a Store row "tick" without a cause is there

#### Scenario: Not recording [unit]
- **WHEN** an action arrives while the Timeline does not record
- **THEN** no row is added

#### Scenario: Hidden value [unit]
- **WHEN** the payload holds `token: "abc"` and the filter is `abc`
- **THEN** the row shows `[hidden]` and is not found

#### Scenario: In Chrome [e2e]
- **WHEN** the user records and clicks a dispatching button, on both fixtures
- **THEN** the click and the Store row are listed

### Requirement: Store rows are rows like others
Store rows SHALL count towards the buffer, be filtered, excluded, saved and loaded like other rows, and SHALL NOT start a search for lost rows. The chip "Store" SHALL stand last, only while the page has a store or such rows, and SHALL NOT change the keys 1 to 6. The layers sent to the hook SHALL NOT hold it.

#### Scenario: Buffer [unit]
- **WHEN** the buffer holds 500 rows and 600 actions arrive
- **THEN** 500 rows are kept

#### Scenario: Chip off [unit]
- **WHEN** the user turns "Store" off and the hook answers with its layers
- **THEN** the rows stay hidden and `configureTimeline` never names a store layer

#### Scenario: Saved file [unit]
- **WHEN** a Timeline with a Store row is saved and loaded
- **THEN** the row and its cause are there
