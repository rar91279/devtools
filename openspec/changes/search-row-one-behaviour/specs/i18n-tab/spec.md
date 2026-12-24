## MODIFIED Requirements

### Requirement: Keys view filters
The Keys view SHALL offer a key filter with the regex toggle, a Namespace picker (only with two or more namespaces) and the layer-chip "Untranslated only" (`aria-pressed`; rows untranslated in the active locale) in the search row. At most 5,000 keys SHALL be listed, then "and N more" in the footer. Below about 520 px of tab width the table SHALL keep Key and the active locale and add "Untranslated in".

#### Scenario: Untranslated only [unit]
- **WHEN** the active locale is `de` and the "Untranslated only" chip is pressed
- **THEN** only keys that `de` lacks and another locale has are listed, and the chip has `aria-pressed="true"`

#### Scenario: Sub-tabs at 280 px [e2e]
- **WHEN** the i18n tab is 280 px wide
- **THEN** the selected sub-tab shows its whole word
