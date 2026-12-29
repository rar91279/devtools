# performance-track Specification

## Purpose

Lets users see Aurelia work (event handlers, component activation, navigations, store dispatches and event-bus messages) as an opt-in "Aurelia" track group in Chrome's own Performance panel, next to the browser's tracks.

Test tags used below: **[unit]** is a `bun test` spec. **[e2e]** is Playwright through the panel bridge (`e2e/helpers/panel-bridge.ts`) or plain page evaluation. **[e2e-cdp]** is Playwright through real DevTools over CDP, following `e2e/tests/store-devtools.spec.ts`. **[manual]** is the manual test checklist. Every e2e check of entries installs a `PerformanceObserver({ type: 'measure' })` in the page before acting, because entries are cleared at once and `performance.getEntriesByType` does not see them.

## Requirements

### Requirement: Performance track setting
Both the panel and the Elements sidebar SHALL show a "Show Aurelia in the Performance panel" checkbox in the General group of the Settings page as its last checkbox. It SHALL be unchecked by default, and a help line linked through `aria-describedby` SHALL say to turn on "Show custom tracks" in the Performance capture settings.

#### Scenario: Off by default in both surfaces
- **WHEN** the user opens the Settings page in `panel.html` and in `sidebar.html` with empty storage
- **THEN** each shows an unchecked "Show Aurelia in the Performance panel" checkbox whose accessible description contains "Show custom tracks" ([unit] settings-popover, [e2e])

#### Scenario: No keyboard shortcut
- **WHEN** the shells' shortcut handlers are inspected
- **THEN** no key combination toggles the performance track, and the checkbox is reached only with Tab inside the dialog and toggled with Space ([unit])

### Requirement: Toggle applies immediately and is announced
Changing the checkbox SHALL send the new flag to the page at once, with no loading state, and SHALL announce "Aurelia performance track on" or "Aurelia performance track off" in the live region. The stored value SHALL be written only after the page accepts the flag.

#### Scenario: Turning it on
- **WHEN** the user checks the box and the page accepts the flag
- **THEN** the checkbox is checked, `au-devtools.performanceTrack` is "true", and the live region says "Aurelia performance track on" ([unit] shell with a fake debug host)

#### Scenario: Restored after reload of the DevTools page
- **WHEN** the setting is on and `panel.html` is reloaded
- **THEN** the checkbox is checked again and the shell sends nothing; applying the flag is the DevTools page's job ([unit])

### Requirement: Toggle error reverts
When the page call fails (no hook, or the hook returns `{ error }`), the checkbox SHALL revert to the page's real state, a `role=alert` line with the message SHALL replace the help line, and the stored value SHALL NOT be written. The error line SHALL clear on the next successful toggle or when the dialog closes.

#### Scenario: Hook rejects the flag
- **WHEN** the user checks the box and the debug host resolves `{ error: 'The page did not answer. Reload the page.' }`
- **THEN** the checkbox is unchecked, an alert says "The page did not answer. Reload the page.", and `au-devtools.performanceTrack` is unchanged ([unit])

#### Scenario: Error clears on close
- **WHEN** the error line is shown and the user presses Escape
- **THEN** reopening the dialog shows the help line and no alert ([unit])

### Requirement: Setting syncs between surfaces
A change of `au-devtools.performanceTrack` in one surface SHALL update the checkbox in the other surface live, through the `storage` event, without sending the flag again.

#### Scenario: Panel toggle shows in the sidebar
- **WHEN** `au-devtools.performanceTrack` is set to "true" and a `storage` event for that key is dispatched in `sidebar.html`
- **THEN** the sidebar dialog shows the checkbox checked ([unit] sidebar-app)

### Requirement: Flag applied by the DevTools page
`devtools.ts` SHALL apply the stored `au-devtools.performanceTrack` to the page hook after every hook install and re-install (including after navigation or reload) and whenever a `storage` event changes the key, through the same mechanism as update highlighting, whether or not the panel or sidebar is open. The flag SHALL be applied once per install regardless of how many surfaces are open, and the surfaces SHALL NOT resend it. A failure SHALL be ignored and SHALL NOT change the stored value.

#### Scenario: Re-applied after navigation with no surface open
- **WHEN** the pref is "true" and `devtools.ts` re-installs the hook after `onNavigated` while neither the panel nor the sidebar is shown
- **THEN** it evaluates `configurePerformanceTrack({ enabled: true })` on the new hook exactly once ([unit])

#### Scenario: Storage change applied
- **WHEN** a `storage` event sets `au-devtools.performanceTrack` to "false"
- **THEN** `devtools.ts` evaluates `configurePerformanceTrack({ enabled: false })` ([unit])

#### Scenario: Survives a reload through real DevTools
- **WHEN** the setting is on in the Aurelia panel opened in real DevTools, the inspected page is reloaded, and the counter "+" is clicked after the app is detected again
- **THEN** a `PerformanceObserver` installed in the page after the reload sees an Events entry `click → increment()` ([e2e-cdp]: depends on `devtools.ts` re-installing the hook and `inspectedWindow.eval`, which the panel bridge does not exercise)

#### Scenario: Spans before the hook are lost
- **WHEN** the user starts a "Reload and record" with the setting on
- **THEN** the first app activation, which runs before the hook is evaluated, has no Components entry; later interactions do. The e2e test states this as a known limit ([e2e-cdp] asserts no `app activate` entry before detection; [manual])

### Requirement: Off when DevTools closes
When DevTools for the tab closes, the hook SHALL turn the track off through the shared DevTools-closed signal (the same one that stops update highlighting), so no `performance.measure` or `clearMeasures` runs afterwards. The stored value SHALL stay as it is, and the track SHALL be applied again when DevTools reopens.

#### Scenario: Close message turns the track off
- **WHEN** the track is on and the hook receives the `devtools-closed` message
- **THEN** `configurePerformanceTrack()` returns `enabled: false` and a following click calls no `measure` ([unit])

#### Scenario: Closing real DevTools
- **WHEN** the setting is on in real DevTools and the DevTools frontend is closed
- **THEN** `configurePerformanceTrack()` evaluated in the page returns `enabled: false` and a click gives no Aurelia entry ([e2e-cdp])

### Requirement: Hook performance-track contract
The page hook SHALL expose `configurePerformanceTrack(cfg?: { enabled?: boolean })`, which returns `{ enabled, version }` with the hook's real state, or `{ error }` on an internal failure. A call without arguments SHALL return the current state unchanged. A flag set before any app starts SHALL apply when an app starts.

#### Scenario: Read and set
- **WHEN** `configurePerformanceTrack({ enabled: true })` is called and then `configurePerformanceTrack()`
- **THEN** both return `{ enabled: true, version: 2 }` on a v2 page ([unit])

#### Scenario: Enabled before the app starts
- **WHEN** the flag is set on a page with no app and an Aurelia 2 app then starts and the counter is clicked
- **THEN** an Events entry is emitted ([unit])

### Requirement: Track entry format
Each entry SHALL be a `performance.measure` with numeric `start` and `end` and `detail.devtools` holding `dataType: 'track-entry'`, `trackGroup: 'Aurelia'`, `track` (one of Events, Components, Router, Store, Messages, Requests), a DevTools palette `color`, `tooltipText`, and `properties` as name/value string pairs. Labels SHALL lead with the subject, not the verb.

#### Scenario: Counter click entry
- **WHEN** the setting is on and the user clicks the fixture counter "+"
- **THEN** the observer sees a measure named `click → increment()` with `detail.devtools.track === 'Events'`, `trackGroup === 'Aurelia'`, `dataType === 'track-entry'` and `end >= start` ([e2e])

### Requirement: Events track
While on, every Aurelia event binding handler call (including `click.dispatch`) SHALL produce an Events entry from call to return, labelled `<event type> → <handler expression>` cut to 60 characters, or `<event type> → dispatch <type>` as in the Timeline, with color `primary`, tooltip `<type> on <target>`, and properties target, handler and component.

#### Scenario: Handler that throws
- **WHEN** a handler throws while the setting is on
- **THEN** an Events entry is still emitted for it and the error reaches the app unchanged ([unit])

#### Scenario: Dispatch [unit]
- **WHEN** a click runs `dispatch({ type: 'increment' })`
- **THEN** the entry is labelled "click → dispatch increment" and its property handler holds the full expression

### Requirement: Components track
While on, each custom element `activate` and `deactivate` SHALL produce a Components entry labelled `<name> activate` or `<name> deactivate`, from call until the returned promise settles, so children nest inside parents. Colors SHALL be `primary-dark` and `primary-light`. Properties SHALL be component, hook, id (`aui-N`) and parent. Template-controller views and custom attributes SHALL get no entries.

#### Scenario: Route change produces component entries
- **WHEN** the setting is on and the user navigates the fixture from home to `/about`
- **THEN** the observer sees `about-page activate` and `home-page deactivate` on Components ([e2e])

#### Scenario: Children nest inside the parent
- **WHEN** a parent `activate` returns a promise that settles after its child's activation ends
- **THEN** the child entry's start and end lie within the parent entry's start and end ([unit])

#### Scenario: Synthetic views are skipped
- **WHEN** a `repeat` view activates while the setting is on
- **THEN** only custom element controllers produce entries ([unit])

### Requirement: Router track
While on, each Aurelia 2 navigation SHALL produce a Router entry from `navigation-start` to `navigation-end`, `-cancel` or `-error` with the same id, labelled with the target path. A failed or cancelled navigation SHALL end with ` ✕` and use color `error`; otherwise color `secondary`. Properties SHALL be trigger, instructions and result.

#### Scenario: Successful navigation
- **WHEN** the setting is on and the fixture navigates to `/about`
- **THEN** the observer sees a Router entry named `/about` with color `secondary` ([e2e])

#### Scenario: Failed navigation
- **WHEN** the fixture navigates to its failing route
- **THEN** the Router entry name ends with ` ✕` and its color is `error` ([e2e])

### Requirement: Store track
While on, each `@aurelia/state` dispatch SHALL produce a Store entry labelled with the action type, from call to return, or until the returned promise settles. The color SHALL be `tertiary`, and the properties SHALL be the store name and action type, never the payload or state.

#### Scenario: click.dispatch increment
- **WHEN** the setting is on and the user clicks the fixture's "Store increment" button
- **THEN** the observer sees a Store entry named `increment` whose properties contain no state values ([e2e])

### Requirement: Messages track
While on, each event-aggregator publish on a non-router channel SHALL produce a zero-width Messages entry labelled with the channel, or with the message class name for class messages. The color SHALL be `tertiary-light`, and the properties SHALL be the channel and the subscriber count.

#### Scenario: Counter publish
- **WHEN** the setting is on and the counter "+" is clicked
- **THEN** the observer sees a Messages entry named `counter:changed` with `start === end` ([e2e])

### Requirement: No values in entries
Entry names, tooltips and properties SHALL carry only names, ids, paths, expressions and counts, never property values, event payloads, message payloads or store state, except Updates entries, which SHALL carry the value previews of binding writes (at most 60 characters each), with `[hidden]` for every write whose expression or target names a Hide values key.

#### Scenario: Publish payload is not exposed
- **WHEN** `counter:changed` is published with `{ value: 5 }`
- **THEN** no part of the emitted measure contains `5` as a payload value ([unit])

#### Scenario: Hidden write [unit]
- **WHEN** the Hide values pattern matches `password` and a binding to `user.password` writes `abc`
- **THEN** the Updates entry shows `[hidden]` for that write and does not contain `abc`

### Requirement: Measures are cleared at once
The hook SHALL clear each Aurelia measure right after creating it, so the page's user-timing buffer does not grow.

#### Scenario: Fifty clicks leave no entries
- **WHEN** the setting is on and the counter "+" is clicked 50 times
- **THEN** `performance.getEntriesByType('measure')` holds no entry with `detail.devtools.trackGroup === 'Aurelia'` ([e2e])

### Requirement: Flag-only cost while off
With the track off and Timeline recording off, every patched function SHALL do one flag check and call through, and SHALL call neither `performance.measure` nor `clearMeasures`.

#### Scenario: Off emits nothing
- **WHEN** 1,000 calls go through each wrapper with both flags off
- **THEN** the `performance.measure` spy is not called and results and errors pass through unchanged ([unit])

### Requirement: Independent of Timeline recording
The performance track and Timeline recording SHALL be separate switches. Turning either on or off SHALL NOT change the other, and each SHALL get its output while the other is off.

#### Scenario: Track on, Timeline off
- **WHEN** the track is on, Timeline recording is off, and the counter is clicked
- **THEN** an Events measure is emitted and no Timeline row is added ([unit])

#### Scenario: Timeline on, track off
- **WHEN** Timeline recording is on, the track is off, and the counter is clicked
- **THEN** a Timeline row is added and no measure is emitted ([unit])

### Requirement: Aurelia 1 Components entries
On an Aurelia 1 page, while on, each custom element SHALL produce a Components entry `<name> activate` from `bind` to the end of `attached` and `<name> deactivate` from `detached` to the end of `unbind`, with the v2 colours and the properties component, hook and id. Custom attributes and template controllers SHALL get no entries.

#### Scenario: v1 activation [unit]
- **WHEN** the setting is on and a v1 custom element `user-detail` runs `bind` and `attached`
- **THEN** one Components entry "user-detail activate" is emitted with properties component, hook and id, and a v1 custom attribute emits none

#### Scenario: Off [unit]
- **WHEN** the setting is off and a v1 controller binds and attaches
- **THEN** no entry is emitted

### Requirement: Aurelia 1 Events entries
On an Aurelia 1 page, while on, every event binding handler call SHALL produce an Events entry as on Aurelia 2, with the owning custom element as component.

#### Scenario: v1 click [unit]
- **WHEN** the setting is on and a v1 `click.trigger="increment()"` handler in `counter` runs
- **THEN** one Events entry "click → increment()" is emitted with component `counter`

### Requirement: Aurelia 1 tracks
On an Aurelia 1 page, each aurelia-router navigation SHALL produce one Router entry from `router:navigation:processing` to `success`, `canceled` or `error` of the same instruction, shaped as on Aurelia 2, with the trigger the timeline reads from aurelia-router (`api` or `popstate`; none for the first navigation after a page load). History calls SHALL produce no Router entry and `router:navigation:*` channels no Messages entry. Messages, Store and the help line SHALL otherwise be as on Aurelia 2.

#### Scenario: v1 help line [unit]
- **WHEN** the detected app is Aurelia 1 and the Settings page is open
- **THEN** the help line does not contain "Aurelia 1:" and the checkbox is enabled

#### Scenario: v1 navigation span [unit]
- **WHEN** the track is on and a fake v1 event aggregator publishes `router:navigation:processing` then `router:navigation:success` with one instruction for `users/1`
- **THEN** exactly one Router measure `/users/1` with color `secondary`, `end > start`, properties trigger `api`, instructions and result `end` and tooltip `navigation /users/1 (api)` is emitted, and no Messages measure

#### Scenario: v1 cancelled navigation [unit]
- **WHEN** the second publish is `router:navigation:canceled`
- **THEN** the measure is `/users/1 ✕` with color `error` and result `cancel`

#### Scenario: No history marks [unit]
- **WHEN** the track is on and `history.pushState` is called on a v1 page
- **THEN** no Router measure is emitted

#### Scenario: v1 fixture [e2e]
- **WHEN** the setting is on and the user navigates the v1 fixture to `/users/1` and presses `counter`'s "+"
- **THEN** the measures include "user-detail activate" on Components, "click → increment()" on Events, a Router measure `/users/1` with a duration, and no Messages measure whose name starts with `router:navigation:`

### Requirement: Visible in Chrome's Performance panel
With the setting on and "Show custom tracks" enabled, a Performance recording SHALL show an "Aurelia" group with the Events, Components, Router, Store and Messages tracks, and selecting an entry SHALL show its properties in the Summary pane.

#### Scenario: Recorded click
- **WHEN** the tester records a counter click and a route change in Chrome's Performance panel
- **THEN** the Aurelia group shows `click → increment()`, `counter:changed` and the nested `… activate` entries with their colors ([manual]: custom tracks render only inside a Performance recording)

### Requirement: Profiler spans on the track
While the setting is on and the Profiler records, each hook span SHALL also produce a Components entry `<component> <hook>`, each router-hook span a Router entry, and each request span a Requests entry `<METHOD> <path>` with properties method, status, started by and read time, never bodies; while the Profiler does not record, these entries SHALL NOT be produced and no wrapper SHALL be installed for them.

#### Scenario: Mirrored spans [unit]
- **WHEN** the setting is on and the Profiler closes a hook, a router-hook and a request span
- **THEN** one measure each is written on Components, Router and Requests with those properties

#### Scenario: Setting off [unit]
- **WHEN** the setting is off and the Profiler closes the same spans
- **THEN** no measure is written

#### Scenario: User detail in Chrome [e2e]
- **WHEN** the setting is on and the Profiler records the User 1 link on each fixture (`GET /users/1.json` on Aurelia 2, `GET /api/users/1` on Aurelia 1)
- **THEN** the observer sees `user-detail loading` (v1 `user-detail activate`) on Router and the user request on Requests with method, status 200, started by that hook and read time; after Stop the same navigation writes neither

### Requirement: Components entry cause
While the Timeline holds a cause, a Components track entry SHALL carry a `cause` property with the cause label, in addition to component, hook, id and parent; otherwise it SHALL carry none.

#### Scenario: Navigation cause [unit]
- **WHEN** the Timeline records and a recorded router link click activates `about-page` with the performance track on
- **THEN** the `about-page activate` entry's properties include `cause` with the click label

### Requirement: Updates track
While the Performance setting and Track updates are both on, the hook SHALL emit, once per outline frame, one zero-width entry per updated component on an `Updates` track of the Aurelia group, with the component, its id, the cause of its last write when one is known, whether or not the Timeline records, and up to 10 of the frame's writes with their old and new values. With either switch off there SHALL be no Updates entry. Aurelia 1 and 2.

#### Scenario: Entry format [unit]
- **WHEN** a component updates in a frame
- **THEN** its entry's name and tooltip are `<component> ×N`, its properties are `component`, `id`, `cause` (when present), then the writes, newest last, as `<n>. <expression> in <target>` with `old → new`, or the new value alone where the old one is not known

#### Scenario: Counter write [unit]
- **WHEN** both switches are on and the counter's `count` goes from 1 to 2 in one frame
- **THEN** one Updates measure named `counter ×1` has the property `1. count in <target>` with the value `1 → 2`

#### Scenario: Off without Track updates [unit]
- **WHEN** the Performance setting is on, Track updates is off and the counter is clicked
- **THEN** no Updates entry is emitted

#### Scenario: Cap [unit]
- **WHEN** one component has 15 writes in one frame
- **THEN** its entry is named `<component> ×15` and lists the last 10 writes, numbered 1 to 10

#### Scenario: Updates in Chrome [e2e]
- **WHEN** on both fixtures both switches are on, a `PerformanceObserver` watches measures and the user clicks increment once
- **THEN** a measure with `detail.devtools.track === 'Updates'` names the counter and carries the old and new count

#### Scenario: Old object gone [unit]
- **WHEN** the old value of a write is no longer alive
- **THEN** the entry shows the new value alone, without "(gone)"
