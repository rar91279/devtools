# ui-theme Specification

## Purpose

Defines the shared design tokens, how the light or dark theme is chosen, and the contrast rules every DevTools surface must meet.

## Requirements

### Requirement: One shared token stylesheet
Both surfaces SHALL take all colours from one token stylesheet with light values on `:root` and a single dark block on `:root.dark`; there SHALL be no second copy of the dark values (for example inside a `prefers-color-scheme` media block).

#### Scenario: Font sizes match DevTools
- **WHEN** the token stylesheet is parsed in a unit test
- **THEN** `--size-ui` and `--size-code` are 12px (the size Chrome DevTools uses for its toolbars, Elements tree and Console messages), `--size-small` is 11px for badges and counts, and no other stylesheet of the extension UI sets a font size in px

#### Scenario: Dark block defined once
- **WHEN** the token stylesheet is parsed in a unit test
- **THEN** each dark token value is declared in exactly one rule, `:root.dark`, and no `@media (prefers-color-scheme: dark)` rule declares tokens

#### Scenario: Both pages use the tokens
- **WHEN** `sidebar.html` and `panel.html` load with `.dark` on `<html>`
- **THEN** the computed `--bg` and `--text` of both pages are equal

### Requirement: Theme resolution
The theme class on `<html>` SHALL follow DevTools, with no theme setting of its own: the DevTools theme name; otherwise the OS `prefers-color-scheme`, updated live when it changes. The DevTools theme SHALL be followed live: when `chrome.devtools.panels.setThemeChangeHandler` exists, both surfaces SHALL register a handler and reapply the theme with the reported name; they SHALL also reread the theme whenever the page or panel becomes visible.

#### Scenario: DevTools, then OS
- **WHEN** the DevTools theme is unavailable and `matchMedia('(prefers-color-scheme: dark)')` matches
- **THEN** `<html>` has class `dark`
- **AND** when the media query change event reports light, `<html>` switches to `light`

#### Scenario: Forced DevTools theme while open
- **WHEN** the panel shows `dark` and the user sets DevTools Settings > Appearance > Theme to Light
- **THEN** `<html>` switches to `light` without reopening DevTools

### Requirement: Text contrast meets WCAG AA
In both themes every text token (`--text`, `--text-muted`, `--text-faint`, `--accent-text`, `--danger`, `--ok`) SHALL have a contrast ratio of at least 4.5:1 against `--bg`, `--bg-toolbar` and `--bg-inset`; `--text` SHALL reach 4.5:1 on the selected-row background composited over `--bg`.

#### Scenario: Token contrast unit test
- **WHEN** the unit token test parses the stylesheet, resolves light and dark values and alpha-composites translucent backgrounds over `--bg`
- **THEN** every listed pair has a ratio >= 4.5 in both themes

#### Scenario: Faint text fixed
- **WHEN** the test reads `--text-faint`
- **THEN** it is `#6b7075` in light and `#8f949a` in dark, and both pass against `--bg-toolbar`

### Requirement: High-emphasis text on selected and pressed states
Secondary text inside selected rows and labels of pressed toolbar buttons SHALL use the primary text colour, because muted and faint tokens fall below 4.5:1 on those backgrounds.

#### Scenario: Selected row secondary text
- **WHEN** a tree row is selected in either theme
- **THEN** the computed colour of its secondary text equals the computed `--text`

#### Scenario: Pressed toolbar button
- **WHEN** a toolbar toggle has `aria-pressed="true"`
- **THEN** its computed text colour equals the computed `--text`

### Requirement: Syntax, pinned and muted text contrast
In both themes `--syntax-string` on `--bg-active`, `--syntax-name` and `--text-muted` on `--bg`, `--text-muted` on `--bg-selected` and `--bg-hover`, and the cached controller row's text as rendered SHALL each reach a contrast ratio of at least 4.5:1, with translucent backgrounds composited over `--bg`. A dark fix SHALL keep the token's hue and change only the dark value.

#### Scenario: Pinned pill, syntax names and muted rows [unit]
- **WHEN** the unit token test composites `--bg-active`, `--bg-selected` and `--bg-hover` over `--bg` and blends the cached controller row's text as rendered
- **THEN** each listed pair reaches 4.5:1 in both themes

#### Scenario: Dark look [manual]
- **WHEN** the docs screenshots are taken in dark DevTools of Components with cached rows on the v2 `?branches` page and of Store with a pinned path
- **THEN** the cached rows and the pinned pill read clearly in both images

### Requirement: One search row above every tree and list
Every tree and list that can be searched SHALL start with one shared `search-row`: full pane width, 26 px high, the pane's background, one hairline below, and a borderless field whose magnifier stands in line with the first thing below it (the arrows of a tree, the text of a column header or list). While the field has text its right end SHALL show the match count, previous and next where the search steps, and "Clear text". The regex toggle and the pane's view options SHALL follow.

#### Scenario: No pane left out [unit]
- **WHEN** the templates are read in a unit test
- **THEN** Components, Services, Resources, Messaging (Messages and Subscribers), Store (Filter actions, Filter state), Router, Timeline, Profiler, i18n keys and Filter properties each have a `search-row` with a count, and no other template holds an `input type="search"`

#### Scenario: Elements pane and pop-ups [unit]
- **WHEN** the Elements pane's toolbar and the command palette are read
- **THEN** Find component renders the shared `search-row` inside the toolbar with a drop-down for its results, because the pane has no tree, and the palette has the same magnifier and focus line

#### Scenario: Empty and with text [unit]
- **WHEN** a row with stepping is empty and then gets text
- **THEN** it shows only the field, then the field, the count, "Previous match", "Next match" and "Clear text"

#### Scenario: Clear text [unit]
- **WHEN** the user presses "Clear text"
- **THEN** the field is empty and has the focus, and the list is shown as after deleting the text by hand

#### Scenario: Narrow row [e2e]
- **WHEN** the Components pane is 280 px wide and its search has text
- **THEN** the field is at least 80 px wide, the count as a number, the steps, "Clear text" and "Components only" as an icon are inside the row, and "Still activating" shows as its number "(<n>)"

### Requirement: Filter field colours
A focused search field SHALL turn the hairline of its row into a 2 px line in `--filter-focus` (light `#0b57d0`, dark `#a8c7fa`), and in forced colors the row SHALL get an outline in the system highlight colour. An invalid pattern SHALL draw that line in `--danger`.

#### Scenario: Dark theme
- **WHEN** DevTools uses the dark theme and the Timeline filter has focus
- **THEN** the line under the field is `#a8c7fa` and the field has no box

### Requirement: Filter field text
A search row's "Clear text" (×) button SHALL show only while the field has text. Placeholders SHALL name what they filter ("Filter events", "Filter services", "Filter messages", "Filter channels and signals", "Filter properties", "Filter actions"), except "Find route" in the Router, "Find in graph" in the reactivity graph and "Find component" in the Components tab and the sidebar, where Enter steps through matches. Accessible names SHALL stay specific (for example "Filter events").

#### Scenario: Clear control
- **WHEN** the Timeline filter is empty and the user types `click`
- **THEN** "Clear text" appears, and the field's placeholder is "Filter events"

### Requirement: Filter regular expression toggle
The Filter fields of the Timeline, Messaging (Messages and Subscribers) and Services SHALL have a `.*` button inside the search row with `aria-label` and title "Use regular expression" and `aria-pressed`. When pressed, the text SHALL be read as a case-insensitive regular expression (each line of a multi-line text is anchored on its own); otherwise it SHALL match as a case-insensitive substring. All filters SHALL use one shared matcher (`src/sidebar/text-match.ts`).

#### Scenario: Pattern keeps both channels
- **GIVEN** channels `refresh`, `user:saved` and others in Messaging › Subscribers
- **WHEN** the toggle is pressed and `refresh|user:saved` is entered
- **THEN** both rows stay visible and `au-devtools.filter-regex.messaging` is `true`

### Requirement: Regular expression errors and memory
An invalid filter pattern SHALL set `aria-invalid="true"` on the input, show the `--danger` line with the title "Invalid regular expression" and hide no rows. The toggle state SHALL be remembered per tab in `localStorage` under `au-devtools.filter-regex.<tab>` (`timeline`, `messaging`, `services`); both Messaging fields share it. Find component and Find route SHALL NOT have the toggle, because Enter steps through their matches.

#### Scenario: Invalid pattern hides nothing
- **WHEN** the toggle is on and `click(` is entered in the Timeline filter
- **THEN** the input has `aria-invalid="true"` and the title "Invalid regular expression", and every recorded row stays visible

### Requirement: Waterfall colours
`tokens.css` SHALL define `--wf-navigation`, `--wf-component`, `--wf-hook`, `--wf-router`, `--wf-request`, `--wf-template` and `--wf-update` on `:root` and `:root.dark`. Components and Hooks SHALL use the Aurelia magenta family; the others SHALL follow DevTools' Performance colours. Each bar colour SHALL reach 3:1 contrast against the panel background in both themes.

#### Scenario: Dark theme [unit]
- **WHEN** the panel runs with `:root.dark`
- **THEN** every `--wf-*` token resolves to its dark value

### Requirement: Spacing scale
`tokens.css` SHALL define `--space-1` 2px, `--space-2` 4px, `--space-3` 8px, `--space-4` 12px and `--space-5` 16px, and every margin, padding, gap and inset in the extension's other CSS files SHALL use one of them (alone or summed in `calc()`), `0`, `1px`, a percentage, or one of the field tokens `--filter-icon-room` (24px), `--filter-tools-room` (56px) and `--clear-room` (18px) that reserve room for icons and buttons drawn inside a text field.

#### Scenario: No raw spacing [unit]
- **WHEN** the spacing check reads every CSS file under `src/` except `tokens.css`
- **THEN** it finds no spacing declaration with another px value

### Requirement: Offsets use the spacing scale
Every `top`, `right`, `bottom` and `left` in the extension's CSS outside `tokens.css` SHALL use a `--space-*` token, `0`, `1px` or a percentage. The disclosure triangle (`.disclosure::before`) is drawn geometry and SHALL be the only exception.

#### Scenario: Offsets are checked [unit]
- **WHEN** the spacing check reads `a { right: 12px; top: 1px; }`
- **THEN** it flags `right: 12px` only

#### Scenario: Whole tree [unit]
- **WHEN** the spacing check reads every CSS file under `src/` except `tokens.css`
- **THEN** it finds no offset with another px value outside `.disclosure::before`

### Requirement: Spacing reflects hierarchy
Section bodies SHALL have `--space-2` above and `--space-4` below their content, so sections sit `--space-4` apart; rows inside a section SHALL carry the `--space-3` horizontal padding; groups inside a section SHALL be `--space-3` apart; controls in a bar `--space-2` apart; nested content indented `--space-4` per level; notices and empty states padded `--space-5`.

#### Scenario: Inspector groups [e2e]
- **WHEN** the Reactivity row `value` of `counter` is expanded in the panel
- **THEN** the gap between its "Comes from" and "Reacts here" groups is 8px and its groups are indented 12px from the row name

### Requirement: Shared component styles load with each surface's entry stylesheet
The styles of components used by both surfaces SHALL live in `src/sidebar/styles/*.css`, each imported exactly once, in cascade order, by `src/sidebar/sidebar-app.css`, which holds no rule of its own. No stylesheet SHALL sit next to the `.html` of a component registered on both surfaces, because it would be emitted with the shared script chunk, which neither page links. Panel-only components MAY pair their own `foo.css`.

#### Scenario: Every shared stylesheet is imported once [unit]
- **WHEN** `src/sidebar/sidebar-app.css` and the files in `src/sidebar/styles/` are read
- **THEN** each file in `src/sidebar/styles/` appears in exactly one `@import` of `sidebar-app.css`, and `sidebar-app.css` contains no rule outside its `@import`s

#### Scenario: No paired stylesheet for a shared component [unit]
- **WHEN** the components registered in both `src/sidebar/main.ts` and `src/panel/main.ts` are listed
- **THEN** none of them has a `.css` file next to its `.html`

### Requirement: One navigation action button
Every Reveal in Elements, Open in Sources and Open in editor button outside menus SHALL be the shared `nav-action` element in the Components inspector header style: borderless, the `<>`, `{}` or pencil icon, the label "Elements", "Sources" or "Editor" (icon only on dense inspector member rows and in narrow containers), a tooltip and an aria-label naming the action. An unavailable action SHALL stay focusable with `aria-disabled="true"`.

#### Scenario: Same look in Messaging and Components [unit]
- **WHEN** Messaging shows a message's detail and the Components inspector shows `user-card`
- **THEN** both Open in Sources buttons have the class `nav-action`, no class `text-btn`, the same icon path and the visible label "Sources"

#### Scenario: Every place [unit]
- **WHEN** every `src/**/*.html` template is read
- **THEN** no `<button>` other than the one in `nav-action.html` and menu items offers Reveal in Elements, Open in Sources or Open in editor

#### Scenario: Names for assistive technology [unit]
- **WHEN** `nav-action` renders with kind `editor` and subject `AuthService`
- **THEN** its aria-label is "Open AuthService in editor", its visible label "Editor" is hidden from assistive technology, and with `disabled` it has `aria-disabled="true"` and no `disabled` attribute

#### Scenario: Panel tabs in real DevTools [e2e]
- **WHEN** Messaging, Timeline, Router, Services and Profiler show a detail with these actions
- **THEN** each action is a `.nav-action` button with its short label and opens what it opened before

### Requirement: One action button look
Every action button on the panel, the Elements pane and the Sources pane that is not a `nav-action` SHALL have the `nav-action` look: borderless, transparent background, muted text that brightens with the hover background on hover, the selected background while pressed, and a 12px icon from one shared icon set (`data-icon`) before its short label. Labels SHALL NOT start with a text glyph ("⊘", "↻", "⌖").

#### Scenario: Same look as the nav actions [unit]
- **WHEN** Messaging shows a selected message's detail
- **THEN** "Clear" and "Sources" both have no border and a transparent background, "Clear" has `data-icon="clear"`, its text is "Clear" without "⊘", and both use the same font size and height

#### Scenario: Toggle icons follow the state [unit]
- **WHEN** the Timeline starts recording
- **THEN** its record button shows "Stop" with `data-icon="stop"`, and after stopping "Record" with `data-icon="record"`

#### Scenario: Contrast in both themes [unit]
- **WHEN** the action button colours are read in the light and the dark theme
- **THEN** the muted label on the panel background meets WCAG AA

#### Scenario: Toolbars in real DevTools [e2e]
- **WHEN** the panel shows the Messaging, Timeline, Profiler and Store toolbars and the Components tree header on the v1 and the v2 fixture
- **THEN** every toolbar button except the listed exceptions has a computed `border-top-width` of 0px, a `::before` icon 12px wide, and does what it did before (Clear empties the list, Record starts recording)

### Requirement: Action button exceptions and one stylesheet
Only these buttons SHALL keep another look: section and row disclosure headers, items of an open menu, the tab strip, filter chips, inline controls of a text input or chip, inline links and list entries inside text, and buttons that already have the borderless icon-only look (toolbar icons, row actions, Star, More actions). The action button style SHALL be defined once in the shared base styles; no other stylesheet SHALL give `.text-btn` a border or a background.

#### Scenario: Every template [unit]
- **WHEN** every `src/**/*.html` template is read
- **THEN** every `<button>` outside `nav-action.html` is a `text-btn` with a known `data-icon` or carries one of the listed exception classes, and no stylesheet other than the shared base styles sets a border or a background on `.text-btn`

### Requirement: Text links use the accent text colour
Plain text links in the extension UI ("Why?" in an inspector error notice, "Troubleshooting" in the not-found notice, the Settings footer links) SHALL use `--accent-text` in both themes, from one shared rule. No new colour token SHALL be added for them.

#### Scenario: Notice links [unit]
- **WHEN** the shared stylesheet is read
- **THEN** one rule sets `color: var(--accent-text)` for links in notices and in the Settings footer

#### Scenario: Troubleshooting link in dark mode [e2e]
- **WHEN** the not-found notice shows with the DevTools dark theme
- **THEN** the "Troubleshooting" link's computed colour is `rgb(240, 154, 201)`

### Requirement: One keyboard for every search row
In every search row Escape SHALL clear the text and, in an empty field, move the focus to the list below; DevTools SHALL never see it. ArrowDown SHALL move the focus to the first match or the list's tab stop. Enter and Shift+Enter SHALL step where the search steps, else Enter SHALL move to the first row. A key pressed before the list follows the text SHALL act on the list of that text, unless the user types on or moves the focus.

#### Scenario: Every pane [unit]
- **WHEN** each pane with a search row gets Escape with text, Escape without text and ArrowDown
- **THEN** the text goes, then the list has the focus, then again the list has the focus, and every key event was default-prevented

#### Scenario: Enter straight after typing [unit]
- **WHEN** the user types "wizard" in Filter messages and presses Enter within 150 ms
- **THEN** the first message that matches "wizard" is selected and has the focus

#### Scenario: Elements pane [unit]
- **WHEN** the drop-down of Find component is open and the user presses Escape
- **THEN** the text is empty and the drop-down is closed

### Requirement: Search row at narrow width
Below 320 px a search row with text SHALL shorten the count to its number, with the full text in the title, and SHALL leave out Expand all and Clear counts. A switch with an icon SHALL show its words as long as the field keeps 80 px beside them. A button that changes which rows are shown SHALL NOT be hidden at any width. No invisible control SHALL keep space between two visible ones.

#### Scenario: Framework at 280 px [e2e]
- **WHEN** Resources is 280 px wide and the filter has text
- **THEN** "Framework" is visible and the field is at least 80 px wide

#### Scenario: Track updates on [e2e]
- **WHEN** Track updates is on in Components with and without text
- **THEN** every button in the row is visible and the space between two buttons is the same

#### Scenario: Not in use with room [e2e]
- **WHEN** Resources is 420 px wide and the filter has no text
- **THEN** "Not in use" shows its words

### Requirement: Search words and marks
A search that steps through matches SHALL be called "Find …" (Components, Router); a search that hides the other rows SHALL be called "Filter …". The match SHALL be marked in the row names with one shared colour. Regular expressions SHALL be offered in every list filter; not in Components, which has search words, nor in Router, Filter properties and Filter state, which search small sets.

#### Scenario: Same mark [unit]
- **WHEN** the styles are read
- **THEN** one rule sets the colours of `mark`, one more its system colours in forced colours, and no pane overrides them

### Requirement: Graph look
Graphs SHALL use the DevTools neutrals and `--graph-surface`, 1 px borders with a radius of 6 px, at most four role colours, and the Aurelia magenta only for selection, focus and the lit chain, without gradients, glow or shadows. Text SHALL reach 4.5:1 and dots and arrows 3:1 in both themes; the thin border of a box may be weaker, because the dot and the word say the kind.

#### Scenario: Contrast [unit]
- **WHEN** the graph colours of both themes are read from the tokens
- **THEN** every text pair is at least 4.5:1 and every dot and arrow at least 3:1

### Requirement: Freer look on the Overview only
The Overview MAY use larger type, rounded tiles, the logo and a quiet gradient of the accent. Every such rule SHALL be in `overview-tab.css` under classes that start with `overview-`. Text SHALL reach 4.5:1 in both themes, and forced colours SHALL show no gradient. All other tabs SHALL keep the DevTools look.

#### Scenario: No leak [unit]
- **WHEN** the panel styles are read
- **THEN** no rule outside `overview-tab.css` uses a gradient background for decoration or an `overview-` class

### Requirement: Forced colours
With forced colours every icon, the active tab, and every pressed switch or button SHALL differ from their ground by a system colour. No state SHALL be told by a background or border colour that forced colours remove. Selected rows and pressed buttons SHALL have an outline in the system highlight colour, drawn double while they have the focus. The triangle of an expandable row SHALL keep its shape, so open and closed differ.

#### Scenario: Icons [e2e]
- **WHEN** the panel renders with `forcedColors: 'active'`
- **THEN** the icon of "Clear" has another colour than its button

#### Scenario: Active tab and pressed chip [e2e]
- **WHEN** the Timeline is active with its Errors chip off
- **THEN** the Timeline tab and the pressed chips have an outline in the system highlight colour, and the other tabs and the Errors chip have none

#### Scenario: Open and closed rows [e2e]
- **WHEN** the component tree renders with forced colours
- **THEN** the triangle of a row is in the system button text colour and its other edges stay transparent

### Requirement: Marks and lines in forced colours
With forced colours disabled buttons SHALL use the system's grey; dots, dividers and progress lines SHALL take a system colour; bars that show waiting SHALL keep their hatching; marked letters of a search SHALL stay readable; and an invalid pattern SHALL draw the outline of its search row dashed and any other invalid field its own.

#### Scenario: Backgrounds that carry a meaning [unit]
- **WHEN** the stylesheets are read
- **THEN** every token used alone as the background of a dot, a line or a bar has a system colour in forced colours, or its stylesheet has a forced-colours rule

### Requirement: Values in forced colours
In forced colours a value that is only shown SHALL have no visible border; an editable value under the mouse and an open editor field SHALL have one.

#### Scenario: High contrast [e2e]
- **WHEN** forced colours are on and `counter` is selected
- **THEN** its values have no visible border, and the field being edited has

#### Scenario: Border of a value [unit]
- **WHEN** a value is drawn with the forced-colours rules
- **THEN** its border has the colour of the ground

### Requirement: Rules of a tab take effect
A tab's own styles SHALL NOT hold a declaration for a toolbar, a sub-tab bar or a text button that a shared rule of the same weight always beats.

#### Scenario: Jump to state [unit]
- **WHEN** the styles of the Store tab are read
- **THEN** they set no background for "Jump to state"

#### Scenario: Bars and buttons of the tabs [unit]
- **WHEN** the unit test reads the tabs' stylesheets and templates
- **THEN** no class that always stands beside `pane-toolbar` or `text-btn` sets a property which that shared class sets too

### Requirement: Scrollbar beside the rows only
In Components, Router and Store the search row and the head SHALL stand outside the scrolling area, so its scrollbar stands beside the rows only, also in the History of the Router. A column header SHALL stay in line with its rows.

#### Scenario: Long list [e2e]
- **WHEN** the list is longer than the pane
- **THEN** the scroller starts below the search row, and header and cells start at the same place

### Requirement: Same height and air for menus and bars
Rows of the Columns menu SHALL be as high as rows of the other menus. The address bar of the Router SHALL have the side space of the other bars, `--space-2`.

#### Scenario: Measured [e2e]
- **WHEN** the Columns menu and a "More actions" menu are open one after the other
- **THEN** their rows have the same height
