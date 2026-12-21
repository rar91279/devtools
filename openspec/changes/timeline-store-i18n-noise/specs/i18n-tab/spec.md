## MODIFIED Requirements

### Requirement: Key detail
Selecting a key SHALL show a header with the key, its value per loaded locale, a line only when another locale or the key itself answers for the active locale ("<active> falls back to <locale>" by the resolved chain, or "<active> shows the key"), and a collapsible "Used on page" section with the usage count in its count slot, whose rows reveal each use. The header SHALL hold no Reveal action, and the detail SHALL NOT repeat the key and namespace as facts.

#### Scenario: Fallback answers [unit]
- **WHEN** the active locale is `de`, the chain is `de, en` and only `en` has the key
- **THEN** the detail reads "de falls back to en"

#### Scenario: Own text says nothing [unit]
- **WHEN** the active locale has its own text for the key
- **THEN** no answer line is shown and the header has no Reveal button

#### Scenario: i18n detail sections [unit]
- **WHEN** a key used by one element is selected
- **THEN** "Used on page" is a section header with the count 1, and the detail has no Key or Namespace fact and no `h3`
