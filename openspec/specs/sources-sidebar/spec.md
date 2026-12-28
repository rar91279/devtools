# sources-sidebar Specification

## Purpose

Provides the Aurelia pane in the Sources panel sidebar, which shows the component last selected in the Aurelia panel or the Elements pane and, while the page is paused, its values at the pause.

## Requirements

### Requirement: Aurelia pane in Sources
The extension SHALL add an "Aurelia" pane to the Sources panel's sidebar, next to Scope and Watch, created from the devtools page without a manifest change or new permission.

#### Scenario: Pane listed [e2e]
- **WHEN** DevTools opens on the v2 or v1 fixture and the user shows Sources
- **THEN** the sidebar offers an "Aurelia" tab

### Requirement: Last selected component
The Sources pane SHALL show the component last selected in the Aurelia panel or the Elements pane, in the compact inspector layout the Elements pane uses, except while the page is paused in code whose `this` is a component's view-model or controller: then it SHALL show that component. Following `this` SHALL NOT change the last selection. With no selection and no such pause it SHALL show "Shows the component last selected in the Aurelia panel or the Elements pane."

#### Scenario: Empty [unit]
- **WHEN** no component was selected in either surface
- **THEN** the pane shows the empty-state sentence

#### Scenario: Selected in the panel [e2e]
- **WHEN** the user selects `user-card` in the Aurelia panel and then opens the Sources pane, on both fixtures
- **THEN** the pane shows `user-card`

#### Scenario: Paused in another component [e2e]
- **WHEN** `user-card` is selected in the panel and the page pauses in the root component's `increment`, on both fixtures
- **THEN** the pane shows the root component with the count from before the click, and after resume the panel still shows `user-card`

#### Scenario: Paused outside a component [unit]
- **WHEN** the pane reads at a pause whose `this` is not a component
- **THEN** the pane shows the last selected component

### Requirement: Values at the pause
The Sources pane SHALL read the component when it is shown, when the user presses Refresh, and each time Sources reports a new selection (each pause), so that while paused it shows the values at the pause.

#### Scenario: Paused in a method [e2e]
- **WHEN** the page pauses in the counter's `increment` before the count changes, on both fixtures
- **THEN** the pane shows the count from before the click

#### Scenario: Shadowing locals [e2e]
- **WHEN** the page pauses in a function with locals named `window`, `document` and `hook`
- **THEN** the pane still shows the component

### Requirement: Read-only Sources pane
The Sources pane SHALL NOT offer editing or forcing. Its toolbar SHALL hold only Refresh and the "Paused in" or "Last selected" note, without a "Read only" word or the Aurelia version; the note's title SHALL end with a read-only sentence that says where to edit values (the Aurelia panel or the Elements pane, named in the title), so no note line takes height from the sections.

#### Scenario: No edit [unit]
- **WHEN** a component is shown in the Sources pane
- **THEN** its values have no edit control, the toolbar shows the note and no "Read only" text or version label

### Requirement: No component kept across navigation
The Sources pane SHALL forget its component when the inspected page navigates or reloads, and show its empty state until the next selection.

#### Scenario: Reload [unit]
- **WHEN** the pane shows `aui-3` and the page reloads
- **THEN** the pane shows its empty state and does not read `aui-3` from the new page

### Requirement: No Open in Sources in the Sources pane header
The Sources pane's inspector SHALL NOT offer Open in Sources for the selected component's class: no header button, no More menu entry, and Alt+O does nothing there. Reveal in Elements and Open in editor SHALL stay, and actions that open another file (template, hooks, members) SHALL stay.

#### Scenario: Pane header [unit]
- **WHEN** a component is shown in the Sources pane, wide and narrow
- **THEN** no element with aria-label "Open in Sources" and no More menu entry "Open in Sources" is rendered, and the Elements and Editor actions are

### Requirement: Bindables readable at a pause
In the Sources pane, an expanded Bindables section SHALL show one row per bindable with its name and value; at the pane's default height (about 200 px) the first row SHALL be visible without scrolling, after the pane is shown and after each pause.

#### Scenario: Bindables at a pause [e2e]
- **WHEN** the page pauses in a plain function (its `this` is no component) and the Sources pane shows `user-card`, on both fixtures
- **THEN** the Bindables count equals the number of rows, each row has a non-zero height and shows its name and value, the first row is inside the pane without scrolling, and scrolling the pane brings the last row into view

#### Scenario: Next pause [e2e]
- **WHEN** the page resumes and pauses again
- **THEN** the same rows are shown with the values at the new pause and the section stays expanded

### Requirement: Pane height follows its content
In the stacked Sources sidebar (a wide DevTools window, or Panel layout set to horizontal) the Aurelia pane SHALL set its section height to its content height through `pane.setHeight`, at least 200 px and at most the DevTools window height (`min(<n>px, 100vh)`), updated when the content height changes by 4 px or more. In the tabbed Sources sidebar the pane keeps filling its tab. "Shows the Bindables rows at a pause without scrolling the pane" SHALL keep passing.

#### Scenario: Pause with user-card in the stacked sidebar [e2e]
- **GIVEN** DevTools with `sidebar-position` set to `right`, `user-card` selected in the panel and the page paused in a plain function
- **WHEN** the Aurelia section in the Sources sidebar is expanded, on the v1 and the v2 fixture
- **THEN** the pane iframe is taller than 200 px and as tall as its content (within 2 px), capped at the DevTools window height

#### Scenario: Little content [unit]
- **WHEN** the pane content is 80 px tall
- **THEN** the devtools page calls `setHeight('min(200px, 100vh)')`

#### Scenario: No loop [unit]
- **WHEN** the content height repeats, or changes by less than 4 px
- **THEN** `setHeight` is not called again

### Requirement: Updates section in the Sources pane
The Sources pane's inspector SHALL show the Updates section with the shared Track updates state and a working "Turn on", like the Elements pane.

#### Scenario: Bound [unit]
- **WHEN** the Sources pane renders a component with Track updates on
- **THEN** the Updates section does not say "Track updates is off."; with it off, "Turn on" sets the setting on

### Requirement: Paused in or last selected
The Sources pane toolbar SHALL show a muted note after Refresh: "Paused in <name>" when the shown component is the paused frame's `this`, else "Last selected"; no note while the pane is empty. A change of the note SHALL be announced. A name too long for the pane SHALL be cut at its end, so "Paused in" stays readable.

#### Scenario: Paused in [unit]
- **WHEN** a read answers with the paused frame's component `app`
- **THEN** the toolbar note reads "Paused in app" and "Paused in app" is announced

#### Scenario: Last selected [unit]
- **WHEN** a read answers with the last selection
- **THEN** the toolbar note reads "Last selected"

#### Scenario: Titles [unit]
- **WHEN** the note shows "Paused in app", then "Last selected"
- **THEN** its title is "The page is paused in a method of app. Read only: edit values in the Aurelia panel or the Elements pane.", then "The component last selected in the Aurelia panel or the Elements pane. Read only: edit values there."

#### Scenario: Note not cut [e2e]
- **WHEN** the page pauses in the root component's `increment` with the Sources sidebar 200 px and 280 px wide, on both fixtures
- **THEN** the note "Paused in <root>" is shown whole (its `scrollWidth` is not larger than its `clientWidth`)

### Requirement: Sources pane Refresh with its word
The Sources pane toolbar SHALL use the shared Refresh button: the refresh icon with the word "Refresh", the accessible name "Refresh values", the title "Read values again from the page", disabled while no element is selected, followed by the "Paused in" or "Last selected" note.

#### Scenario: Refresh button [unit]
- **WHEN** the Sources pane shows a component
- **THEN** the toolbar's first button is named "Refresh values", reads "Refresh", and the "Last selected" note follows it as the only note

#### Scenario: No selection [unit]
- **WHEN** no element is selected
- **THEN** the "Refresh values" button is disabled

### Requirement: Called by while paused in a converter
When the page is paused inside a value converter call made while the Timeline records, the Sources pane SHALL show the calling component and its toolbar note SHALL read "Called by <component>". Outside such a call the note SHALL follow "Paused in or last selected". Aurelia 1 and Aurelia 2.

#### Scenario: Called by [unit]
- **WHEN** a paused read answers with a converter call of `dateFormat` from `user-card`
- **THEN** the pane shows `user-card` and the note reads "Called by user-card"

#### Scenario: Paused in a converter in Chrome [e2e]
- **WHEN** the Timeline records and the page pauses in the fixture converter's `toView`, on each fixture
- **THEN** the Sources pane note reads "Called by <component>" with the caller's name

### Requirement: Called by title
The "Called by" note's title SHALL read "The page is paused in the value converter <name>, called by <expression> on <target> of <component>. Read only: edit values in the Aurelia panel or the Elements pane."; on Aurelia 1 it SHALL leave out "on <target>".

#### Scenario: Title [unit]
- **WHEN** the note reads "Called by user-card" for `born|dateFormat` on `text`
- **THEN** its title is "The page is paused in the value converter dateFormat, called by born|dateFormat on text of user-card. Read only: edit values in the Aurelia panel or the Elements pane."

### Requirement: Paused component read when shown
When the Sources pane becomes visible while the page is paused, it SHALL read the paused component once, even if the pause came before the pane existed.

#### Scenario: Pane shown after the pause [unit]
- **GIVEN** the page paused in `home-page` before the pane was first shown
- **WHEN** the pane becomes visible
- **THEN** it shows `home-page` with the "Paused in" note, not the last selection

### Requirement: No keys for what the pane lacks
The Sources pane SHALL ignore the keys of the keyboard help (?) and of the picker (Alt+P), because it has neither.

#### Scenario: Both keys [unit]
- **WHEN** the Sources pane has the focus and the user presses ? and then Alt+P
- **THEN** no settings open, no picker starts and neither key is prevented

### Requirement: Narrow Sources pane keeps the value
Below 260 px of pane width the Sources pane SHALL hide the binding mode, "not bound" and the kind of a Computed row ("get") in property rows, and give their room to the value; screen readers SHALL still get them. At every width and on every surface the title of the property's name SHALL hold the mode with its direction, "not bound (default value or a plain attribute)" or "Getter", unless its sentence already names the mode. The Elements pane and the panel SHALL keep the words.

#### Scenario: Title [unit]
- **WHEN** a bindable row with the mode `twoWay` is rendered
- **THEN** the title of its name reads "value", then "twoWay: parent ⇄ component" on the next line

#### Scenario: Not said twice [unit]
- **WHEN** a field that only the view writes has the mode `fromView`
- **THEN** the title is only "Written by the view (fromView); changing it in code updates nothing."

#### Scenario: Narrow pane [e2e]
- **WHEN** the Sources pane is 240 px wide and shows a component with a string bindable
- **THEN** the word of the mode is not visible and at least 6 characters of the value are
