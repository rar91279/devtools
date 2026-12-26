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

## REMOVED Requirements

### Requirement: Plugins with their own tab
**Reason**: The rows held only a link to the tab beside them (user, 2026-12-26).
**Migration**: i18n and Validation are reached through their own tabs.
