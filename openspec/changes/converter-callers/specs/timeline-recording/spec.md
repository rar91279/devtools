## ADDED Requirements

### Requirement: Value converter callers while recording
While the Timeline records, the hook SHALL count value converter calls per converter and caller. On Aurelia 2 it SHALL wrap each binding prototype's `useConverter`, so the caller is the binding: its component, expression, target and direction (`toView` or `fromView`). On Aurelia 1 it SHALL wrap `ValueConverter.prototype.evaluate` (toView) and `assign` (fromView), so the caller is the scope's component and the converter part of the expression, with no target. Aurelia 1 and Aurelia 2.

#### Scenario: Aurelia 2 caller [unit]
- **GIVEN** recording is on and a `PropertyBinding` of `user-card` with `born | dateFormat` updates its `span` text twice
- **WHEN** `getConverterCalls('dateFormat')` is read
- **THEN** it has one call with `componentName` "user-card", expression "born | dateFormat", target "text", mode "toView" and count 2

#### Scenario: Aurelia 1 caller [unit]
- **GIVEN** recording is on and a v1 binding in `home-page` evaluates `msg | probeLocale & signal:'locale'`
- **WHEN** `getConverterCalls('probeLocale')` is read
- **THEN** it has one call with that component, the expression `msg | probeLocale` and no target

### Requirement: Converter call counts and read
Counts SHALL be capped at 100 converters and 50 callers each, `more` counting each further caller once, and cleared when a recording starts. `getConverterCalls(name)` SHALL return `{ recording, calls, more }`, JSON-safe, calls sorted by count. While not recording, the converter wrappers SHALL follow "Flag-only cost when not recording".

#### Scenario: Not recording [unit]
- **GIVEN** the wrapper was installed and recording stopped
- **WHEN** a binding calls a converter 1,000 times
- **THEN** the converter gets the same `this`, arguments and results, and the counts stay empty

#### Scenario: Caps [unit]
- **WHEN** 60 bindings call one converter while recording
- **THEN** `calls` has 50 entries and `more` is 10
