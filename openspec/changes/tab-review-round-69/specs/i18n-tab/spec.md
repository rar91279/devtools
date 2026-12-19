## MODIFIED Requirements

### Requirement: Keys view
The Keys view SHALL list one row per key found in any loaded locale and namespace (`i18next.store.data`), plus one row per literal key the page uses (as in "Key usages") that no locale has, with the columns Key, Namespace (only with two or more namespaces) and one column per loaded locale holding the value (cut at 120 characters), and a cell "untranslated" where that locale lacks the key and another has it, "missing" where no locale has it. Both cells SHALL use the danger text colour.

#### Scenario: Missing everywhere [unit]
- **WHEN** the page uses `[title]forms.nameHint` and no locale has `forms.nameHint`
- **THEN** the Keys view has a `forms.nameHint` row whose locale cells read "missing" and the footer adds "1 missing everywhere"

#### Scenario: Untranslated cell [unit]
- **WHEN** `en.translation` has `forms.subtitle` and `de.translation` does not
- **THEN** the `forms.subtitle` row's `de` cell reads "untranslated" in the danger text colour

#### Scenario: Filter [unit]
- **WHEN** the user types `title` in the key filter
- **THEN** only keys containing `title` are listed and the footer reads "1 match"

#### Scenario: One namespace [unit]
- **WHEN** every key is in the `translation` namespace
- **THEN** the Keys table has no Namespace column

### Requirement: Keys view filters
The Keys view SHALL offer a key filter, a Namespace picker (only with two or more namespaces) and the layer-chip "Untranslated only" (`aria-pressed`; rows untranslated in the active locale). At most 5,000 keys SHALL be listed, then "and N more" in the footer. Below about 520 px of tab width the table SHALL keep Key and the active locale and add "Untranslated in".

#### Scenario: Untranslated only [unit]
- **WHEN** the active locale is `de` and the "Untranslated only" chip is pressed
- **THEN** only keys that `de` lacks and another locale has are listed, and the chip has `aria-pressed="true"`

### Requirement: Key detail
Selecting a key SHALL show a header with the key and its reveal action, its value per loaded locale, the line saying which locale answers for the active locale ("<active> has its own text", "<active> falls back to <locale>" by the resolved chain, or "<active> shows the key"), and a collapsible "Used on page" section with the usage count in its count slot. The detail SHALL NOT repeat the key and namespace as facts.

#### Scenario: Fallback answers [unit]
- **WHEN** the active locale is `de`, the chain is `de, en` and only `en` has the key
- **THEN** the detail reads "de falls back to en"

#### Scenario: i18n detail sections [unit]
- **WHEN** a key used by one element is selected
- **THEN** "Used on page" is a section header with the count 1, and the detail has no Key or Namespace fact and no `h3`

## ADDED Requirements

### Requirement: i18n list keyboard
The Keys list SHALL be a keyboard listbox like the Plugins list: one Tab stop, Up and Down, Home and End move the selection, and it fills the pane width.

#### Scenario: i18n list keyboard [unit]
- **WHEN** the Keys list has focus on its first row and the user presses Down, then End
- **THEN** the second row is selected, then the last row, and only the selected row has `tabindex="0"`

### Requirement: Announced i18n match count
While the key filter has text the footer SHALL show the shared match count ("1 match", "No matches"), which the panel announces like the other tabs' counts.

#### Scenario: Count announced [unit]
- **WHEN** the filter `title` matches one key
- **THEN** the status text "1 match" is passed to the announcer

### Requirement: Quiet i18n footer and locale title
The footer SHALL show "N untranslated in <locale>" only when N is above 0, and the "Locale" picker SHALL have the title "Switch the app to this locale".

#### Scenario: Nothing untranslated [unit]
- **WHEN** every key exists in the active locale
- **THEN** the footer has no "untranslated" item and the picker's title is "Switch the app to this locale"
