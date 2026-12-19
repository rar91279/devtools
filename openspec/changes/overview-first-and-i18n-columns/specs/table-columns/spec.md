## ADDED Requirements

### Requirement: i18n Missing columns
The i18n Missing table SHALL have resize handles and the Columns menu per the existing table-columns requirements, with Key as the main column and Namespace, Locale, Kind and Count as the others, saved as `i18n-missing`. Aurelia 1 and Aurelia 2.

#### Scenario: Missing columns [unit]
- **WHEN** the Missing view shows rows and the user unchecks Kind in its Columns menu
- **THEN** the Kind header and cells are hidden and the saved value for `i18n-missing` hides `kind`, and Key is checked and disabled

### Requirement: i18n Keys columns
The i18n Keys table SHALL have resize handles and the Columns menu, with Key as the main column and Namespace, one column per loaded locale and Untranslated in as the others, saved as `i18n-keys`. The column list SHALL come from the snapshot's loaded locales and SHALL be built again only when that list changes. A hidden locale column SHALL leave the header and every row.

#### Scenario: Keys locale columns [unit]
- **WHEN** the snapshot's loaded locales are `en` and `de`
- **THEN** the Keys Columns menu lists Key, Namespace, en, de and Untranslated in

#### Scenario: Hide a locale [unit]
- **WHEN** the user unchecks `de` in the Keys Columns menu
- **THEN** no `de` header or cell is rendered and the `en` cells are unchanged

#### Scenario: Same locales keep the columns [unit]
- **WHEN** the snapshot is read again with the same loaded locales after the user widened the Key column
- **THEN** the Keys table keeps the same column object and the Key width

#### Scenario: i18n columns in Chrome [e2e]
- **WHEN** the user drags the Key edge and hides a column in both i18n tables on the v2 `/forms?plugins` and v1 `/plugin-demo?plugin` pages, then closes and reopens DevTools
- **THEN** the width and hidden column are kept and "Reset columns" restores them
