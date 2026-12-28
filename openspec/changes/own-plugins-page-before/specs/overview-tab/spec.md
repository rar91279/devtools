## ADDED Requirements

### Requirement: Own plugins of an app
The Overview SHALL name after "Plugins" the panels that the Plugins tab lists, those of the app included, without i18n and Validation, each as a link that selects it there. The read SHALL run no code of a plugin. Without a plugin there SHALL be no line. Aurelia 1 and Aurelia 2.

#### Scenario: Own plugin [unit]
- **WHEN** the app registered the panel "Cart" and has dialogs
- **THEN** the line reads "Plugins Cart Dialogs" in the order of the Plugins tab, and Cart opens it there

#### Scenario: In Chrome [e2e]
- **WHEN** the Overview is shown on a fixture with an own plugin panel
- **THEN** its name is listed
