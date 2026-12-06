## ADDED Requirements

### Requirement: Plugins tab shows real content on the fixtures
The v2 fixture SHALL offer a visible "Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)" link on its home page, and with plugins on the Plugins tab SHALL list "Cart", "Dialogs" and "i18n", each with at least one row of content. The v1 fixture SHALL offer "Turn on the page-API plugin (V1 Cart)", after which the Plugins tab lists "V1 Cart".

#### Scenario: Turn on from the home page [e2e]
- **WHEN** the user opens `/`, follows "Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)" and shows the Plugins tab in real DevTools
- **THEN** the listbox "Plugin panels" has "Cart", "Dialogs" and "i18n", and "i18n" shows "Current locale" "en"

#### Scenario: Validation in the inspector [e2e]
- **WHEN** plugins are on and the forms page component is selected
- **THEN** the inspector has a "Validation" section with "Errors" and "Validate now"

#### Scenario: Off by default [e2e]
- **WHEN** the v2 fixture is opened at `/`
- **THEN** the home page reads "Plugins are off." and the panel has no Plugins tab
