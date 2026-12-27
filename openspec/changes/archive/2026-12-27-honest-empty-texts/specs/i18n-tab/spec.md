## ADDED Requirements

### Requirement: Keys of the library
On Aurelia 1 the keys that aurelia-i18n brings itself SHALL be hidden behind the chip "Framework" (`aria-pressed`, title "Show the <n> keys of aurelia-i18n"). A key the app defines or translates SHALL always be shown. Without such keys there SHALL be no chip. The counts SHALL follow the shown keys. The library's own RelativeTime SHALL tell its texts, no list of names.

#### Scenario: Library keys [unit]
- **WHEN** the page has 2 keys of the app and 25 of the library
- **THEN** two keys are listed, and 27 with the chip pressed

#### Scenario: Translated by the app [unit]
- **WHEN** the app translates one of the library's keys
- **THEN** that key is listed without the chip

#### Scenario: One other text [unit]
- **WHEN** one of the loaded locales has a text for a library key that is not the one of the library
- **THEN** the key counts as a key of the app

#### Scenario: Remembered choice [unit]
- **WHEN** the user presses the chip
- **THEN** the choice is stored

#### Scenario: Agent's answer [unit]
- **WHEN** an agent reads the i18n data
- **THEN** the answer has all keys
