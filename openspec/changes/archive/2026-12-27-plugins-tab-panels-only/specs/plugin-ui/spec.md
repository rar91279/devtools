## MODIFIED Requirements

### Requirement: Plugins tab only with plugin panels
The Plugins tab SHALL exist only while the page has at least one plugin panel; i18n and Validation, which have tabs of their own, SHALL NOT count. The plugin register example and the "Plugin API documentation" link SHALL live in the Plugin API section of the Plugins page of the docs, not in the panel. After a new document loads (a reload or a full page load), the panel SHALL read the plugin list again once the app is detected, so the tab follows the new page.

#### Scenario: No plugin panels [unit]
- **WHEN** `getPluginPanels()` returns no panels
- **THEN** the panel has no Plugins tab and no register example

#### Scenario: Only i18n [unit]
- **WHEN** `getPluginPanels()` returns no panels and `getPlugins()` lists `au:i18n`
- **THEN** the panel has an i18n tab and no Plugins tab

#### Scenario: Reload without plugins [unit]
- **WHEN** the page had plugin panels and a new document without plugin panels loads
- **THEN** the Plugins tab is removed after the next detection check

#### Scenario: A panel that appears later on Aurelia 1 [unit]
- **WHEN** an Aurelia 1 page has no plugin panel and a component creates the app's `DialogService`
- **THEN** the panel reads the plugin list again after that tree change, at most every 250 ms, and the Plugins tab appears with "Dialogs"

### Requirement: Plugins tab
The panel SHALL show the "Plugins" tab last. It SHALL list the panels in a listbox named "Plugin panels" sorted by `order`, then label, and show the selected panel's content; plugins with a tab of their own SHALL NOT be listed. The status bar SHALL have no count and hold the shared Refresh button ("Refresh plugin data"); the detail toolbar SHALL hold none.

#### Scenario: Tab copy [unit]
- **WHEN** the Plugins tab is shown
- **THEN** its title is "Plugins: panels added by Aurelia plugins and by this app" and the status bar Refresh button's title is "Read plugin data again from the page"

#### Scenario: Tab appears with i18n
- **WHEN** the panel opens on the v2 fixture with `?plugins`, which registers `@aurelia/i18n` and `@aurelia/validation-html`
- **THEN** the tab list ends with "Plugins" and the listbox contains "Cart" and "Dialogs" and neither "i18n" nor "Validation"

#### Scenario: Own-tab rows are not counted [unit]
- **WHEN** the page has Cart, Dialogs, i18n and Validation
- **THEN** no row says "own tab" and the status bar has no count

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

### Requirement: Plugin package versions
The Plugins tab detail header SHALL show, muted after the title, "<package> <version>" for Dialogs when exactly one version of its package (`@aurelia/dialog`; Aurelia 1 `aurelia-dialog`) is proven for the inspected frame (devtools-settings "Version proof belongs to the app"), with the URL or "Installed: <package> <version>" in the title. Without proof it SHALL show nothing more. The list rows SHALL NOT change.

#### Scenario: Proven Dialogs [unit]
- **WHEN** Dialogs is selected and the inspected frame lists `https://unpkg.com/@aurelia/dialog@2.0.0-rc.2/dist/esm/index.mjs`
- **THEN** the detail header shows "@aurelia/dialog 2.0.0-rc.2"

#### Scenario: Nothing known [unit]
- **WHEN** Dialogs is selected and no URL names its package
- **THEN** the detail header shows only "Dialogs"

#### Scenario: Package of another frame [unit]
- **WHEN** Dialogs is selected and only an iframe lists `https://unpkg.com/@aurelia/dialog@2.0.0-rc.2/dist/esm/index.mjs`
- **THEN** the detail header shows only "Dialogs"

## REMOVED Requirements

### Requirement: Plugins with their own tab
**Reason**: The rows held only a link to the tab beside them (user, 2026-12-26).
**Migration**: i18n and Validation are reached through their own tabs.
