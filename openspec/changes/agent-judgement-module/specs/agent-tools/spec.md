## ADDED Requirements

### Requirement: Judgement loaded on demand
Answers that need the panel's judgement SHALL come from `build/hook-agents.js`, which the devtools page evaluates in the top frame when a tool first needs it, with or without an open panel. The page's request SHALL carry no code and no argument. Discovery SHALL NOT wait for it. When the script does not arrive within 5 s, the tool SHALL return an `error` that says what to do.

#### Scenario: First call [e2e]
- **WHEN** DevTools is open, the Aurelia panel was never shown and an agent executes `aurelia_issues` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** it answers with `issues`, and the script was evaluated once

#### Scenario: Two calls at once [unit]
- **WHEN** two tools need the script before it is there
- **THEN** one request is sent and both answer

#### Scenario: Forged request [unit]
- **WHEN** a page posts the request itself, with any payload
- **THEN** the devtools page evaluates only its own file, at most once per document

#### Scenario: No answer [unit]
- **WHEN** nothing answers for 5 s
- **THEN** the tool returns the `error` and a later call asks again

#### Scenario: Recording kept [unit]
- **WHEN** nothing answers while `aurelia_profiler` `stop` waits
- **THEN** the recording still runs, and a later `stop` answers it

### Requirement: One source of judgement
A text, ranking or rule that the panel shows SHALL come to the agent from the same module in `src/shared`. Advice SHALL be a constant sentence; names, messages and values of the page SHALL stand in fields of their own, masked by Hide values and cut in length.

#### Scenario: Same ranking [unit]
- **WHEN** an agent stops a recording and the Profiler's Ranked view ranks the same activity by instance
- **THEN** both name the same components in the same order with the same total, own and waiting times

#### Scenario: Hidden keys in every source [unit]
- **WHEN** the errors, warnings, store, router, services, updates, causes and component state of a page each hold a `token`, as a key and inside a text, and an agent executes every tool
- **THEN** no answer holds a value of it

#### Scenario: Long text [unit]
- **WHEN** an error message has 600 characters and an agent executes `aurelia_issues`
- **THEN** its `text` is the first 500 characters and "…"

## MODIFIED Requirements

### Requirement: Profiler stop report per activity
`aurelia_profiler` `stop` SHALL add per activity, when the Profiler has them, `cause` (the cause label), `components` (at most 5, in the order and with the times of the Profiler's Ranked view: `componentId`, `name`, `ms`, `own`, `waiting`) and `bindings` (at most 3 slowest bindings of its updates: `expression`, `target`, `ms`, `count`), and each slow interaction SHALL add `componentId`. Everything SHALL be masked like the other tools.

#### Scenario: Activity report [unit]
- **GIVEN** an agent's recording with one update activity caused by a click, with spans of three components and update spans listing four bindings
- **WHEN** the agent executes `stop`
- **THEN** that activity has `cause` with the click's label, `components` in the order of the Ranked view, and `bindings` with the three slowest bindings
