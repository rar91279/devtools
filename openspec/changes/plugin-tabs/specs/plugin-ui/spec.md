## ADDED Requirements

### Requirement: Plugins with their own tab
The Plugins tab SHALL also list a detected plugin that has its own tab (`au:i18n`, `au:validation`), labelled "i18n" or "Validation". Its detail SHALL read "<label> has its own tab." with an "Open <label> tab" button in the Components-header button style that shows that tab. Only these two well-known plugins get their own tab; every other plugin stays a Plugins panel.

#### Scenario: Link to the i18n tab [unit]
- **WHEN** the user selects "i18n" in the listbox and presses "Open i18n tab"
- **THEN** the i18n tab is selected and `getPluginPanels` is not asked for an i18n panel

## MODIFIED Requirements

### Requirement: Plugins tab
The panel SHALL show the "Plugins" tab last. It SHALL list the panels in a listbox named "Plugin panels" sorted by `order`, then label, and show the selected panel's content with the shared Refresh button ("Refresh plugin data") as the last control of its toolbar.

#### Scenario: Tab copy [unit]
- **WHEN** the Plugins tab is shown
- **THEN** its title is "Plugins: panels added by Aurelia plugins and by this app" and the Refresh button's title is "Read plugin data again from the page"

#### Scenario: Tab appears with i18n
- **WHEN** the panel opens on the v2 fixture with `?plugins`, which registers `@aurelia/i18n` and `@aurelia/validation-html`
- **THEN** the tab list ends with "Plugins" and the listbox contains "Cart", "Dialogs", "i18n" and "Validation"

### Requirement: Plugins tab only with plugin panels
The Plugins tab SHALL exist only while the page has at least one plugin panel, `au:i18n` or `au:validation`. The plugin register example and the "Plugin API documentation" link SHALL live in the user guide's Plugin API section, not in the panel. After a new document loads (a reload or a full page load), the panel SHALL read the plugin list again once the app is detected, so the tab follows the new page.

#### Scenario: No plugin panels [unit]
- **WHEN** `getPluginPanels()` returns no panels and `getPlugins()` lists neither `au:i18n` nor `au:validation`
- **THEN** the panel has no Plugins tab and no register example

#### Scenario: Only i18n [unit]
- **WHEN** `getPluginPanels()` returns no panels and `getPlugins()` lists `au:i18n`
- **THEN** the panel has a Plugins tab whose listbox holds only "i18n"

#### Scenario: Reload without plugins [unit]
- **WHEN** the page had plugin panels and a new document without plugin panels, i18n or validation loads
- **THEN** the Plugins tab is removed after the next detection check

### Requirement: Plugins tab shows real content on the fixtures
The v2 fixture SHALL offer a visible "Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)" link on its home page, and with plugins on the Plugins tab SHALL list "Cart", "Dialogs", "i18n" and "Validation", Cart and Dialogs each with at least one row of content, and the panel SHALL show the i18n and Validation tabs. The v1 fixture SHALL offer the same with "V1 Cart".

#### Scenario: Turn on from the home page [e2e]
- **WHEN** the user opens `/`, follows "Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)" and shows the Plugins tab in real DevTools
- **THEN** the listbox "Plugin panels" has "Cart", "Dialogs", "i18n" and "Validation", the tab list has i18n and Validation after Store, and "Open i18n tab" shows the i18n tab

#### Scenario: Validation in the inspector [e2e]
- **WHEN** plugins are on and the forms page component is selected
- **THEN** the inspector has a "Validation" section with "Errors" and "Validate now"

#### Scenario: Off by default [e2e]
- **WHEN** the v2 fixture is opened at `/`
- **THEN** the home page reads "Plugins are off." and the panel has no Plugins, i18n or Validation tab

#### Scenario: v1 fixture plugins [e2e]
- **WHEN** the user opens the v1 fixture's `/plugin-demo?plugin` and shows the Plugins tab in real DevTools
- **THEN** the listbox has "V1 Cart", "Dialogs", "i18n" and "Validation" and the i18n and Validation tabs are shown; after "Open dialog" the Dialogs table has one row; selecting `plugin-demo` and pressing "Validate now" with an empty Name shows Errors 1 and a row "name"
