## MODIFIED Requirements

### Requirement: Set from on a change
The details of a Change row SHALL show "Set from <file>:<line>" of the original source, with Open in Sources and Open in editor in the action row, when the line of app code that wrote the value is known, and nothing about it otherwise. Without a source map file and line are those of the built file. An original in Aurelia or `node_modules` counts as not known. In a loaded file it is "Recorded at <file>" without a line, because nothing can look it up.

#### Scenario: Known writer [e2e]
- **WHEN** the Timeline records, `value` is watched and `Counter.increment` sets it
- **THEN** the details of its Change row read "Set from" with the original file and line

#### Scenario: Unknown writer [unit]
- **WHEN** a Change row has no place
- **THEN** its details have no "Set from" and no Sources and Editor

#### Scenario: Aurelia inside the bundle [unit]
- **WHEN** the source map places the write in `node_modules/@aurelia/runtime`
- **THEN** the details have no "Set from"

#### Scenario: Loaded file [unit]
- **WHEN** a loaded file has a Change row whose place is line 3 of `app.ts`
- **THEN** its details read "Recorded at app.ts"
