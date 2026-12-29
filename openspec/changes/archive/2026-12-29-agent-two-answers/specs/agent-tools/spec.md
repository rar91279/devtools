## MODIFIED Requirements

### Requirement: Profiler stop report per activity
`aurelia_profiler` `stop` SHALL add per activity, when the Profiler has them, `cause` (the cause label), `components` (at most 5, order and times as in Ranked: `componentId`, `name`, `ms`, `own`, `waiting`) and `bindings` (the 3 slowest: `expression`, `target`, `ms`, `count`), and for a long frame `longFrame` (the longest: `ms`, and `mostTimeIn` with `name`, `ms`, `instances`, by the Profiler's rule). Each slow interaction SHALL add `componentId`. All SHALL be masked.

#### Scenario: Activity report [unit]
- **GIVEN** an agent's recording with one update activity caused by a click, with spans of three components and update spans listing four bindings
- **WHEN** the agent executes `stop`
- **THEN** that activity has `cause` with the click's label, `components` in the order of the Ranked view, and `bindings` with the three slowest bindings

#### Scenario: Most time in a long frame [unit]
- **WHEN** an activity has two long frames and `user-list` took most of the longer one
- **THEN** `longFrame` has its length and names `user-list` with the time the Profiler shows

#### Scenario: Nobody took most [unit]
- **WHEN** no component took at least half of the long frame
- **THEN** `longFrame` has only `ms`

#### Scenario: No long frame [unit]
- **WHEN** an activity has none
- **THEN** it has no `longFrame`

### Requirement: What forms hides and leaves out
Each error SHALL have the `value` that the Validation tab shows. The message and the value of a field whose name, or a name in its path, Hide values matches SHALL be hidden. Without an id, `forms` SHALL also list the fields that no validation controller has registered. A list that is cut SHALL say how many are left out.

#### Scenario: Nested field [unit]
- **WHEN** Hide values is `^password$` and a rule on `user.password` fails
- **THEN** its message is `[hidden]`

#### Scenario: Value of an error [unit]
- **WHEN** the rule `minLength` refuses the name `Al`
- **THEN** the error has the value `"Al"`

#### Scenario: Hidden value [unit]
- **WHEN** the refused property is `user.password`, or an object whose preview holds the key `password`
- **THEN** the value is `[hidden]`; an error without a value has none
