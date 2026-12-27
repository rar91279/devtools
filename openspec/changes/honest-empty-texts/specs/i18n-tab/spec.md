## ADDED Requirements

### Requirement: Keys of the library
On Aurelia 1 the keys that aurelia-i18n brings itself SHALL be hidden behind the chip "Framework" (`aria-pressed`, title "Show the <n> keys of aurelia-i18n"). A key the app defines or translates SHALL always be shown. Without such keys there SHALL be no chip. The counts SHALL follow the shown keys.

#### Scenario: Library keys [unit]
- **WHEN** the page has 2 keys of the app and 25 of the library
- **THEN** two keys are listed, and 27 with the chip pressed

#### Scenario: Translated by the app [unit]
- **WHEN** the app translates one of the library's keys
- **THEN** that key is listed without the chip
