# plugin-ui Specification

## Purpose

How plugin content is shown: plugin sections in the inspector of both surfaces, the shared plugin-content element, and the conditional Plugins tab of the Aurelia panel.

## Requirements

### Requirement: Plugin inspector sections
For a selected component, the inspector in both surfaces SHALL show one section per plugin that `getPlugins()` lists with an `inspector` provider, after the built-in sections, titled with the plugin label (no badge), collapsed by default and remembered like other sections. A provider SHALL be called only while its section is expanded, except that of the built-in Validation, which is asked once per selection whether there is something to show.

#### Scenario: Collapsed section costs nothing [unit]
- **WHEN** a component is selected and the section of the plugin "Cart" is collapsed
- **THEN** `getPluginSections` is not requested for it

#### Scenario: Expanded sections are pulled on selection [unit]
- **WHEN** "Validation" was left expanded and another component is selected
- **THEN** `getPluginSections` is requested for that component with only `au:validation`

#### Scenario: Expand shows content
- **WHEN** the user expands "Validation" on the fixture form component
- **THEN** the section shows the rows "Errors" and "Objects" and a "Validate now" button

### Requirement: Plugin content rendering
`<plugin-content>` SHALL render rows as a property list, read-only except rows with `edit` (see "Editable plugin rows"), tables as a `<table>` with column headers, actions as buttons (with a labelled select before the button when the action has choices) and the summary as muted text, all as text only. A plugin error SHALL show "<label> failed: <message>" with Retry; a slow call "Took <n> ms"; cut content "Some content was left out (limit reached).".

#### Scenario: Error and retry [unit]
- **WHEN** a plugin result has `error: 'boom'`
- **THEN** "Cart failed: boom" is shown with a Retry button that re-pulls

#### Scenario: Markup stays text [unit]
- **WHEN** a row value is the string `<b>x</b>`
- **THEN** the literal text `<b>x</b>` is shown

### Requirement: Empty plugin result
A plugin result without content SHALL say "<label> has nothing to show yet." with a Refresh button that pulls the result again.

#### Scenario: Empty result [unit]
- **WHEN** the Cart plugin returns no content
- **THEN** "Cart has nothing to show yet." is shown with a Refresh button that re-pulls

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

### Requirement: Plugins tab updates
The Plugins tab SHALL pull panels only while it is shown: when it becomes active, after detection, on `plugins-changed` and `app-started` events and after the page navigates. While a built-in panel is selected and DevTools shows the tab, it SHALL also read that panel alone, when it is selected or shown and once a second, and redraw it only when it differs. No function of an app's plugin SHALL run for it.

#### Scenario: Hidden tab pulls nothing [unit]
- **WHEN** a `plugins-changed` event arrives while another tab is shown
- **THEN** `getPluginPanels` is not requested until the Plugins tab is shown

#### Scenario: Dialog opened [e2e]
- **WHEN** the Dialogs panel is shown and the page opens a dialog
- **THEN** the panel lists it without Refresh, and after closing says "No dialog is open."

#### Scenario: Panel of an app [unit]
- **WHEN** the panel of an app's own plugin stays selected for 3 s
- **THEN** `getPluginPanels` is not requested again

#### Scenario: Hidden DevTools panel [unit]
- **WHEN** Dialogs is selected and DevTools shows another panel
- **THEN** `getPluginPanels` is not requested, and once at the moment the panel is shown again

### Requirement: Actions run in the page
Activating a plugin action SHALL call `runPluginAction` with the plugin id, action id, the selected choice and, for inspector sections, the component id, then re-pull the content. A failed action SHALL show "Could not run the action: <message>" under the actions.

#### Scenario: Action error [unit]
- **WHEN** `runPluginAction` returns `{ error: 'nope' }`
- **THEN** "Could not run the action: nope" is shown and the content is still re-pulled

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

### Requirement: Expanded plugin sections follow property changes
When the shown component's properties change, the inspector SHALL pull its expanded plugin sections again, at most once per 500 ms, and SHALL pull nothing for collapsed sections or for changes of other components.

#### Scenario: Two pushes, one pull [unit]
- **GIVEN** "Validation" is expanded for the selected component
- **WHEN** two property pushes for it arrive within 500 ms
- **THEN** `getPluginSections` is requested once, with only `au:validation`

#### Scenario: Collapsed costs nothing [unit]
- **WHEN** every plugin section is collapsed and a property push arrives
- **THEN** `getPluginSections` is not requested

#### Scenario: Other component [unit]
- **WHEN** a property push arrives for a component that is not shown
- **THEN** `getPluginSections` is not requested

#### Scenario: Validation follows typing [e2e]
- **WHEN** on the v2 fixture's forms page the user expands "Validation", runs Validate now with an empty name and then types a name
- **THEN** the section's Errors row changes without collapsing the section

### Requirement: Plugin row hints
A plugin row with a `hint` SHALL show the hint as the row's hover text in the Plugins tab and in plugin inspector sections. A row without a hint SHALL show no hover text.

#### Scenario: Hinted row [unit]
- **WHEN** a plugin section has the row `{ label: 'Total', value: 3, hint: 'Items in the cart' }`
- **THEN** the row's property carries the title "Items in the cart"

### Requirement: Action errors belong to one plugin result
A plugin action error SHALL be cleared when the plugin content shows a result with another id, and SHALL stay when the same result is refreshed.

#### Scenario: Switch plugin [unit]
- **WHEN** an action of plugin result `a` failed with "Boom" and the content then shows result `b`
- **THEN** "Boom" is not shown

#### Scenario: Refresh after the action [unit]
- **WHEN** an action of result `a` failed and result `a` is refreshed
- **THEN** the error is still shown

### Requirement: Editable plugin rows
A plugin row with `edit` SHALL be editable in the Plugins tab and in plugin inspector sections like an inspector value ("Click to edit"). Committing SHALL call `editPluginValue` with the plugin id, the row's edit id, the typed value and, for inspector sections, the component id, then pull the content again. A failed edit SHALL show "Could not set <label>: <message>" under the section until a result with another id is shown.

#### Scenario: Edit Items on Aurelia 1 [e2e]
- **WHEN** on the v1 fixture with `?plugin` the user edits Items of "V1 Cart" in the Plugins tab to 7
- **THEN** the row shows 7 after the pull

#### Scenario: Edit Items on Aurelia 2 [e2e]
- **WHEN** on the v2 fixture with `?plugins` the user edits Items of "Cart" to 7, then to `1.5`
- **THEN** the row shows 7, and then "Could not set Items: Items must be a whole number" is shown and Items stays 7

#### Scenario: Read-only rows [unit]
- **WHEN** a plugin row has no `edit`
- **THEN** it is not editable

### Requirement: Plain table cells
Plugin table cells SHALL be plain text: strings without quotes and an empty string as a blank cell; other values use the panel's value format.

#### Scenario: Table cells [unit]
- **WHEN** a table row has the cells `"en"` and `""`
- **THEN** the cells read `en` and an empty cell, without quotes

### Requirement: No repeated plugin title
`<plugin-content>` SHALL NOT show a section title equal to its result's label, since the panel already names it.

#### Scenario: No repeated plugin title [unit]
- **WHEN** the Cart panel's first section is titled "Cart"
- **THEN** that section shows no title, and a section titled "Items" keeps its title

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

### Requirement: Version reported by a plugin
For a plugin panel registered with a `version`, the Plugins tab detail header SHALL show "<version>, reported by the plugin", muted after the title.

#### Scenario: Reported version [unit]
- **WHEN** the Cart panel registered with `version: '1.2.0'` is selected
- **THEN** the detail header shows "1.2.0, reported by the plugin"

### Requirement: Dialog names are links
In Plugins > Dialogs the name of an open dialog's component SHALL be a link with the title "Select <name> in Components" that selects its tree row. While the tree does not hold the dialog the name SHALL be text. This is an exception to "Plain table cells".

#### Scenario: Open dialog [e2e]
- **WHEN** the fixture dialog is open and the user presses its name in Dialogs
- **THEN** Components is shown and `fixture-dialog` is selected
