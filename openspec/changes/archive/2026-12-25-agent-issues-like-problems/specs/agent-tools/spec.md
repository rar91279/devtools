## MODIFIED Requirements

### Requirement: Issues tool
`aurelia_issues` SHALL take no input and return `issues`, one list worst first of errors, stuck activations (Aurelia 2), unregistered elements, mixed versions, slow interactions, leaked components, warnings and unheard publishes, at most 50 (`truncated: true` past that), masked like the other tools. Repeats SHALL be merged as in the Problems tab. `off` SHALL hold sentences naming each source not collecting now. It SHALL change nothing in the app.

#### Scenario: Ranked issues [unit]
- **WHEN** the hook holds one error of `aui-3`, one warning row and one slow interaction of 300 ms, and an agent executes `aurelia_issues`
- **THEN** `issues` lists the error first, then the slow interaction, then the warning, each with its kind and text

#### Scenario: Unregistered element [e2e]
- **WHEN** the template of the Aurelia 2 and the Aurelia 1 fixture holds `<user-crad>` and an agent executes `aurelia_issues`
- **THEN** an entry names the tag and its component, with the advice of the Problems tab

#### Scenario: Waiting child [unit]
- **WHEN** `app` has been activating for 2 s because its child `slow-panel` waits
- **THEN** the entry has `ms` of about 2000 and `waitingFor` with the id and name of `slow-panel`

#### Scenario: Nothing collected [unit]
- **WHEN** nothing is recorded, the Timeline and the Messaging log do not record, and an agent executes `aurelia_issues`
- **THEN** `issues` is empty and `off` names warnings and unheard publishes

#### Scenario: Masked text [unit]
- **WHEN** an error message holds `token: "x"` and the Hide values pattern is the default
- **THEN** the issue's text shows `[hidden]` for it

#### Scenario: Cap [unit]
- **WHEN** 60 different errors are recorded
- **THEN** `issues` holds 50 entries and `truncated` is true

#### Scenario: Issues in Chrome [e2e]
- **WHEN** the user clicks the fixture's error button and an agent executes `aurelia_issues` on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the first issue is that error with the component's name

## ADDED Requirements

### Requirement: What an issue says
Each entry of `aurelia_issues` SHALL have `kind` and `text` and, where known, `advice`, `next` (the tool and its arguments that lead on), `componentId`, `componentName`, `ms`, `count` and `waitingFor`. Beside the list the answer SHALL hold `aurelia`, the major and, when proven, the exact version, and `records`, what records now.

#### Scenario: Same advice [unit]
- **WHEN** the panel and an agent describe the same unregistered element
- **THEN** both show the same advice, and it holds no name from the page

#### Scenario: Next call [unit]
- **WHEN** an error of `aui-3` is listed
- **THEN** its `next` is `aurelia_read` with `area` `errors` and `id` `aui-3`, and that call answers without `error`

#### Scenario: Version not proven [unit]
- **WHEN** the page gives no proof of its Aurelia version
- **THEN** `aurelia` holds the major alone
