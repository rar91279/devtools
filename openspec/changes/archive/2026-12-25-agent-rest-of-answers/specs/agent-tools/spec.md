## ADDED Requirements

### Requirement: Template and scope areas
`aurelia_read` SHALL read `template` (the bindings of one component as its template writes them, and its template controllers) and `scope` (the scope chain of one component, nearest first, with the names each frame gives) on Aurelia 1 and 2, masked. A template controller inside another component SHALL NOT be listed. The rows the user has open in the panel SHALL stay.

#### Scenario: Template [e2e]
- **WHEN** an agent reads `template` and `scope` of `counter` on both fixtures
- **THEN** the first lists its bindings and the second starts with `counter`

#### Scenario: Value that JSON cannot hold [unit]
- **WHEN** bindings hold a bigint, `NaN` and `undefined`
- **THEN** their values are the texts `5n`, `NaN` and `undefined`

#### Scenario: Hidden binding [unit]
- **WHEN** a binding reads `user.password`
- **THEN** its value is `[hidden]`

### Requirement: Forms and i18n areas
Where the app uses the validation or i18n plugin, `aurelia_read` SHALL read `forms` (per validation controller, or for those of one component with an id, its component, fields, rules and errors) and `i18n` (locale, fallbacks, missing and untranslated keys, filtered by an id). Elsewhere it SHALL return an `error` that says the app does not use the plugin.

#### Scenario: Form error [e2e]
- **WHEN** a field of the fixture's form is invalid and an agent reads `forms`, on both fixtures
- **THEN** the answer names the field, the rule and the message

#### Scenario: Missing text [e2e]
- **WHEN** an agent reads `i18n` on both fixtures
- **THEN** the answer names the current locale and the keys without a text

#### Scenario: Plugins script loaded on demand [unit]
- **WHEN** an agent reads `forms` in the installed hook before the panel loaded the plugins script
- **THEN** the script is asked for once and the answer holds the controllers

#### Scenario: Plugin not used [unit]
- **WHEN** the app has no validation plugin
- **THEN** `forms` returns the `error` and no script is loaded for it

### Requirement: What forms hides and leaves out
The message of a field whose name, or a name in its path, Hide values matches SHALL be hidden. Without an id, `forms` SHALL also list the fields that no validation controller has registered. A list that is cut SHALL say how many are left out.

#### Scenario: Nested field [unit]
- **WHEN** Hide values is `^password$` and a rule on `user.password` fails
- **THEN** its message is `[hidden]`

### Requirement: Where a class is defined
The area `definition` SHALL give `file` and `line` of the component's class when DevTools finds its text exactly once in the scripts of the page's origin and their source map names the file. Otherwise both SHALL be missing; when DevTools does not answer within 5 s a `note` SHALL say so. For this DevTools SHALL request nothing from another origin. The project root from Settings SHALL NOT be given.

#### Scenario: Source map [e2e]
- **WHEN** an agent reads `definition` of `counter` on the Aurelia 2 fixture
- **THEN** `file` ends with the file of `counter` and `line` is that of its class

#### Scenario: Two places [unit]
- **WHEN** the text of the class stands in two scripts
- **THEN** there is no `file` and no `line`

#### Scenario: No source map [unit]
- **WHEN** the script with the class has no source map, or one on another origin
- **THEN** there is no `file` and no `line`, and nothing is requested from that origin

#### Scenario: Odd id [unit]
- **WHEN** the page names something other than `aui-<n>`
- **THEN** the devtools page asks nothing
