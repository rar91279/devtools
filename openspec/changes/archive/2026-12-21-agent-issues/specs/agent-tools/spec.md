## ADDED Requirements

### Requirement: Issues tool
`aurelia_issues` SHALL take no input and return `issues`, one list worst first of errors, stuck activations (Aurelia 2), slow interactions, leaked components, warnings and unheard publishes, each as `{ kind, text, componentId?, componentName?, ms?, count? }`, at most 50 (`truncated: true` past that), masked like the other tools, and `off`, sentences naming each source not collecting now. It SHALL read only.

#### Scenario: Ranked issues [unit]
- **WHEN** the hook holds one error of `aui-3`, one warning row and one slow interaction of 300 ms, and an agent executes `aurelia_issues`
- **THEN** `issues` lists the error first, then the slow interaction, then the warning, each with its kind and text

#### Scenario: Nothing collected [unit]
- **WHEN** nothing is recorded, the Timeline and the Messaging log do not record, and an agent executes `aurelia_issues`
- **THEN** `issues` is empty and `off` names warnings and unheard publishes

#### Scenario: Masked text [unit]
- **WHEN** an error message holds `token: "x"` and the Hide values pattern is the default
- **THEN** the issue's text shows `[hidden]` for it

#### Scenario: Cap [unit]
- **WHEN** 60 errors are recorded
- **THEN** `issues` holds 50 entries and `truncated` is true

#### Scenario: Issues in Chrome [e2e]
- **WHEN** the user clicks the fixture's error button and an agent executes `aurelia_issues` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the first issue is that error with the component's name
