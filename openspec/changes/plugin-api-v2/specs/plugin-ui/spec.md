## ADDED Requirements

### Requirement: Plugin inspector sections
For a selected component, the inspector in both surfaces SHALL show one section per plugin with an `inspector` provider, after the built-in sections, titled with the plugin label and a muted `plugin` badge, collapsed by default and remembered like other sections. The provider SHALL be called only while its section is expanded.

#### Scenario: Collapsed section costs nothing [unit]
- **WHEN** a component is selected and the "Validation" section is collapsed
- **THEN** `getPluginSections` is not requested for it

#### Scenario: Expand shows content
- **WHEN** the user expands "Validation" on the fixture form component
- **THEN** the section shows the rows "Errors" and "Objects" and a "Validate now" button

### Requirement: Plugin content rendering
`<plugin-content>` SHALL render rows as a read-only property list, tables as a `<table>` with column headers, actions as buttons (with a labelled select before the button when the action has choices) and the summary as muted text. Plugin text SHALL be rendered as text only. A plugin error SHALL show the state notice "<label> failed: <message>" with Retry; a slow call SHALL show "Took <n> ms"; cut content SHALL end with "Some content was left out (limit reached)."

#### Scenario: Error and retry [unit]
- **WHEN** a plugin result has `error: 'boom'`
- **THEN** "Cart failed: boom" is shown with a Retry button that re-pulls

#### Scenario: Markup stays text [unit]
- **WHEN** a row value is the string `<b>x</b>`
- **THEN** the literal text `<b>x</b>` is shown

### Requirement: Plugins tab
The panel SHALL show a "Plugins" tab after Messaging only while at least one plugin panel exists. It SHALL list the panels in a listbox named "Plugin panels" sorted by `order`, then label, and show the selected panel's content with a "Refresh" button. When the last panel goes away while the tab is active, the panel SHALL switch to Components and announce it.

#### Scenario: Tab copy [unit]
- **WHEN** the Plugins tab is shown
- **THEN** its title is "Plugins: panels added by Aurelia plugins and by this app (Alt+[ / Alt+] to switch tabs)" and the Refresh button's title is "Ask the plugin for fresh data"

#### Scenario: Tab appears with i18n
- **WHEN** the panel opens on the v2 fixture, which registers `@aurelia/i18n`
- **THEN** the tab list ends with "Plugins" and the listbox contains "i18n" and "Dialogs"

#### Scenario: Tab disappears [unit]
- **WHEN** the Plugins tab is active and a `plugins-changed` event leaves no panels
- **THEN** Components is selected and "Plugins tab closed: no plugin panels on this page." is announced

### Requirement: Actions run in the page
Activating a plugin action SHALL call `runPluginAction` with the plugin id, action id, the selected choice and, for inspector sections, the component id, then re-pull the content. A failed action SHALL show "Action failed: <message>" under the actions.

#### Scenario: Action error [unit]
- **WHEN** `runPluginAction` returns `{ error: 'nope' }`
- **THEN** "Action failed: nope" is shown and the content is still re-pulled
