## MODIFIED Requirements

### Requirement: Plugins chip
The Layers toolbar SHALL show a sixth chip "Plugins" (hint "Rows added by Aurelia plugins", key 6) only when a registered plugin has `timeline` (`getPlugins()` lists `hasTimeline`) or the page lists the built-in i18n or Validation plugin. It SHALL be on by default and persist like the other chips; while it is shown, "All layers are off." needs all six chips off and Show all turns all six on. Plugin rows SHALL show the plugin label as their tag.

#### Scenario: No timeline plugin [unit]
- **WHEN** no plugin has `timeline` and the page has neither the built-in i18n nor the Validation plugin
- **THEN** the toolbar has the five chips Events, Messages, Navigation, Errors and Warnings

#### Scenario: Built-in plugins [unit]
- **WHEN** `getPlugins()` lists only `au:i18n` with `hasTimeline` false
- **THEN** the toolbar shows the Plugins chip

#### Scenario: Plugin rows on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user records and presses Add item in the Plugins tab
- **THEN** the Timeline shows the Plugins chip and a row "Item added" tagged "V1 Cart"

#### Scenario: Plugin rows on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user records, presses Add item, then turns the Plugins chip off and presses Add item again
- **THEN** one row "Item added" tagged "Cart" is shown and the second press adds none
