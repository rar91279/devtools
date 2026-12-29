# Changelog

All notable changes to Aurelia DevTools are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the [user guide](https://rar91279.github.io/devtools/) describes every feature named below.

## [Unreleased]

### Added

- **Agent tools**: `aurelia_profiler` with `stop` names the component that took most of the longest long frame of an activity, as "Most time in" of the Profiler does, and `aurelia_read` with the area `forms` gives the value beside each error, as the Validation tab shows it, `[hidden]` where *Hide values* matches. Aurelia 1 and 2.

### Fixed

- **Components**: when only the iframe of the selected component reloads, the tab finds the same component again, as after a reload of the page. Before, the inspector could show another component of the new document without a word. The element picker stops then too. Aurelia 1 and 2.

- An iframe that reloads no longer counts as removed when the panel asks it in the moment it has no document. Before, the panel could say "The frame of the selected component is gone." and go back to the top page. Aurelia 1 and 2.

- **Check for leaks**: on Aurelia 1 a layout or page with `view-cache`, the rows of a `repeat` with `view-cache`, what an `if` inside a hidden `if` keeps, and the default content of a `<slot>` that hands its content on are listed under *Kept for reuse by Aurelia*, no longer as leaks. A component in a view cache that left a listener, a subscription, an interval or a signal behind is still reported. Agents get the same.

- **Components**: *Sources* and *Editor* open a getter with `@computed` of Aurelia 2. Before, they ended with an error unless only its `flush` was set and something already read the getter.

- **Router**: on Aurelia 1 a navigation that a page refused to leave names it, "cancelled by canDeactivate of OrderForm", when only one page can have done it. Before, it said only "cancelled". After several redirects the guard is named that led to the page shown or stopped the last navigation, "/bills redirected to orders by canActivate of InvoiceList"; before, nobody was. Agents get the same in `payload.guard`.

- **Components**: on Aurelia 1 *Reactivity*, *Template* and the line "Its bindings" of the Elements pane list what is bound in the default content that a `<slot>` shows: texts, attributes, events and child components.

- **Elements pane**: on Aurelia 1 the line "Showing user-card, the component that contains div.card", with its bindings, is back for an element that stands directly in the template of its component. It was missing since 2.0.0-rc.5.

- **i18n**, **Plugins** and **Validation**: a reload of the page no longer leaves an error such as "The page did not answer." although the page is ready. The open tab is read once the app runs again. A Timeline that records clears such an error with its next good read. Aurelia 1 and 2.

- **Services**: on Aurelia 2 the container of a page that the router shows, or of a component in `au-compose`, is listed when it has registrations of its own. Before, it was missing, also under *Used by* and in the event aggregators of Messaging.

- *Editor* reads the scripts of the page once more for a class without a source map, no longer at each click. A reload or a new script allows one more look. Aurelia 1 and 2.

- **Agent tools**: long texts of warnings, errors and plugins in the `rows` of `aurelia_timeline` and in the area `warnings` of `aurelia_read` share the 20,000 characters of the payloads, the newest first, and what is cut says `truncated`. Before, they had no limit. Aurelia 1 and 2.

- **Pick a component**: the button is pressed and "Picker on" is announced only when the page picks. Before, a click right after the button could still go to the app, and the picker stayed on. Aurelia 1 and 2.

- After a reload the page gets the exclude rules and *Hide values* together with the DevTools hook. Before, a recording that went on could keep its first rows without them. Aurelia 1 and 2.

- **Messaging**: after a reload the open tab reads again when the app has started. Before, it could keep a list without the subscriptions of the first page until *Refresh*. Aurelia 1 and 2.

## [2.0.0-rc.5] - 2026-12-29

Fifth release candidate for 2.0.0. Changes since 2.0.0-rc.4.

### Added

- **Timeline**: while it records, each store action has a row of the new type *Store*, with its payload and "Caused by click → counter.save()", also an action after a timer or a request. *Show in Store* selects it in the Store tab, and *Show in Timeline* there now selects its row. The chip *Store* stands last while the page has a store. An older version cannot open a saved file that holds such rows. Aurelia 1 and 2.

### Changed

- **Reactivity**: below its rows the section names the fields that Aurelia does not observe, "Not observed: note, stressOn", and a click on a name says why and what to do. Before, only a component without rows listed them. A field that only the view writes (`from-view`) is no longer underlined once Reactivity has loaded. Aurelia 1 and 2.

- **Problems** says what it leaves out: while the Timeline does not record and no warning is listed, "Aurelia warnings appear here while the Timeline records." stands below the list, with a button to the Timeline. Before, only the *Warnings* view said so. Aurelia 1 and 2.

- **Profiler**: a long frame also names the method that took most of the time, "Most time in: price-tag, 177 ms in 30 instances, 176 ms of it in binding()". The Ranked column *Total* is now called *Time*, because it never held child components. One instance has *Select in Components* (Alt+C) in the place of *Show instances*, and `>1` in the filter keeps what took 1 ms or more. Aurelia 1 and 2.

- **Updates** and the **Timeline** name a click as Messaging and Store do: "Caused by click → counter.increment()", with the element in the tooltip. In Updates an attribute with text around its value names the property on Aurelia 2 too, `doubled in span.title: "Doubled: 2" → "Doubled: 4"`, and the closed section shows how often the component updated, `Updates (6)`, while Track updates is on. Aurelia 1 and 2.

- **Messaging** starts with a wide list, as Timeline and Problems do, so a row shows more of the message; a width you dragged stays. In a **Sources** pane narrower than 260 px the value takes the place of the binding mode, *not bound* and *get*. The tooltip of a property's name now holds these words, in every pane. Aurelia 1 and 2.

- **Overview** also names the plugin panels that your app registered, `Plugins  Cart  Dialogs`, and a name selects that plugin in the Plugins tab. A navigation in the **Timeline** says where it came from, `From /` above Path, when the page before is in the recording, and its Payload starts closed, because it holds only router internals. Aurelia 1 and 2.

- **Log to console** of a message logs the shown copy when the browser has already freed the payload, instead of "Could not log the payload". It stands in one place, first in the `⋯` menu of a component, service, message, subscriber, leak and value; only the result of Evaluate keeps its button. Alt+L still works while the menu is closed. The shortcut list has one line for Alt+Enter, *Any list row*, *Same as a double-click*, and the tooltip of a row says where that leads. Aurelia 1 and 2.

- **Store**: *Open file…* in the import editor opens the file that *Export* saved. While it holds a value that was hidden, *Apply* is off and the editor says "Some values were hidden when this was saved. Replace [hidden] first." **Alt+Enter** in the log jumps to the state of the selected row; a click, Enter and a double-click still never change the page. The tooltip of *Pin in log* says what it does. Aurelia 1 and 2.

- **Router**: a route without parameters has *Navigate* in the place of *Use in Navigate*, and it goes there at once. With a parameter or a wildcard the button still fills the field, and a double-click and Alt+Enter always only do that. On Aurelia 1, going to the path that is already open no longer ends in "did not start". Aurelia 1 and 2.

- **Validation**: an error shows the *Value* that failed, `""` or `"not-an-email"`, in the place of the rule, which its message already says and *Rules* lists. The tab never runs a getter of your app for it, and *Hide values* applies. An `@observable` property has its value there too. Aurelia 1 and 2.

- **Open in editor** works without a setting on a page that a Vite dev server serves: the new entry *Dev server (Vite)* in *Open with* sends file and line to the server, which starts your editor, and the message says "Sent counter.ts:3 to the dev server. Nothing opened? Settings > Editor". An editor you chose counts on every page, and links in DevTools follow the same rule. Only on `http://localhost` and `http://127.0.0.1`. Aurelia 1 and 2.

### Fixed

- **Agent tools**: one large message no longer makes an equally large answer. The payloads in the `rows` of `aurelia_timeline` share 20,000 characters, the newest first, and what is cut says `truncated`. Aurelia 1 and 2.

- **Copy as JSON** of a message or a property over 1 MB also hides objects, lists and numbers under a key that *Hide values* matches; before, only texts were hidden there. Aurelia 1 and 2.

- **Components**: a text that every item of a `repeat` starts with, such as "Type:", no longer stands behind each row, because it tells no row from another. A single item keeps its text, and agents get the same. Aurelia 1 and 2.

- **Components**: on Aurelia 1 the components in the default content of a `<slot>` are in the tree, below the component that has the slot. Memory, Resources, Track updates and the leak check count them too.

- **Components**: on Aurelia 1 a router layout with `view-cache` has one page below it, the one that is shown. Before, each page that Aurelia kept in the cached layout was a row too, and an element of the page could lead to an earlier one.

- **Router**: on Aurelia 1 a cancelled or redirected navigation names its guard, "/invoices redirected to orders by canActivate of InvoiceList" or "cancelled by authorize of RoleStep", when only one can have done it. Agents read it as `guard` in the `navigation` rows of `aurelia_timeline`.

- **Updates**, the *Updates* track of Chrome's Performance panel and agents leave out an old value that is the new one or that the page has dropped: a cleared number field no longer reads "NaN → NaN", and the track no longer "(gone) → x". Aurelia 1 and 2.

- **Profiler**, the *Events* track of Chrome's Performance panel and *Updates* name an action that a template dispatches as the Timeline does, `click → dispatch increment`, also when its type stands far behind in the expression. A comparison still finds the activity in a file that an older version saved. Aurelia 1 and 2.

- **Validation**: the tab and the section in the inspector no longer run a getter of your app while they look for controllers. Aurelia 1 and 2.

- **Profiler**: a slow interaction no longer reads "presentation -1 ms".

- **Errors**: an `async` event handler that fails later also names the component whose template holds it, in Problems, in the Timeline and for agents. The page still reports the rejection itself. Aurelia 1 and 2.

- **Check for leaks**: on Aurelia 2 a component that an open dialog keeps in a cached `if` is listed under *Kept for reuse by Aurelia*, no longer as a leak, as on Aurelia 1 before. When removed components are left after the usual garbage collections, the check collects once more before it reports; what is still in memory is still reported. Agents get the same.

- **Links after a reload**: pointing at a Timeline row from before a reload no longer outlines another component of the new page, and an old message or profile no longer links one. When only the selected iframe reloads, every tab counts it as a new page: *Caused by* of an old record selects its own row, the Timeline goes on recording, and the iframe is not "gone" while its app starts again. Aurelia 1 and 2.

- **Open in editor**: when a file does not open, the status bar of the Aurelia panel says why, "Could not open counter.ts in your editor: …", until the next click or key. Before, most tabs showed nothing. Aurelia 1 and 2.

- **Open in editor** finds the class again after a reload of a page that a Vite dev server serves. Before, it could say "Could not find this code in the page's scripts" at every click until the next reload; now it reads the scripts of the page once more first. The class file for agents is found the same way. Aurelia 1 and 2.

- **Low, narrow panel**: when a tab shows its list above the detail, both can be made as low as 96 px, so the detail of a message no longer stays 26 px high. Before, the least width of the list also counted as its least height. Aurelia 1 and 2.

- **Problems** and the **Timeline**: an Aurelia warning, its *Sources* and its *Editor* point at the first line of your code, `app.js:143`, also when Aurelia and the app are one bundle; before, they pointed at `aurelia-logging-console.js`. In a stack also a single framework frame above yours is folded. **Store** and **Messaging** show only `click → dispatch addItem in store-panel` when no frame is yours, and the Store's payload on Aurelia 1 leaves out what the row already says. Aurelia 1 and 2.

- **Components**: a value in a frozen object or array no longer offers *Edit value* and *Delete*, and the object or array no *Add property* or *Add item*, which always failed. A sealed one offers only *Edit value*, which now works; so do the actions of a frozen Map or Set. In Components, Router and Store the scrollbar stands only beside the rows, no longer beside the search row, and the rows of the *Columns* menu are as high as in other menus. Aurelia 1 and 2.

- **Components**: right after a selection in the tree the rows of the inspector are no longer built a second time, so the arrow keys keep their place and a value opened at once stays open. Aurelia 1 and 2.

- **Errors** thrown in an event handler name the component whose template holds the handler, in Problems and the Timeline, and count at its row in Components. Aurelia 1 and 2.

- **Updates**: the first update after Track updates was turned on also shows the old value, `value in text: 3 → 4`, without running a getter of your app for it. On Aurelia 1 an update of a child names it, `value in counter-badge.count: 0 → 1`. Aurelia 1 and 2.

- **Hide values**: what is typed into a password field no longer gets into the Timeline, its saved file or the answers of the agent tools; the row says `[hidden]` for the key and the value. The same holds for a field whose name, id or autocomplete matches. A saved Timeline also hides the values of a watched property with a matching name, and it and a saved profile hide matching parameters in addresses, `?token=[hidden]`. A text sent on a channel such as `token:changed` is hidden in the saved Timeline, for agents and in *Copy as JSON*. Files saved before can hold such values. Aurelia 1 and 2.

- **Agent tools**: *publish* and, on Aurelia 1, *dispatch* work without a payload. Before, they answered "Invalid JSON".

- **Router layouts**: on Aurelia 1 the page of a route with a layout, and everything on it, is in the component tree, in Memory, Resources and the leak check, and it can be edited. Before, the tree ended at the layout. Aurelia 1.

- **Messaging**: the event aggregator is found when the app registers it more than once, so messages and subscribers show, and navigations appear in the Timeline. Without one the text names `EventAggregator`. Aurelia 1.

- **Dialogs**: the components of an open dialog count in Memory and Resources, Validation finds their controllers, and the leak check no longer reports what a dialog keeps for reuse. A component that Aurelia composes from a class without a name of its own has the name of the class, `edit-order`, instead of `dynamic-element`, also in the Profiler, unless a minifier shortened it. Aurelia 1.

- **Pick** and the Elements pane find a component without an element of its own, such as a containerless one or the page of a route, also inside a dialog, instead of the component around it. Aurelia 1.

- **Settings**: the Timeline limit always shows the number in use, and emptying the field no longer sets it to 50. An invalid URL template says what is missing below the field. The label of *Hide framework elements* also names `router-view`. Aurelia 1 and 2.

- **Check for leaks** waits until the Profiler stops recording, and says so, also when the recording began during the check. A recording keeps removed components in memory, so the check reported them as leaks. Aurelia 1 and 2.

- **Router**: *Select in Components* works after a navigation that keeps the page, such as between two routes with the same view-model. The outline of a page in a router layout no longer covers the layout. Aurelia 1.

### Removed

- The separate *Log to console* buttons beside messages, components and values; the entry stands first in their `⋯` menu.
- The rule line of a validation error; its message says it and *Rules* lists it.

## [2.0.0-rc.4] - 2026-12-28

Fourth release candidate for 2.0.0. Changes since 2.0.0-rc.3.

### Added

- **Ctrl+K** also offers *Record a profile* and *Record the Timeline*, and finds services once something is typed. Aurelia 1 and 2.

- **Profiler**: a long frame names the component that took at least half of it, "Most time in: price-tag, 149 ms in 30 instances", with a link to its row in Ranked. Aurelia 1 and 2.

- **Router**: the routes say how the last navigation ended. Aurelia 1 and 2.

- **Reactivity graph**: *Show graph* in the Reactivity section of the Aurelia panel draws one property's chain, or the whole component, as boxes and arrows over the panel, with values, reasons, highlighting, details after a click, zoom and arrow keys. It opens at 100 %. The parts with a reason come first, and callbacks, watchers and getters open in Sources or your editor. *Find in graph* (Ctrl+F) marks the boxes whose name or binding holds a text, and Enter steps through them. It follows the page while it is open. Aurelia 1 and 2.

- **Measure startup** in Components, at the end of Lifecycle hooks, reloads the page once and shows how the selected component starts: constructor, hooks, template, children and total, each with its time and what it waited for. It waits for a component behind a route or button, and *Show in Profiler* opens the recording beside your own. The Profiler times the constructor, `created`, `hydrating` and `hydrated` too. Aurelia 1 and 2.

- **Boolean values** have a checkbox in their open editor, so a click switches them; typing `true` or `false` still works.

- **Overview** starts with the Aurelia logo, links to the home page, docs, GitHub and the community, with the Aurelia version in its heading. Each app has tiles for its components, routes, stores and problems that open their tab, beside them its libraries ("Libraries (4), all 2.0.0-rc.2", a version beside a name only where it differs), and below them components that are still activating and plugins. The page no longer waits for a slow dev server. The version is the exact one also on a Vite dev server, where DevTools reads the installed packages, else the major with the reason in the tooltip, and a library of another version is marked. Aurelia's internal packages are listed only when their version differs. Settings and the Plugins tab show the installed versions too.

- **Problems** tab: one list of the page's errors, failed navigations, mixed Aurelia versions and tags that nothing registered, such as "<user-crad> is not registered", with what to do, the stack, *Sources* and *Editor*, and the component. It appears with the first problem and needs no recording; Aurelia's own warnings join while the Timeline records. *Clear* also empties the error counts in Components. Aurelia 1 and 2.

- **Log changes to console** and **Pause when it changes** also work on the values of a service, in *State* of the **Services** tab: `SessionStore.user: Ana → null`. A value has one watch, whichever row switched it on, so two components that show it no longer log it twice. An edit in the panel never pauses, also of a nested value and on Aurelia 1. Aurelia 1 and 2.

- **Log changes to console** and **Pause when it changes** also work on a field that Aurelia does not observe, in components and services. Your click asks Aurelia for the observer; the field keeps its *Not observed* mark, and the watch ends with a reload. Where it is not possible, such as in a frozen object, the tooltip of the name says why. Aurelia 1 and 2.

- **Store** and **Messaging** name the click behind an action or message without a recording: `click → dispatch removeLine in basket`. **Updates** uses the same words and says whose handler ran, `click → voucher-box.apply()`. The component is a link, and the method has *Sources* and *Editor*. Aurelia 1 and 2.

- A row with **Log changes to console** or **Pause when it changes** names who changed the value last: `set from voucher.ts:16`, a link to that line, with the old and new value in its tooltip. Aurelia 2; on Aurelia 1 the writer is not known.

- **Log changes to console** and **Pause when it changes** come back after a page reload on the same component. They end when DevTools closes or the page goes to another origin. Aurelia 1 and 2.

- **Resources**: *Not in use* shows only the elements, attributes, converters and behaviors that nothing on the page uses right now. Aurelia 1 and 2.

- **Components**: the search word `has:dirty` finds the components with a property that Aurelia polls (dirty checking). Aurelia 1 and 2.

- **Profiler**: *All activities* adds up the whole recording in Ranked. Ranked has the columns *Updates* and *Total* with a bar, *Start* and *Average* in the Columns menu, and sorts by a click on any header. A row's details show its key numbers and its share of all component time. *By component* and *By instance* replace *Group by component*. Aurelia 1 and 2.

- *Open in editor* stands beside every *Open in Sources*: now also for the longest script of a slow interaction, a route's `fallback` function and hooks, and the subscribers under *Received by*.

- **Agent tools** give an AI agent the answers of the panel, and it can open DevTools itself. It finds out why a value is stale and who wrote it, what a template binds, who sent a message, what a store action changed, what a slow page waited for, what leaks, why a form is invalid and which texts are missing. `aurelia_issues` lists the problems of the Problems tab, each with the next call. With the new setting *Let AI agents change the app*, off by default, an agent can also set a property, force a branch, publish, dispatch, validate, switch the locale and reload the page to record its start. Hidden values stay hidden, now also inside texts. The *Agent tools* page of the guide has the set-up in few steps, a text for the `AGENTS.md` of your app and a skill. Changed for agents that know the old tools: `aurelia_set_property` needs that setting, `aurelia_timeline_rows` is now the action `rows` of `aurelia_timeline`, and a `kind` in `aurelia_issues` has the words of the Problems tab, such as `Error in a lifecycle hook` instead of `error`. Aurelia 1 and 2.

- **Plugin API**: a type file for TypeScript and JavaScript that plugin authors copy from the [Plugins](https://rar91279.github.io/devtools/aurelia-devtools/2.0/plugins.html) page, with the registration, its content and the window events.

- **Shift+click** with the picker selects the component and opens its class in your editor, in the panel and the Elements pane. Aurelia 1 and 2.

### Changed

- **Small spots**: values have no frame in Windows high contrast, only an editable one under the mouse and the open field. The *Changes* of the **Store** read `items[0]: "item"`. In **Settings** the checkboxes keep one distance and every hint of a checkbox is indented; in **i18n** the line under the active view lies on the divider; in **Memory** *Where objects are created* follows without an empty strip. Drop-down lists have the font of the text beside them.

- **Recordings** look the same: **Memory** (*Record creations*) and **i18n** (missing keys) have the red dot on their tab and a line in **Overview** while they record, as **Timeline** and **Profiler** do. The Profiler's dot also goes when an AI agent or a reload ends the recording while another tab is shown. *Reload and profile* is now *Reload and record*, and *Record origins* is *Record where they come from*. Aurelia 1 and 2.
- **Messages** say the same thing with the same words in every tab and pane: "This component is no longer on the page.", "The page did not answer. Reload the page.", "Could not …" with the reason, and `No <things> match "x".` with a button that clears the filter, now also in *Find component*, *Run a command* and *Filter state*. Every *Copy* says when it did not work, also *Ctrl+C* in the **Timeline**. Texts of empty panes stand at one position. The **Profiler** has Zoom out before Zoom in, like the reactivity graph. Aurelia 1 and 2.
- **Switches and counts** look the same in every tab: a chip that is on is pink like every other switched-on button, and chips have a hover colour. Counts stand in brackets behind their title and are left out at zero, "Received by (2)", or have their word: "1 item", "1 subscriber", "1 app in iframes", "6 actions before reload". The tile in **Overview** is named "Stores".
- **Shortcuts** press the button you see, in every tab: *Alt+O* Sources, *Alt+Shift+O* Editor, *Alt+C* Select in Components, *Alt+E* Elements, *Alt+L* Log to console. *Ctrl+L* now also clears the Router's *History*, *Problems* and the missing keys of **i18n**, and in the **Store** with the focus anywhere in the panel; *Ctrl+E* also records in **i18n**. No Alt key acts while you type. The list of shortcuts now has *F2*, *Shift+F10*, the zoom keys and *Shift+click* on a stack frame. Aurelia 1 and 2.
- **Lists and tables** look the same in every tab: rows of 20 px, a grey header, one line and hover colour, numbers and their headers on the right. The Profiler has the normal cursor and the magenta focus ring. On Windows, code and normal text in a row now stand on one line. Aurelia 1 and 2.
- **Keyboard**: every list works with the same keys. The arrows, *Home*, *End*, *PgUp* and *PgDn* select, *Enter* goes to the details and *Esc* back to the row; the Router's *History* selects with the arrows too. *→* and *←* open and close a value, *Enter* opens one that cannot be edited, *↓* opens every *More actions* menu, and *Clear filter* puts the cursor back into the field. Aurelia 1 and 2.
- **The details of every tab** start with the same bar: the name in bold, the buttons at the right end. *Caused by* stands at the end of *Published from* in **Messaging** and of *Dispatched from* in the **Store**. The header of the inspector has the same height. Aurelia 1 and 2.
- **Validation** no longer says "No errors." before anything was validated. It reads "Not validated yet." without a count, in the tab and in the inspector. **Services** says "No component injects it. Services are not checked." in place of an empty *Used by components*. **i18n** on Aurelia 1 hides the 25 keys of aurelia-i18n behind the chip *Framework*. **Resources** lists each component name once under *Used in*: "counter · 2 instances · 2 rendered". The plugin guide says how a plugin shows new data: register again.
- **Store**: reading the log changes nothing in the page. *Enter* and a double-click on a row only select it; the button *Jump to state* is the only way to set the page's state. *Show in Timeline* shows only when the Timeline has an event near the action. In the **Timeline**, a click that dispatches an action reads "click → dispatch increment". Aurelia 1 and 2.
- **Router**: *History* shows the reason at first sight. It opens with the newest navigation selected, or with the one a guard redirected, *Details* has the free width, and failed navigations are red. Every path starts with a slash, also "/" for the home route. A route without hooks has no Hooks section any more. Aurelia 1 and 2.
- **Components**: the values on the screen follow the page within a second, also where Aurelia observes nothing: plain fields, previews, the rows of open objects and lists, custom attributes and the Computed values Aurelia reads itself. Open rows stay open and a field you edit is left alone. *Refresh components* reads the selected component too. Aurelia 1 and 2, in the panel, the Elements pane and the Sources pane.
- **Components**: a name with a dotted underline is a button. It opens Reactivity at the sentence that says why the view does not follow it. When Aurelia observes nothing of a component, the closed header says so: "Reactivity (1 not observed)". *Computed* starts open and *Dependency injection* closed; a section you opened or closed before keeps its state. Aurelia 1 and 2.
- **Every row with a value has the same buttons** on hover or focus: *Copy* and then *More actions*. New are Copy on *Computed* rows, where Sources and Editor now stand before it and also show only on hover, and on the rows of plugins, and *Log to console* on the payload rows of **Messaging**, **Timeline** and **Store**. A right-click on such a row opens the same menu. The value of a getter without a setter opens like any other object. Aurelia 1 and 2.
- **Profiler**: *Sources* and *Editor* open the method behind a slow click or long frame, "Open slowClick() of app in Sources". *Ranked* says when something longer is not in it: "Not ranked: click → slowClick() 300 ms", and the name opens that activity. An activity shows one time; its longest frame stands in the tooltip. Aurelia 1 and 2.
- **The same action has the same button** in every tab: *Sources*, *Editor* and *Elements* on the rows of a list are icons that show on hover or focus, also in the Errors, Slots and Template sections, **i18n**, **Validation**, **Memory** and **Messaging**. *Select in Components* stands first and its title names the component and the key. A message in **Messaging** has *Log to console*, with *Copy as JSON* and *Exclude this message* in *More actions*. *Save* and *Load* of the **Timeline** are in *More actions* at every width, and its *Show subscribers* reads *Show in Messaging*. Aurelia 1 and 2.
- **The same thing reads the same way** in every tab: durations "300 ms", "2.8 ms" and "<0.1 ms", numbers from 1,000 on "2,025", percent "12 %" and an MB of 1,000,000 bytes, as in Chrome. A repeated problem reads "Fixture warning (2 times)", without `[DEV:aurelia]`, as in the **Timeline**. The root container is "Root container" everywhere, a component stands without angle brackets, also in what *Log to console* prints ("counter.value"), and a slot with content is "filled". Aurelia 1 and 2.
- **Updates** says once what caused the updates below it, with the handler: "12:08:01.926 click → increment()". Each update reads "value in text: 3 → 4", or "value in text: 4" when the old value is not known, and an attribute with text around its value shows the result, `span.title: "Doubled: 2" → "Doubled: 4"`, instead of the template text. The tooltip of the count badge in the tree uses the same order. Agents get the handler and the result too. Aurelia 1 and 2.
- **Log changes to console** and **Pause when it changes** also name the writer behind a binding: "counter.value: 3 → 4 through a binding" and below it "at App.increment (app.ts:101:5)", the line that changed the source. The Change row in the **Timeline** says "Set from" for it too. Aurelia 2.
- **Components** lists the component of an open dialog under its app, with the word "dialog" beside its name, so the picker, the search and Ctrl+K find it; before, a pick inside a dialog selected nothing. In **Plugins**, the name in the Dialogs table selects it. Agents see it too. Aurelia 1 and 2.
- **Hide values**: the text behind a repeated component is also left out when it shows a hidden value that a component around the `repeat` passes down under another name. Aurelia 1 and 2.
- **Components**: a Computed row has the same *More actions* menu and shortcuts as a property row, instead of three icons of its own in the middle of the row. Aurelia 1 and 2.
- **Components**: an `if`, and on Aurelia 2 a `switch`, shows its condition muted behind its name in the tree, whole in the tooltip.
- **Components**: the router's link attributes (`href` and `load`, `route-href` on Aurelia 1) are no longer rows of the tree, where they stood before the app's own components. A search still finds them, and a selected one has its row. The status bar counts only the rows that the tree lists. Aurelia 1 and 2.
- **Components**: a component directly in a `repeat` shows which item it is, muted behind its name: the key of the repeat, else its first short text, as in `user-card John Doe`. The tree search, Ctrl+K and the agent's `aurelia_component_tree` find it, and Hide values applies. Aurelia 1 and 2; the `repeat` of Aurelia 1 has no key.
- **Router** says why a navigation was cancelled, in History and under Navigate: "cancelled: canLoad or canUnload returned false", "cancelled: no route matches" or "redirected to about by a guard"; any other reason reads "cancelled". Aurelia 2; the router of Aurelia 1 gives no reason.
- **Router** History is newest first and has one row for a failure. A selected navigation that failed, was cancelled or was redirected says so in full, and shows no params of another navigation. *Use in Navigate* selects the first parameter, so you type its value. Agents read the same reasons. Aurelia 1 and 2.
- The **inspector** answers where you look. Reactivity without rows lists the state that Aurelia does not observe, with the fix; before, only a tooltip said it. *Computed* stands directly below Properties instead of under Internals, and Evaluate suggests `this.` for getters too. *Turn off* in the Updates heading ends Track updates, and a check mark shows which of *Log changes to console* and *Pause when it changes* is on. Aurelia 1 and 2.
- **Timeline**: a DOM event row is named after its handler, "click → addFromCode()", else after its element, "click button.save"; one whose handler threw reads "click → fail(): handler threw". The filter finds handlers, and the *Handler* line in the details is gone. Aurelia 1 and 2.
- **Validation** and the **Dialogs** view follow the page while they are shown, without Refresh: an error after you leave a field, a form or a dialog that opens or closes. The column *Validated* is gone: with the default trigger of Aurelia 2 it always said "no". Missing in **i18n** says before a recording where the keys missing from the catalog are, and the **Elements** pane shows one notice instead of two for an element outside the app. Aurelia 1 and 2.
- The **Plugins** tab lists only panels and shows only when there is one. **i18n** and **Validation** have their own tabs, so their rows are gone there and in the *Plugins* line of Overview. Aurelia 1 and 2.
- The counts on the chips of **Problems** and the **Timeline** stand in parentheses, as behind section titles: "Errors (2)".
- In the **Reactivity graph** a reason takes a second line instead of being cut, and no arrow runs over the word of another arrow. Aurelia 1 and 2.
- **Measure startup** draws all bars in one colour, keeps its progress line after *Stop* until the page has answered, and reads the component tree only when something changed.
- The *Columns* menu of the **i18n** keys lists *Untranslated in* only in a narrow panel, where that column can show.
- In a narrow **Problems** detail, *Sources* and *Editor* start on the left when they wrap.
- The **inspector** shows only what says something: no Dependency injection section when nothing is injected, no "custom element" behind the name, no Definition rows with "No", "none", 0 or "–". Containerless and shadow DOM stand in Definition only, the repeat flags such as `$even` in the scope chain only, and the Elements and Sources panes show `== $au0` on the title line. Aurelia 1 and 2.
- **Profiler**: a long frame is the first row of the Waterfall, "Long frame · click → slowClick()", and is selected after Stop when nothing took longer; its details name the script. The *Long frames* list under every other row is gone, and an activity counts as long as its longest frame. Aurelia 1 and 2.
- **Profiler**: *Save*, *Load* and *Compare…* are in *More actions* at every width, *Zoom in* and *Zoom out* are icons, and *All activities* is listed only from two activities on. Aurelia 1 and 2.
- **Memory** shows *Where objects are created* only while creations are recorded and with their result; the tooltip of *Record creations* says what it does and costs. Aurelia 1 and 2.
- The **bars** repeat less: no "Aurelia 2" in the panel and Elements toolbars (the Overview heading and Settings have the version), no counts of what the list just shows in Overview, Plugins, Memory, Profiler and Validation, and no status bar where it would be empty. The tooltip of *Framework* in Services and Resources says how many rows it hides, the switch for regular expressions shows only `.*`, and *Not in use* and *Components only* keep their words while there is room. Aurelia 1 and 2.
- After an entry of a *More actions* menu in the **Profiler**, **Timeline** or **Store** ran, the focus is back on its button.
- *Record where actions and messages come from* is on by default, so **Store** actions and **Messaging** messages show the line they came from at once. A choice you made before stays. While it is off, the section is only the button *Record origins*; no stack is taken while the Store is paused. Aurelia 1 and 2.
- **Services**: *Used by* is named *Used by components*, and its tooltip always says that services that inject the service are not listed. Aurelia 1 and 2.
- **Memory**: *Check for leaks* is the first button and *Collect garbage* is in *More actions*. The text for the first run goes once creations are recorded. Aurelia 1 and 2.
- **Messaging**: the name of a message gets the room first and the preview the rest; its tooltip shows the whole name. Aurelia 1 and 2.
- The tooltip of every *Editor* button names the program it opens, such as "Open the component class in JetBrains IDEs (Alt+Shift+O)", and until you save an Editor setting where to change it. Aurelia 1 and 2.
- **Store**: an action that no code of your app dispatched says "a template binding or other framework code" instead of "2 framework frames". Aurelia 1 and 2.
- **Log changes to console** and **Pause when it changes** name the line of your code that wrote the value, "at App.increment (app.ts:101:7)", below the values, as a link to the original file. The Change row in the **Timeline** says "Set from app.ts:101", with *Sources* and *Editor*, and agents read the same place. Aurelia 2; Aurelia 1 and getters report a change when the writer is gone.
- **Reactivity graph**: when the details open, the graph moves so that they do not cover the chain of the box. Aurelia 1 and 2.
- With Windows **high contrast** (forced colours) icons, dots and dividers are visible, and the active tab, pressed buttons and selected rows have an outline.
- **Search** is the first row of the tree or list in every tab and in the inspector: no box, a magnifier in line with the first column, and at the right end, while it has text, the match count, the previous and next arrows and *Clear text*. The count left the status bar.
- **Search** has the same keys everywhere, now also in Store and i18n: Ctrl+F or / to focus it, Esc to clear it, Esc again or ↓ to move to the list. The match is marked in the Timeline, Messaging, Store and i18n lists too.
- *Filter keys* in **i18n** takes a regular expression and has *Untranslated only* beside it. In **Messaging**, *Framework* is at the end of the filter row, as in Services and Resources. In the **Store**, *Find in state* is named *Filter state*, and `@init` leaves a filtered log unless it matches. **Services** hides containers without a match while you filter.
- In **Components**, *Components only*, *Expand all* / *Collapse all* and *Clear counts* stand at the end of the search row, so the tree starts one line higher. *Components only* stays in sight at every width.
- Custom attribute rows in the **Components** tree name the tag they stand on, such as `a[load]`; search still finds them by the attribute name.
- Column headers keep clear space on both sides of the dividers in every table with resizable columns, and start on the same line as the values under them.
- The **Resources** column with the counts is named *In use* instead of *On page*.
- **Updates** name the click, message or navigation that caused each update whenever *Track updates* is on; the Timeline no longer has to record. With a recording the cause links to its row, as before.
- In a narrow **Timeline**, *Save* and *Load* move into *More actions* and no longer lie under the buttons below them. The Timeline hides *Duration* before names get shorter than 12 letters.
- The *Save* and *Load* icons of the Timeline and the Profiler point the way Chrome's do: down to save, up to load.
- The documentation site is the only full user guide; `docs/user-guide.md` keeps the introduction, the install steps and links to every page.
- **Reactivity** rows say when a binding is one-time and later changes do not arrive, show the row's own reason above the groups, list your template's two-way parts under Comes from, and show the current value next to what a getter reads.
- Nested Reactivity steps keep an indent on every level in a narrow Elements pane, and page parts that look the same show their expression on hover.
- **Reactivity** shows a value read through a `repeat` as one line with its path, such as `app · users[1].name`, and names an element of your template as you wrote it, such as `<div class="user-avatar"> text`.

### Fixed

- **Profiler**: *Ranked* counts each moment for one component only, so a parent no longer carries the time of the slow child that rendered inside its update. After Stop the activity that kept the page busy longest is selected, not one that only waited. Aurelia 1 and 2.
- The lines in **Messaging**, **Store**, **Problems**, **Errors** and creations are those of your source file. While the line is not known, the file name stands alone. Aurelia 1 and 2.
- While an iframe is selected, a component link in any tab selects the component of that iframe, not the one of the top page with the same id.
- *Measure startup* pressed for another component while the tree is still being read no longer jumps back to the first one. Aurelia 1 and 2.
- After a page reload Components selects the component picked last in Elements, not the tree row clicked before it, and *Measure startup* measures that component.
- **Profiler**: the second of two quick clicks no longer gets the name of the first one's handler. A long frame and a slow interaction name the handler that ran in their longest script, the activity reads "click → increment() and more", and *Updated* and *Show activity* of a slow interaction look only at what happened from its start on. `aurelia_profiler` uses the same names. Aurelia 1 and 2.
- **Timeline**: the *Time* column is as wide as its time in every code font, so the columns stand under their headers on Linux too.
- A tab bar no longer puts its last view into the *»* menu while there is room for it, as **i18n** did with some fonts.
- Ctrl+K pressed right after a command that opens a tab no longer closes the palette again.

### Removed

- The agent tool `aurelia_timeline_rows`; the new **Agent tools** give the answers of the Timeline.
- The **i18n** and **Validation** rows in the Plugins tab; both have a tab of their own.

## [2.0.0-rc.3] - 2026-12-22

Third release candidate for 2.0.0. Changes since 2.0.0-rc.2.

### Added

**Aurelia panel**

- An **Overview** tab, opened by the Aurelia logo, lists each app on the page by its root, with its version, router, stores, plugins and errors, and a page status list; a first-run hint shows there.
- An **app switcher** scopes Components, Services and Messaging to one app when the frame runs two or more.
- **Run a command** (Ctrl+K, Cmd+K on macOS) goes to any tab, component or setting and shows its shortcut.
- A **status bar** under the tabs holds each tab's counts and its refresh button.
- **i18n** and **Validation** tabs: i18n keys, missing keys with Re-translate page, and the config; validation controllers, fields, rules and errors, linked from the inspector.
- **Columns**: resize and hide the columns of the Timeline, Services, Profiler, Memory, Store, Messaging, Router, Resources and i18n tables, kept per table.
- **Exclude rules** keep chosen events, components and messages out of recording.
- The exact Aurelia version shows in Overview and in the Settings footer when a loaded script URL proves it (a CDN, jspm, pnpm or bun path); bundled apps keep "Aurelia 2". The Plugins tab shows the package version of Dialogs, i18n and Validation the same way, and a plugin can report its own `version`, shown as "reported by the plugin".
- The Settings footer says the extension is an unofficial fork of the original Aurelia DevTools and links to the Aurelia home page and the Aurelia docs; the documentation site header links to the Aurelia home page.

**Components**

- `file:<path>` finds the components of a source file, Find component also matches the class name, and `has:warnings` finds components with recorded warnings, which get a warning badge.

**Inspector** (in the Components tab and the Elements pane)

- **Updates** shows what caused each recent update and its old and new value.
- **Not observed** marks state the view does not follow, and the selected element's own bindings are named and marked.
- Template controller rows show their condition (`if`, `else`, `switch`, `case`), and template controllers and binding kinds read in words.
- **Server HTML** in Definition says whether an app started with `Aurelia.hydrate()` adopted the server markup; such apps are found too.

**Timeline**

- **Caused by** names the event, publish or navigation behind a row, and messages and store actions link to their cause.
- **Save** writes the rows to a file, and a saved file loads read only.
- Each navigation is one row, error rows say where the error was raised, and errors keep their cause chain and the route of a failed navigation.
- i18n locale changes and validation runs record as rows, and **Restore old value** sets a watched property back.
- Track updates writes an **Updates** track and the write time on its outlines.

**Profiler**

- What caused the selected activity, the owner of each hook, and the longest frame of an activity.

**Memory**

- Summary names link to their rows, unchanged rows are muted, and the panel says why the leak check is off.

**Router**

- History keeps one row per navigation, and Config lists only what differs from the router defaults.

**Store**

- Where an action came from shows above the state tree.

**Messaging**

- **Preserve log** keeps the log across a reload, and Received by rows link the owner and subscribe site.

**Services**

- **Used by** lists the components that use the selected registration, names registered in more than one container are marked, and services injected with `resolve()` are found.

**Resources**

- **Called by** lists the bindings that called a value converter while the Timeline records.

**Sources pane**

- At a pause, the pane shows the component the paused code belongs to and which component called a paused value converter.

**Elements pane**

- Find component matches class names and says when nothing matches.

**Agent tools** (experimental)

- AI agents that drive Chrome DevTools can read the app, its issues, the Timeline and the Profiler, and set one component property; hidden values stay hidden.

### Changed

- The README, the user guide and the documentation site say that the project is an unofficial fork of the original Aurelia DevTools by the Aurelia team, that it has no relationship with the Aurelia team or its products, and that the Aurelia name, logo, designs and other Aurelia marks belong to their rights holders. The extension's author in Chrome now reads "Unofficial - Original by Aurelia Team".
- Chrome 151 or newer is required.
- Thin lines group the tabs: Overview; Components, Services and Resources; Timeline, Messaging, Profiler and Memory; Router, Store, i18n and Validation; Plugins. The Router and Store tabs show only when the page has a router or a store, and the panel opens on Overview the first time.
- The Plugins tab links i18n and Validation to their own tabs.
- Dependency injection follows Properties with one line per injected service.
- Every tab uses one chip style and one filter field; detail panes have one toolbar row with More actions, and facts read as a plain list without empty or repeated rows.
- Labels, counts and verbs are written the same way everywhere, and row counts are written in words.
- Hook and stack frame glyphs show on hover or focus only.
- Settings are grouped by what they change.
- The Profiler's stacked list starts 3 rows high in a narrow panel and can be dragged taller.

### Fixed

- The shortcuts of the Router, Timeline, Profiler and Memory tabs and the inspector, and Ctrl+F in Components, Services and Resources, no longer also reach DevTools.
- The panel reads detection as soon as an app starts and waits for a pending inspector install before it answers.
- Error and warning counts are read again when the panel is shown.
- Messaging and the Elements pane read again when data arrives during a read instead of dropping it.
- A dependency is answered from the created singleton, not an uncreated nearer one.
- The Aurelia 1 app root is found for elements of its view, and the Aurelia 1 root container is named Root.
- The page-load row of the Timeline closes once the page has loaded.
- The page's own `Error.stackTraceLimit` is restored when its `prepareStackTrace` throws.
- A second Record, Ctrl+E or Reload and profile while the Profiler is still starting no longer starts a second recording.
- The documentation site header stays on one row on phone widths.

### Removed

- The Chrome 128 gate for the Performance panel track (Chrome 151 is now required).

## [2.0.0-rc.2] - 2026-12-17

Second release candidate for 2.0.0. Changes since 2.0.0-rc.1.

### Added

**Aurelia panel**

- A **Resources** tab after Services lists the custom elements, attributes, value converters and binding behaviors the app registered, with Open in sources and Open in editor for their class, and **Used in** lists the rendered components whose templates use the selected resource.
- Apps in iframes show as frame rows in the Components tree, under the component that renders the iframe; the other tabs follow the frame of the selected component ("App in <frame>").
- The notice "The page runs an older inspector. Reload the page." when the page still runs the inspector of an earlier extension version.
- / focuses the find or filter field of the shown tab.
- Lists that match nothing say so (`No actions match "q".`) and offer **Clear filter** in Store, Resources, Messaging and Services.

**Components**

- **Star** marks a component on this site; starred rows get a ★ and `is:starred` finds them.
- Search words in Find component: `is:starred`, `is:activating`, `is:cached`, `has:errors`, `is:updated`, and `sort:updates` lists the most updated rows first.
- Rows show the tag the template wrote, with the registered name after it: `person-card (user-card)`.
- The count next to the search box names components and attributes apart: "19 components · 28 attributes".
- **Settings > Components tree > Hide components whose name matches** hides rows by a regular expression.
- **Settings > Components tree > Show hidden (cached) components** lists what an `if`, `switch` case or `promise` branch keeps while hidden, as muted read-only rows marked `cached`.
- **Force a branch**: select an `if`, `switch` or `promise` row to show a chosen branch, with Restore and a **forced** badge in the tree (Aurelia 1: `if` only).
- Alt+Enter opens a route row in the Router tree like the other trees.

**Inspector** (in the Components tab and the Elements pane)

- Open in sources and Open in editor for computed getters, watch callbacks, listener methods and the component's HTML template (**Open template in sources**, **Open template in editor**).
- Lifecycle hooks lists the router hooks the view-model implements, marked "(router)", and the `@lifecycleHooks` classes that run each hook.
- A getter with a setter shows an editable value row in Computed; `@observable` fields are listed under Properties.
- Map entries and Set items can be added, edited and deleted, and open Maps and Sets follow changes once a second.
- Dates are edited in a date and time field.
- Typed arrays, ArrayBuffers, Temporal values, WeakMap, WeakSet, WeakRef and Promise values read as their type and contents; large typed arrays open in groups.
- A value that is a DOM element outlines it on hover and has Reveal in Elements.
- Log changes to console and Pause when it changes work on nested rows and computed getters, and say when a parent on the path was replaced.
- Filter properties also matches shown values and loaded children.
- Dependency injection says where each dependency comes from (**from <owner> · <lifetime>**), and the dependency's name links to Services.
- Projected content says which component's template declared it ("Declared in app").
- Evaluate completes members after `this.` and lists them with Ctrl+Space.
- Scope chain for an element selected in Elements starts at the repeat or with item that holds it; on Aurelia 1 it lists `repeat.for` and `with.bind` frames.
- Reactivity follows bindings inside `if`, `repeat` and `with` views, also for properties read only there.
- Open plugin sections refresh when the component's properties change.

**Timeline**

- While recording, Events rows show how long their handler took and navigations how long they took, in a **Duration** column, with a filter for rows of 20 ms or more.
- Log changes to console adds a Change row for each logged change.
- Layer chips count only the rows that match the filter.

**Profiler**

- Drag across the ruler to zoom to a range.
- A hook row lists the requests it waits for ("waits for GET /users/1.json"), and a request's bar shows its body read.
- **Long frames** lists the long animation frames of the selected activity with their longest script.
- The detail of an update lists its ten longest bindings.
- Reload and profile records the start of an Aurelia 1 app, its router hooks included.

**Memory**

- **Record creations** samples where the app creates components, views, bindings and subscriptions, and draws the stacks as a flame graph with Open in sources and Open in editor; framework-only stacks read as one Framework cell that names the creator.

**Router**

- Check match tests the rest of an Aurelia 2 path in the open child route.
- Aurelia 1 routes link to their component, and Aurelia 1 navigations show what triggered them.

**Store**

- **Pin in log** shows one state path's value on each log row.
- **Keep on reload** keeps the log across a page reload.
- **Copy as test** copies a test body for the selected action.
- Long action logs stay fast; action times show milliseconds like the other tabs.

**Messaging**

- Event aggregators in component containers get their own group in Subscribers, and **Publish on** picks the aggregator a message goes through.
- Aurelia 1 signal listeners name their owner and kind.
- Long message logs stay fast.

**Plugins**

- Plugin values can be edited in the Plugins tab and the inspector, and plugins can add Timeline rows, shown behind a **Plugins** chip.
- **Close dialog** in the Dialogs panel and **Watch missing keys** in the i18n panel.
- A plugin row's hint shows as its hover text.

**Resources**

- Aurelia 1 custom attribute aliases.

**Services**

- Aurelia 1 classes without `@inject` list their dependencies from `design:paramtypes`.

**Sources pane**

- An **Aurelia** pane in the Sources sidebar shows the last selected component, read only, at each pause.

**Elements pane**

- Owner, child, Declared in, Data flow and Scope chain links show the target in the pane and, while Follow selection is on, select its host element in Elements.

**Settings and other places**

- **Hide values of keys matching** (General) writes values of secret-like keys as `"[hidden]"` in Store Export, Copy as test and Copy as JSON.
- **Outline updates on the page** under Track updates; the outline also shows how many updates it covers.
- The project root is kept per site, and the Project root field shows the folder your dev server reports while none is saved.
- Show Aurelia in the Performance panel writes requests on the Requests track.
- Readable view-models in the Console through Chrome's custom formatters.
- Open in sources and Open in editor read index source maps, `SourceMap` headers and inline scripts.

### Changed

- Only `http://localhost` and `http://127.0.0.1` are host permissions; other sites and files are optional and never requested.
- No extension page is exposed to web pages.
- The Elements pane no longer offers Reveal in Elements and the Sources pane no longer offers Open in sources.
- Selecting a component no longer runs its getters: a getter with a setter shows `(…)` until you click it unless Aurelia already runs it, and a getter without a setter shows no value.
- Track updates outlines components only when Outline updates on the page is on (off by default).
- Every action button has one look with an icon and a short label, and actions have one name everywhere: Open in sources, Open in editor, Reveal in Elements.
- In narrow panes the inspector header moves its actions into More actions, and long property names give way before the value.
- Evaluate keeps the typed expression when you select another component and clears the result; its history is cleared for a page of another origin.
- The Definition row Dependencies is now **Registered resources**.
- The Profiler's Ranked list labels its own time apart from the activation's own time.
- An error row's Docs link is offered only for Aurelia docs.
- Services lists a component container only when it has an app registration.

### Fixed

- Closing DevTools ends Timeline recording, every watch, the picker and the highlight, and frees the values it held.
- Looking up a service by name no longer creates it.
- The app's event handler runs when the Timeline fails to record the event.
- Publishing a large object graph no longer slows the app while DevTools records.
- App objects with `from` and `to` fields show their properties instead of reading as bindings.
- A bigint or symbol field no longer empties the inspector, and NaN and Infinity no longer read as null; function values show their name instead of `{}`.
- Closing a value field without changes writes nothing, so a null no longer turns into the text "null".
- A value that changes type while shown gets the right row, and typed text survives a re-read.
- The inspector shows the last component chosen after fast tree clicks, and `$au0` to `$au4` follow the click order.
- The tree selection follows a component picked in Elements after a row was chosen.
- The Components tab is no longer empty when it opens before the page answers.
- A component whose activation throws gets a row in the tree.
- Errors are no longer listed twice, and errors pushed while the list loads are kept.
- A long Timeline keeps its place when rows arrive, and a burst of events no longer drops rows.
- The Timeline is no longer empty after a reload on Aurelia 1.
- Track updates counts plain `repeat` rows added on Aurelia 1, and bindings in a swapped `promise` branch.
- Reload and profile no longer stops at once or shows Recording forever, and Record while recording keeps the recording.
- A second snapshot no longer leaves the first at "Measuring…".
- The Router tree no longer names a parent route `reports/*$$residue`, and says "This page has no router." instead of cancelled.
- Use in Navigate puts the parent paths in front of a child route, also on Aurelia 1.
- The Router tab forgets the previous app's route, Navigate text and history on a page of another origin.
- The Store tab keeps the chosen store across a reload and falls back to the default store when it is gone.
- Find in state shows once a fetched state arrives, and "N actions not recorded" counts only actions the store missed.
- The Messaging log no longer stops updating after a message published while it was not streaming.
- The Elements pane search stays closed after Escape and Enter picks from the typed text.
- The repeat item and with values show for an element selected in Elements, also on Aurelia 1; an Aurelia 1 component that inherits its context no longer reads as a with view.
- Aurelia 1 bindables are no longer listed under Computed, and Properties no longer lists a `bindings` row.
- A container that registers a local element is named after its owner component.
- Services keeps its State rows open across reads, reads the containers again while the list is empty, and disables Sources and Editor for a registration without a class.
- Open in editor: the Open with select shows the stored editor, VS Code and Zed links no longer leave an empty tab, WebStorm 2026.3 without a file service gets a `jetbrains://` link, component classes are found on a Vite dev server after a reload, and the dev server folder is read again after a reload.
- Open in editor no longer opens the wrong file when two classes share the same function text.
- An HTML page served in place of a script, an odd source map or a broken map reference no longer breaks Open in sources and Open in editor.
- App code under a path such as `/aurelia-admin/` is no longer skipped as framework frames, and `jspm_packages` frames count as framework code.
- The picker keeps its clicks from the page, so a dropdown stays open while you pick inside it, and the wheel scrolls the element under the pointer.
- Escape in a value field or a More actions menu no longer opens the DevTools drawer; the header More actions menu works with the keyboard.
- Focus stays on the row after a keyboard edit, and the selected values are read again after a write.
- Object rows stay expandable after returning to the panel, and a value no longer opens on a row a refresh replaced.
- A component watch shared by the panel and the Elements pane stays until both let go.
- Reactivity and the tree reload on busy apps.
- An app that stops is no longer kept in memory by the extension, and long sessions no longer grow memory for navigations, message names and component parents.
- Searching a large component tree stays fast.
- Alt shortcuts leave the key to a focused text field, so Option+letter types on a Mac.
- Detections from other tabs no longer mark the inspected page.
- A plugin action error goes away when another plugin result is shown.
- A failed Reveal in Elements shows its reason in the Timeline detail, and an Open in editor hand-over without an answer shows its message under the header.
- Dark theme muted and pinned text reach 4.5:1 contrast.

### Removed

- The Frame select; iframe apps are frame rows in the Components tree.
- The Open in Aurelia panel bar in the Elements pane, which could not switch DevTools panels; `inspectAurelia($0)` still opens the panel.
- The Resources chip in Services; the Resources tab replaces it.

## [2.0.0-rc.1] - 2026-12-08

Release candidate for 2.0.0. Everything since 1.2.0 is in this release.

### Added

**Aurelia panel**

- A top-level **Aurelia** panel in DevTools with nine tabs: Components, Timeline, Profiler, Memory, Router, Services, Store, Messaging and Plugins. A tab shows only when the page can use it; tabs that do not fit move into a More tabs menu.
- Alt+[ and Alt+] switch tabs (Alt+Ü and Alt++ on a German keyboard), ? lists every shortcut, and Ctrl+L clears the recording of the shown tab.
- A Frame select for Aurelia apps in iframes, same-origin and cross-origin.
- Notices that say whether an app was found, whether the page loaded before the extension, whether the app opted out, or that the extension was reloaded, and what to do next. Detection runs again after every navigation.

**Components**

- The component tree is built from Aurelia's controllers: custom attributes, template controllers, components with no host element and shadow DOM components included, with badges in words ("no host element", "shadow DOM", "2 items"). Large trees stay fast.
- Find component steps through matches with Enter; Settings > Components tree hides rows by kind; Expand all, Collapse all and Components only.
- Hovering or focusing a row outlines the component on the page; the picker selects a component by clicking it on the page; Reveal in Elements on double click.
- The selection comes back after a page reload ("Finding user-card on the reloaded page…"), or its nearest parent is selected.
- Components that are still activating are marked in the tree and the inspector, and **Still activating** shows only them.
- Errors mark the component that threw them in the tree and the inspector.

**Inspector** (in the Components tab and the Elements pane)

- Live values: the inspector updates while the app runs, with no Refresh.
- Inline editing of nested values, adding and deleting items, null and undefined rows included; dates, patterns, URLs and errors read as text, and big arrays, maps and sets open in groups of 100.
- Filter properties by name; each row has Copy and a More actions menu with Log to console, Log changes to console and Pause when it changes.
- New sections: Definition, Reactivity (Comes from, Reacts here, Goes to, with a graph view), Updates (the last 20 updates with what changed), Scope chain under Internals, and the DI section with lifetime and where each dependency comes from.
- Open in Sources and Open in editor for the component class and its lifecycle hooks, using source maps to open the original file.
- Select parent, Show in Services, Show in Router and links between route, slots and containers.
- Evaluate runs an expression against the component and can log the result to the console.

**Timeline**

- One app-wide recording of DOM events, messages, lifecycle activation, navigations, store actions, errors and warnings, in layers you turn on and off (keys 1 to 5), newest on top.
- Filter events (with a Regex toggle), Reload and record from the page start, and stack frames that open in Sources or the editor.
- Navigation rows name the path and the routed component ("Navigated to /users/1"); rows link to the Router, Store, Messaging and Profiler tabs.

**Profiler**

- Record how long components take to activate, deactivate and update, as Activities with a Waterfall and a Ranked list by component or type; Ctrl+wheel zooms the waterfall.
- Requests (fetch, XHR and the Aurelia HTTP client) and Waiting time are shown apart from Own time.
- Slow interactions with their phases and the longest script.
- Reload and profile records the app's start; Save and Load profile files, open a saved profile on any page, and Compare two profiles step by step.

**Memory**

- Take snapshot counts components, bindings, DOM nodes and listeners, and shows the Change between snapshots by component name, with page memory where Chrome measures it.
- Check for leaks lists removed components that are still in memory after garbage collection, with the reason Aurelia keeps them where the extension can see it.

**Router**

- The current route, the route tree with search, each route's config and hooks, the navigation history and redirects.
- Navigate to a path, and Check match to test a path without navigating.

**Services**

- DI containers and their registrations, with each registration's lifetime, state (created or not created yet) and alias or array targets; Open in Sources or the editor for the class.

**Store**

- The action log, the state paths each action changed, the state diff and time travel for `@aurelia/state` on Aurelia 2 and `aurelia-store` on Aurelia 1.
- Dispatch actions, edit the current state, Find in state, Export and Import a state, Pause and Resume recording; each store keeps at most 8 MB of states and drops the oldest first.
- Record where actions and messages come from shows the line that dispatched or published them.

**Messaging**

- A live message log for the event aggregator and binding signals, Publish a message with a JSON payload, and Subscribers per channel, message type and signal.

**Plugins**

- Panels for i18n, Dialogs and Validation, and panels and inspector sections added by your own app through the Plugin API.

**Elements pane**

- A quick inspector in the Elements panel for the selected element, with the picker, search, Follow selection and an Open in Aurelia panel link.

**Settings and other places**

- A settings page in both surfaces: Components tree rows, Track updates (outline and count components when their bindings update), Show Aurelia in the Performance panel (Chrome 128+), Record where actions and messages come from, and Open in editor for WebStorm and the other JetBrains IDEs, VS Code, Zed or a custom URL, with your project folder.
- Open DevTools links in your editor: links in Console messages, stack traces, Network initiators and Performance call frames open in your editor.
- Console references: the last five selected components as `$au0` to `$au4`, Log to console (Alt+L) and `inspectAurelia($0)`.
- Aurelia 1: every tab works on Aurelia 1 apps, including the Profiler, Memory and Check for leaks, the Router with its hooks, the Store with `aurelia-store`, Messaging, Plugins and Track updates. The few differences are listed in the user guide.

### Changed

- The extension is named **AureliaDevTools** and needs Chrome 111 or newer.
- The Elements pane is now a quick inspector; the component tree, Timeline and the other tools moved to the Aurelia panel.
- The extension follows the DevTools light or dark theme, also when it changes while DevTools is open.
- Every action has one name across tabs, controls carry visible words instead of icons alone, and every tooltip says what a control does.
- On pages without Aurelia the extension stands down three seconds after load.
- The privacy policy says what the extension reads and where it connects.

### Fixed

- The component tree reloads after the page navigates, also on Aurelia 1 route changes.
- A custom element is no longer listed as its own custom attribute, and every template binding names its target.
- Read-only values keep their full text in the tooltip.
- Aurelia 1 binding modes and computed properties are read correctly.

### Removed

- The `activeTab` permission: the extension declares only its host permissions.
- The Timeline section in the Elements pane; the Timeline tab replaces it.

## [1.2.0]

Last release before the rewrite to the Aurelia panel: an Aurelia sidebar pane in the Elements panel with the component tree, the property inspector and Evaluate for Aurelia 1 and 2.
