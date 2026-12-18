## MODIFIED Requirements

### Requirement: Plugins tab shows real content on the fixtures
The v2 fixture SHALL offer a visible "Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)" link on its home page, and with plugins on the Plugins tab SHALL list "Cart" and "Dialogs", each with at least one row of content, and the panel SHALL show the i18n and Validation tabs. The v1 fixture SHALL offer the same with "V1 Cart".

#### Scenario: Turn on from the home page [e2e]
- **WHEN** the user opens `/`, follows "Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)" and shows the Plugins tab in real DevTools
- **THEN** the listbox "Plugin panels" has "Cart" and "Dialogs", and the tab list has i18n and Validation after Store

#### Scenario: Validation in the inspector [e2e]
- **WHEN** plugins are on and the forms page component is selected
- **THEN** the inspector has a "Validation" section with "Errors" and "Validate now"

#### Scenario: Off by default [e2e]
- **WHEN** the v2 fixture is opened at `/`
- **THEN** the home page reads "Plugins are off." and the panel has no Plugins, i18n or Validation tab

#### Scenario: v1 fixture plugins [e2e]
- **WHEN** the user opens the v1 fixture's `/plugin-demo?plugin` and shows the Plugins tab in real DevTools
- **THEN** the listbox has "V1 Cart" and "Dialogs" and the i18n and Validation tabs are shown; after "Open dialog" the Dialogs table has one row; selecting `plugin-demo` and pressing "Validate now" with an empty Name shows Errors 1 and a row "name"
