## ADDED Requirements

### Requirement: Calls while recording
A value converter's detail SHALL show the section "Calls while recording" after "Used in" when the hook counted calls for it, one row per caller: the component as a link to Components, the expression, the target (Aurelia 2), "from view" for `fromView` calls, and "×<count>". Its count slot SHALL show the number of callers and "and n more" SHALL follow the capped list. Without counted calls the section SHALL be hidden. Aurelia 1 and Aurelia 2.

#### Scenario: No calls [unit]
- **WHEN** a value converter's detail opens and `getConverterCalls` returns no calls
- **THEN** there is no "Calls while recording" section

#### Scenario: Calls in Chrome [e2e]
- **WHEN** the user records the Timeline, uses the fixture page that renders a converter, stops, and opens that converter in Resources, on each fixture
- **THEN** "Calls while recording" lists the calling component with its expression and a count, and its link selects the component in Components

### Requirement: Calls header title
The "Calls while recording" header title SHALL read "Bindings that called <name> while the Timeline recorded."; on Aurelia 1 it SHALL add "Aurelia 1 does not pass the binding to a converter, so the target is not known.".

#### Scenario: Aurelia 1 title [unit]
- **WHEN** the section shows calls on an Aurelia 1 app
- **THEN** its header title ends with "so the target is not known."
