## MODIFIED Requirements

### Requirement: Plugins tab
The panel SHALL show the "Plugins" tab last. It SHALL list the panels in a listbox named "Plugin panels" sorted by `order`, then label, and show the selected panel's content; link rows for plugins with their own tab SHALL say "own tab". The status bar SHALL read "N panels", counting plugin panels only, and hold the shared Refresh button ("Refresh plugin data"); the detail toolbar SHALL hold none.

#### Scenario: Tab copy [unit]
- **WHEN** the Plugins tab is shown
- **THEN** its title is "Plugins: panels added by Aurelia plugins and by this app" and the status bar Refresh button's title is "Read plugin data again from the page"

#### Scenario: Tab appears with i18n
- **WHEN** the panel opens on the v2 fixture with `?plugins`, which registers `@aurelia/i18n` and `@aurelia/validation-html`
- **THEN** the tab list ends with "Plugins" and the listbox contains "Cart", "Dialogs", "i18n" and "Validation"

#### Scenario: Own-tab rows are not counted [unit]
- **WHEN** the listbox holds Cart, Dialogs, i18n and Validation
- **THEN** i18n and Validation say "own tab" and the status bar reads "2 panels"
