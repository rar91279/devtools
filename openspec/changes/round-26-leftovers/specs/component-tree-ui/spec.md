## ADDED Requirements

### Requirement: First tree read on open retries
When the Components tab's first tree read after it opens gets no answer (no hook yet) or no app, the tab SHALL read the tree again every 500 ms, up to 20 reads, and stop at the first read that answers with an app, on Aurelia 1 and Aurelia 2; it SHALL show the error or empty state only after the last read.

#### Scenario: Hook answers on the second read [unit]
- **WHEN** the first `getComponentTreeV2` answers `null` and the second answers one app with a `counter` row
- **THEN** after 500 ms the tree shows the `counter` row and no error is shown

#### Scenario: Page without Aurelia [unit]
- **WHEN** every read answers with no app
- **THEN** the tab reads 21 times in total and then shows its empty state, and reads no more

#### Scenario: Answer on the first read [unit]
- **WHEN** the first read answers with an app
- **THEN** no further read is scheduled

#### Scenario: Panel opened before the hook answers [e2e]
- **WHEN** 25 fresh panels are opened on the Aurelia 1 fixture as the page navigates (opt-in loop, `ROW_LOOP=1`)
- **THEN** every panel shows the `counter` row within 3 s of the hook answering
