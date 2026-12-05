# plugin-ui Specification

## Purpose

How plugin content is shown: plugin sections in the inspector of both surfaces, the shared plugin-content element, and the conditional Plugins tab of the Aurelia panel.

## Requirements

### Requirement: Plugin inspector sections
For a selected component, the inspector in both surfaces SHALL show one section per plugin that `getPlugins()` lists with an `inspector` provider, after the built-in sections, titled with the plugin label and a muted `plugin` badge, collapsed by default and remembered like other sections. The provider SHALL be called only while its section is expanded.

#### Scenario: Collapsed section costs nothing [unit]
- **WHEN** a component is selected and the "Validation" section is collapsed
- **THEN** `getPluginSections` is not requested for it

#### Scenario: Expanded sections are pulled on selection [unit]
- **WHEN** "Validation" was left expanded and another component is selected
- **THEN** `getPluginSections` is requested for that component with only `au:validation`

#### Scenario: Expand shows content
- **WHEN** the user expands "Validation" on the fixture form component
- **THEN** the section shows the rows "Errors" and "Objects" and a "Validate now" button

### Requirement: Plugin content rendering
`<plugin-content>` SHALL render rows as a read-only property list, tables as a `<table>` with column headers, actions as buttons (with a labelled select before the button when the action has choices) and the summary as muted text, all as text only. A plugin error SHALL show "<label> failed: <message>" with Retry; a slow call "Took <n> ms"; cut content "Some content was left out (limit reached)."; a result without content "Nothing to show."

#### Scenario: Error and retry [unit]
- **WHEN** a plugin result has `error: 'boom'`
- **THEN** "Cart failed: boom" is shown with a Retry button that re-pulls

#### Scenario: Markup stays text [unit]
- **WHEN** a row value is the string `<b>x</b>`
- **THEN** the literal text `<b>x</b>` is shown

### Requirement: Plugins tab
The panel SHALL always show a "Plugins" tab after Messaging. It SHALL list the panels in a listbox named "Plugin panels" sorted by `order`, then label, and show the selected panel's content with the shared Refresh button ("Refresh plugin data") as the last control of its toolbar.

#### Scenario: Tab copy [unit]
- **WHEN** the Plugins tab is shown
- **THEN** its title is "Plugins: panels added by Aurelia plugins and by this app (Alt+[ / Alt+] to switch tabs)" and the Refresh button's title is "Reload plugin data from the page"

#### Scenario: Tab appears with i18n
- **WHEN** the panel opens on the v2 fixture with `?plugins`, which registers `@aurelia/i18n`
- **THEN** the tab list ends with "Plugins" and the listbox contains "Cart", "i18n" and "Dialogs"

### Requirement: Plugins tab without plugin panels
When the page has no plugin panel, the Plugins tab SHALL show, instead of the list, "No plugin panels on this page", a sentence on what plugin panels are, a short `aurelia-devtools-plugin-register` code example and a "Plugin API documentation" link to the user guide's Plugin API section, opened in a new tab. Before the first answer from the page it SHALL show neither.

#### Scenario: Empty page [unit]
- **WHEN** the Plugins tab is shown on a page whose `getPluginPanels()` returns no panels
- **THEN** it shows "No plugin panels on this page", the register example and the "Plugin API documentation" link, and no "Plugin panels" listbox

#### Scenario: Last panel goes away
- **WHEN** the Plugins tab is active and the last plugin unregisters
- **THEN** the tab stays selected and shows "No plugin panels on this page"

### Requirement: Plugins tab updates
The Plugins tab SHALL pull panels only while it is shown: when it becomes active, after detection, on `plugins-changed` and `app-started` events and after the page navigates.

#### Scenario: Hidden tab pulls nothing [unit]
- **WHEN** a `plugins-changed` event arrives while another tab is shown
- **THEN** `getPluginPanels` is not requested until the Plugins tab is shown

### Requirement: Actions run in the page
Activating a plugin action SHALL call `runPluginAction` with the plugin id, action id, the selected choice and, for inspector sections, the component id, then re-pull the content. A failed action SHALL show "Action failed: <message>" under the actions.

#### Scenario: Action error [unit]
- **WHEN** `runPluginAction` returns `{ error: 'nope' }`
- **THEN** "Action failed: nope" is shown and the content is still re-pulled
