## ADDED Requirements

### Requirement: Updates count
The Updates section's count slot SHALL read "off" while the update-tracking setting is off, and once the section is expanded with the setting on, the number of listed updates or "none". Aurelia 1 and Aurelia 2.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off
- **THEN** the Updates header count reads "off"

#### Scenario: Count of listed updates [unit]
- **WHEN** the setting is on and the expanded section lists two updates
- **THEN** the header count reads "2"; with no update it reads "none"

## MODIFIED Requirements

### Requirement: Answered-by line on injected rows
Each Injected services entry SHALL be one line in the panel and the panes: field (when a field holds it), key (the Services link in the panel), kind, then, joined by " · ", the lifetime (unless unknown) and the answering owner (a select link when it has an owner id, else its name or "a parent container"). When no container answers, the head of the resolver or not-registered text (up to its first ":" or " (") SHALL replace lifetime and owner. No second line, no instance preview.

#### Scenario: Line rendered [unit]
- **WHEN** the inspector renders a dependency `ScopedCounter` (kind class) held in field `counter`, answered by `service-scope` as `singleton` and shadowing Root
- **THEN** the row reads "counter ScopedCounter class · singleton · service-scope in 2 containers" on one line, `service-scope` is a link, the title contains "from service-scope · singleton" and "also registered in Root (not used)", and the row has no `.dep-preview`

#### Scenario: No container answers [unit]
- **WHEN** the inspector renders `Lonely` with the not-registered text for a class and no `answeredBy`
- **THEN** the row reads "Lonely class · not registered" and its title holds the full not-registered text

#### Scenario: Unnamed owner [unit]
- **WHEN** a dependency is answered by a container with no owner name and lifetime `unknown`
- **THEN** the row ends with "a parent container" as plain text

#### Scenario: Narrow pane [e2e]
- **WHEN** the user selects `service-scope` on the v2 fixture with the Elements pane about 300 px wide
- **THEN** every Injected services row is one row high, no kind word is visible and the ScopedCounter row shows no shadow count, its title still saying "also registered in"

#### Scenario: Aurelia 1 aggregator in real DevTools [e2e]
- **WHEN** the user selects `service-scope` on the Aurelia 1 fixture and opens Dependency injection
- **THEN** its `EventAggregator` row reads "singleton · service-scope" and "in 2 containers", and its title says "also registered in Root (not used)"

### Requirement: Unused registration flag and row title
When a farther container registers an injected key too, its row SHALL end with "in <n> containers" in the warning colour (hidden below 320 px, no short form), n counting the answering and the shadowed containers. Each row's title SHALL hold "from <owner> · <lifetime>", "also registered in <owners> (not used)" when shadowed, and the full resolver text. The Injected services list SHALL be `role="list"` with `role="listitem"` rows.

#### Scenario: Flag and title [unit]
- **WHEN** the inspector renders a dependency answered by `service-scope` as `singleton` and shadowing Root
- **THEN** the row ends with "in 2 containers", its title contains "also registered in Root (not used)", and the list has `role="list"`

#### Scenario: Resolver text in the title [unit]
- **WHEN** the inspector renders a v1 `Lazy.of(ApiClient)` dependency answered by Root with resolver text "resolved when first used"
- **THEN** the row reads "Lazy.of(ApiClient) singleton · Root" and its title contains "resolved when first used"
