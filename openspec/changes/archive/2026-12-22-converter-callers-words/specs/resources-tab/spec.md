## MODIFIED Requirements

### Requirement: Calls while recording
A value converter's detail SHALL show the section "Called by" after "Used in" when the hook counted calls for it, one row per caller: the component link (when known), the expression, the target (Aurelia 2), `fromView` for `fromView` calls, and the call count in words. Its count slot SHALL show the number of callers, and "and n more" SHALL follow the capped list. Without counted calls the section SHALL be hidden. Aurelia 1 and Aurelia 2.

#### Scenario: No calls [unit]
- **WHEN** a value converter's detail opens and `getConverterCalls` returns no calls
- **THEN** there is no "Called by" section

#### Scenario: Row words [unit]
- **WHEN** a caller `home-page` called `msg|probeLocale` on `text` three times, and an unknown caller once in `fromView`
- **THEN** the rows read "home-page · msg|probeLocale → text · 3 calls" and "value | upper · fromView · 1 call", the second without a leading separator

#### Scenario: Calls in Chrome [e2e]
- **WHEN** the user records the Timeline, uses the fixture page that renders a converter, stops, and opens that converter in Resources, on each fixture
- **THEN** "Called by" lists the calling component with its expression and a call count, and its link selects the component in Components

### Requirement: Calls header title
The "Called by" header title SHALL read "Bindings that called <name> while the Timeline recorded."; on Aurelia 1 it SHALL add "Aurelia 1 does not pass the binding to a converter, so the target is not known.".

#### Scenario: Aurelia 1 title [unit]
- **WHEN** the section shows calls on an Aurelia 1 app
- **THEN** its header title ends with "so the target is not known."

## ADDED Requirements

### Requirement: Used in title points at recording
For a value converter, the "Used in" header title SHALL add "Record the Timeline to see which bindings call it.".

#### Scenario: Converter title [unit]
- **WHEN** a value converter's detail opens
- **THEN** the "Used in" header title ends with "Record the Timeline to see which bindings call it."
