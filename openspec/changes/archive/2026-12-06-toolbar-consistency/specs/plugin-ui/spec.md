## MODIFIED Requirements

### Requirement: Plugins tab
The panel SHALL always show a "Plugins" tab after Messaging. It SHALL list the panels in a listbox named "Plugin panels" sorted by `order`, then label, and show the selected panel's content with the shared Refresh button ("Refresh plugin data") as the last control of its toolbar.

#### Scenario: Tab copy [unit]
- **WHEN** the Plugins tab is shown
- **THEN** its title is "Plugins: panels added by Aurelia plugins and by this app (Alt+[ / Alt+] to switch tabs)" and the Refresh button's title is "Reload plugin data from the page"

#### Scenario: Tab appears with i18n
- **WHEN** the panel opens on the v2 fixture with `?plugins`, which registers `@aurelia/i18n`
- **THEN** the tab list ends with "Plugins" and the listbox contains "Cart", "i18n" and "Dialogs"
