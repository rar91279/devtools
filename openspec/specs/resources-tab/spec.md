# resources-tab Specification

## Purpose

Provides the Resources tab in the Aurelia panel, where users see the custom elements, custom attributes, value converters and binding behaviors an app registered, how many are rendered, where each is registered, and open their class.

## Requirements

### Requirement: Resources tab content
The panel SHALL offer a Resources tab listing the registered resources in four groups, "Custom elements (n)", "Custom attributes (n)", "Value converters (n)" and "Binding behaviors (n)". Each row SHALL show the resource name; a template controller SHALL be marked `tc`; a resource local to one component SHALL show "local", titled "local to <component>"; the In use column SHALL show the count as a number, nothing for 0, the words staying in the row's accessible text.

#### Scenario: v2 fixture [e2e]
- **WHEN** the Resources tab opens on the v2 fixture
- **THEN** Custom elements lists `user-card` with its rendered count and Value converters is a group

#### Scenario: v1 fixture [e2e]
- **WHEN** the Resources tab opens on the v1 fixture
- **THEN** Custom elements lists the fixture's elements

#### Scenario: Number only [unit]
- **WHEN** `user-card` has 2 rendered and `role-chip` none
- **THEN** the In use cells read "2" and nothing, and the rows' accessible text contains "2 rendered" and "not rendered"

### Requirement: In use column title and filter target
The In use column header SHALL have the title "How often each one is used right now: rendered instances of elements and attributes, bindings for converters and behaviors.", and the filter field SHALL name the resource tree in `aria-controls`.

#### Scenario: Header and filter [unit]
- **WHEN** the Resources tab shows its list
- **THEN** the In use header has that title and the filter's `aria-controls` is the tree's id

### Requirement: Framework resources toggle
The tab SHALL offer a Framework toggle, off by default, that shows Aurelia's own resources when pressed. Its state SHALL persist.

#### Scenario: Framework off [unit]
- **WHEN** the tab opens with the default toggle
- **THEN** `if` and `repeat` are not listed, and pressing Framework lists them

### Requirement: Framework resources by registered name
On Aurelia 2 a resource SHALL count as framework when its class name is a known Aurelia class or interface name, or when its kind and registered name are one Aurelia 2 itself registers. The length of a class name SHALL NOT decide it. An app resource registered with a framework kind and name SHALL count as framework.

#### Scenario: Short app class [unit]
- **WHEN** a custom element class named `e` is registered as `my-card`
- **THEN** its row is not framework

#### Scenario: Short framework class [unit]
- **WHEN** a custom attribute class named `t` is registered as `if`
- **THEN** its row is framework

#### Scenario: Minified production build [e2e]
- **WHEN** the Resources tab reads the v2 production build
- **THEN** `user-card` is listed with Framework off and `if` only with Framework on

### Requirement: Resource detail
Selecting a row SHALL show a facts list (see `devtools-panel` "Detail facts") with Class (only when known), Registered in (on Aurelia 2 the container name is the link to Services, with no separate Show in Services button) and Aliases only when the resource has aliases, and Sources and Editor for its class; without a class both SHALL be disabled, the reason in their title.

#### Scenario: Open the class [e2e]
- **WHEN** the user selects `user-card` and presses Open in Sources
- **THEN** Sources opens the `UserCard` class

#### Scenario: No aliases [unit]
- **WHEN** a resource without aliases is selected
- **THEN** the facts list has no Aliases row

### Requirement: Resource listing reads no instances
The hook's resource listing SHALL read definitions only and SHALL NOT resolve a resource key from a container, and SHALL finish within 50 ms on the v2 fixture with `stressItems` on.

#### Scenario: No get [unit]
- **WHEN** `listResources` runs on a fake container tree
- **THEN** no container `get` call is made

#### Scenario: Budget [e2e]
- **WHEN** `listResources` runs on the v2 fixture with `stressItems` on
- **THEN** the median of 7 runs is under 50 ms

### Requirement: Resources tab reads on demand
The tab SHALL read the resource list when it is shown and on Refresh, and SHALL mark itself stale on a tree change while hidden, reading once when shown again; it SHALL NOT read on a timer.

#### Scenario: Hidden during tree changes [unit]
- **WHEN** three tree changes arrive while the tab is hidden and the tab is then shown
- **THEN** exactly one resource read runs

### Requirement: Used in
The resource detail SHALL show the section "Used by components", listing the rendered components whose templates use the resource, one row per name ("Used in by name"), at most 200 names then "and n more". Its count slot SHALL show the component count (instances), or "none" as in "Empty sections close with none". Its header SHALL carry the title "Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted."

#### Scenario: Value converter [e2e]
- **WHEN** the user selects a value converter used by one fixture component and picks that component under Used by components
- **THEN** Components selects that component

#### Scenario: Not rendered [unit]
- **WHEN** a resource has no use in the rendered tree
- **THEN** the Used by components header shows "none", the section has no body and no text says "unused"

### Requirement: Used in title points at recording
For a value converter, the "Used by components" header title SHALL add "Record the Timeline to see which bindings call it.".

#### Scenario: Converter title [unit]
- **WHEN** a value converter's detail opens
- **THEN** the "Used by components" header title ends with "Record the Timeline to see which bindings call it."

### Requirement: Converter and behaviour counts
Value converter and binding behaviour rows SHALL show how often rendered bindings use them, counted from the binding expressions, including uses nested inside other expressions.

#### Scenario: Nested use [unit]
- **WHEN** a binding reads `${date | dateFormat:'short' & debounce:100}`
- **THEN** `dateFormat` and `debounce` each count one use for that component

### Requirement: Aurelia 1 custom attribute aliases
On Aurelia 1, the Resources tab SHALL list a custom attribute once, named by its attribute name, with its aliases in the Aliases row, whatever name aurelia-templating registered first; Used by components SHALL count uses through an alias. A behaviour without an own aliases array SHALL show Aliases "none".

#### Scenario: Alias registered first [unit]
- **WHEN** a v1 `ViewResources` has `hl` and then `highlight` registered for one behaviour whose `attributeName` is `highlight` and `aliases` is `['hl']`
- **THEN** one row is named `highlight` with aliases `['hl']`

#### Scenario: Prototype method is no alias [unit]
- **WHEN** a v1 behaviour has no own `aliases` (only the prototype method)
- **THEN** its row has aliases `[]` and the method is not called

#### Scenario: Aliases on the v1 fixture [e2e]
- **WHEN** the user opens Resources on the Aurelia 1 fixture and selects `highlight`
- **THEN** Aliases reads `hl` and Used by components counts the uses through `highlight` and `hl`

### Requirement: Local resources are listed right after the panel opens
When the Resources tab is shown right after the panel opens on a page whose component registers a resource in its own container, the tab SHALL list that resource (for the v2 fixture `local-tag, local to service-scope, …`) and its Show in Services SHALL select that component's container with the resource's registration selected, on every run.

#### Scenario: Show in Services from a local resource [e2e]
- **GIVEN** a fresh DevTools on the v2 production fixture
- **WHEN** the Resources tab is shown at once, `local-tag` is selected and Show in Services is pressed, 30 times in a row
- **THEN** every run lists `local-tag` within 10 s, the Services tab selects the `service-scope` container and its selected registration is `local-tag`'s

### Requirement: Resource facts keep their place
The Resource detail's Class, Registered in and Aliases rows SHALL have the same row height whether or not "Show in Services" is shown, and SHALL keep their DOM nodes and position across a resource list refresh and while the pointer is over the button.

#### Scenario: Refresh keeps the nodes [unit]
- **WHEN** a resource with a root container is selected and `refresh()` returns the same rows twice
- **THEN** the "Registered in" `dd` and its button are the same elements before and after

#### Scenario: No shift in Chrome [e2e]
- **WHEN** on the v2 fixture `counter-badge` is selected in Resources, the pointer rests on "Show in Services" and the page changes its tree 5 times
- **THEN** the button's bounding box never moves by more than 0.5 px and the "Registered in" row is as tall as the Class row (± 1 px)

### Requirement: Resources counts in the status bar
The status bar SHALL show "N resources" for the listed rows (framework rows only while Framework is on) and no match count. While Framework is off and hides some, its title SHALL end with "(N hidden)". The filter field's `aria-describedby` SHALL name the count in its search row.

#### Scenario: Filter [unit]
- **WHEN** the user types `card` and one listed resource matches
- **THEN** the search row reads "1 match" and the status bar the unchanged "N resources"

#### Scenario: Hidden by Framework [unit]
- **WHEN** Framework is off and hides 68 resources
- **THEN** its title ends with "(68 hidden)" and the status bar does not say so

### Requirement: Resources filter and counts
The "Filter resources" field SHALL follow `devtools-panel` "One filter field" (regex toggle, "N matches" announcement, Esc to clear and then to the list). The status bar SHALL show "N resources" for the listed rows; the match count SHALL stand in the search row.

#### Scenario: Regex [unit]
- **WHEN** the user turns on the regex toggle and types `^user-`
- **THEN** only resources whose name starts with `user-` are listed and the count in the search row counts them

### Requirement: Framework match empty state
When the filter matches no app resource but matches framework resources while Framework is off, the list SHALL say `No app resources match "<text>". Aurelia has <n>.` with a button "Show framework resources" that presses Framework.

#### Scenario: Searching repeat [unit]
- **WHEN** Framework is off and the user filters `repeat`
- **THEN** the text names 1 Aurelia resource and pressing "Show framework resources" lists `repeat`

### Requirement: Resource detail header summary
The resource detail header SHALL show, after the resource name, one muted summary: the kind in words ("custom element", "custom attribute", "value converter", "binding behavior") and the count when it is known, "2 rendered" or "not rendered" for custom elements and attributes, "used 1 time", "used 3 times" or "not used" for converters and behaviors, joined with " · ".

#### Scenario: Rendered element [unit]
- **WHEN** `user-card` is selected and two are rendered
- **THEN** the header reads "user-card" and "custom element · 2 rendered"

#### Scenario: Converter [unit]
- **WHEN** a value converter used by one binding is selected
- **THEN** the summary reads "value converter · used 1 time"

### Requirement: Calls while recording
A value converter's detail SHALL show the section "Called by" after "Used by components" when the hook counted calls for it, one row per caller: the component link (when known), the expression, the target (Aurelia 2), `fromView` for `fromView` calls, and the call count in words. Its count slot SHALL show the number of callers, and "and n more" SHALL follow the capped list. Without counted calls the section SHALL be hidden. Aurelia 1 and Aurelia 2.

#### Scenario: No calls [unit]
- **WHEN** a value converter's detail opens and `getConverterCalls` returns no calls
- **THEN** there is no "Called by" section

#### Scenario: Row words [unit]
- **WHEN** a caller `home-page` called `msg|probeLocale` on `text` three times, and an unknown caller once in `fromView`
- **THEN** the rows read "home-page · msg|probeLocale in text · 3 calls" and "value | upper · fromView · 1 call", the second without a leading separator

#### Scenario: Calls in Chrome [e2e]
- **WHEN** the user records the Timeline, uses the fixture page that renders a converter, stops, and opens that converter in Resources, on each fixture
- **THEN** "Called by" lists the calling component with its expression and a call count, and its link selects the component in Components

### Requirement: Calls header title
The "Called by" header title SHALL read "Bindings that called <name> while the Timeline recorded."; on Aurelia 1 it SHALL add "Aurelia 1 does not pass the binding to a converter, so the target is not known.".

#### Scenario: Aurelia 1 title [unit]
- **WHEN** the section shows calls on an Aurelia 1 app
- **THEN** its header title ends with "so the target is not known."

### Requirement: Not in use filter
The search row of Resources SHALL have a chip "Not in use" (`aria-pressed`, title "Show only resources that nothing on the page uses right now") directly before "Framework". Pressed, only rows whose count is known and 0 (a blank cell in the In use column) SHALL be listed, combined with Framework and the text filter. Its state SHALL persist. When it alone empties the list, the list SHALL say so and offer "Show all resources", which takes the chip back.

#### Scenario: Only unused [unit]
- **WHEN** `user-card` is used twice and `old-banner` 0 times and the chip is pressed
- **THEN** only `old-banner` is listed and the status bar counts one resource

#### Scenario: Nothing unused [unit]
- **WHEN** every listed resource is in use and the chip is pressed
- **THEN** the list says "Every resource shown here is in use." with "Show all resources"

#### Scenario: Only used resources match the text [unit]
- **WHEN** the chip is pressed and the filter `card` matches only resources in use
- **THEN** the list says `No resources that are not in use match "card".` with "Clear filter" and "Show all resources"

#### Scenario: No room for the words [e2e]
- **WHEN** the search row is 260 px wide
- **THEN** the chip shows its icon, as "Components only" does, and keeps its name and title

#### Scenario: Both fixtures [e2e]
- **WHEN** the chip is pressed with Framework on, on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** every listed row reads "not rendered" or "not used"

### Requirement: Used in by name
A row of "Used by components" SHALL read "<component> · <n> instances · <n> rendered" (value converters and binding behaviors "used <n> times") and SHALL be a link with the title "Select the first <component> in Components". The page SHALL count the instances of every name, also when more than 200 components use the resource.

#### Scenario: Two instances [unit]
- **WHEN** two `counter` components each render the resource once
- **THEN** one row reads "counter · 2 instances · 2 rendered"
