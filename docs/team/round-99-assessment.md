# Two user wishes: Find in the reactivity graph, watches on service values

I read HEAD `37dfc5ad` (round 98 points 0 to 3 are committed) and changed nothing in the repo. Line numbers are at `1c7b1df6` unless marked HEAD. Byte counts marked "measured" come from scratch builds. My build script gives 259,976 for `1c7b1df6`, the documented number. The hook prototype was only built, never run or type-checked.

## Short answer

| | Graph: Find | Services: watch |
|---|---|---|
| Buildable | yes | yes, reusing the component watch |
| `hook.js` | 0 | **+505, measured** (258,229 → 258,734; **1,266 left**) |
| Other hook files | 0 | 0; agents about +25 in `hook-plugins.js` and +45 in `hook.js` (estimate) |
| Effort | M | M, upper end |
| When | last items of round 98, after point 21, before the one QA | the same; first to move to round 99 if time runs short |

**One plain warning about services.** A watch works only on a value that Aurelia already observes: it is `@observable`, or a template or an observed getter reads it. A field that only service code uses has no observer. The menu items would be missing on exactly those rows. Component rows have the same rule today ("The hook SHALL NOT create observers", property-watch spec). See question 1.

---

## 1. Find in the graph

**Question it answers:** "Where is `discount` in this picture, and what hangs on it?" Example: an order form with 40 properties, about 100 boxes.

**Today**
1. Open the graph.
2. Read through "Show: Whole component / Chain of …". It lists only properties and getters, not page parts, parent sources or child properties.
3. Pick one. The view changes to that chain and the whole picture is gone. Otherwise drag and read.

**Ctrl+F does nothing useful there today.** The shortcut goes to the tab's search row behind the modal dialog and swallows the key (`search-row.ts:28-39`; the dialog has no `data-find`). Read in code, not driven.

**Find and step, not filter.** The project rule is "Find … steps, Filter … hides" (`design-constraints.md:134`). Hiding boxes would cut arrows and give a false picture. A new layout per letter would move everything.

### Smallest complete version
- **Where:** the shared `search-row`, on its own line under the graph's bar. The rule says no search field in a toolbar (`design-constraints.md:135`). It belongs in the big dialog only. There is no small graph: the inspector shows rows, and the Elements and Sources panes have no graph.
- **Words:** placeholder "Find in graph". Count "2 matches", then "1 of 2", or "No matches", as in Components and Router (`router-tab.ts:604`). Buttons "Previous match", "Next match", "Clear text". No regular expression switch, as in Find route.
- **When visible:**
  - By itself only above 20 drawn boxes. `counter` has 12, `user-card` 14, `app` 47.
  - Below that it is hidden, but Ctrl+F or / opens it. `beforeFind` in `search-row` was made for this.
  - A small graph that opened it hides it again on Escape in the empty field.
- **Keys:**
  - Enter and Shift+Enter step.
  - Down goes to the current match in the graph.
  - Escape clears; in an empty field it goes back to the graph; from there it closes the graph.
- **Searches:** the full name of a box and its binding text. Not values: they change while you type, and a hidden value must not be findable.
- **A step:**
  - Selects the box and moves it into view at the same zoom. The existing code lights its chain and dims the rest.
  - The focus stays in the field. The details do not open; if they are open they follow.
- **Look:** matching boxes get the background of `mark`, never magenta, because magenta means selected. A match is never dimmed.
  - Two matches: both marked, the current one with its chain lit.
  - 40 properties: "cust" marks perhaps 6 boxes and nothing moves until Enter.
- **Chain view:** searches only the drawn chain. "and n more" is never a match.
- **Above 300 boxes** nothing is drawn, so it searches all names. Enter opens the chain that holds the match; `go()` does this already (`reactivity-graph.ts:242-251`). This is where Find helps most.
- **Refresh:** marks and position stay when values or boxes change. `redrawn()` overwrites the `class` attribute (`graph-canvas.ts:41`), so marks must be set again after each draw.
- **Stays out:** hiding boxes, search in values, Log and Pause inside the graph ("Show row" leads there), remembering the text.

### Judging it
There is **no real large graph** to look at. The largest fixture is `app` with 47 boxes in 21 pieces. The e2e makes 150 and 300 boxes from fake names such as `field7` (`e2e/tests/reactivity-graph-devtools.spec.ts:280`). That is good for speed, not for the eye.

Needed first: one component `order-form` with 40 properties and merging getters, in both test apps. It gets its own page, not the start page, or many counts in other specs change.

- **Risks:** Escape has three meanings in one dialog; 26 px less height when docked below.
- **Tests:** unit for matching, stepping, refresh, the 20 and 300 limits and hidden values. One e2e in real DevTools for Ctrl+F, Enter and Escape on both apps. Screenshots of `order-form` in both themes, full and docked below.
- **Agents:** nothing needed; they read the same data as JSON through the area `reactivity`.

---

## 2. Watching values of services

**Question it answers:** "Who logs the user out?" Example: `SessionStore.user` turns null at some moment.

**Today**
- *A component injects the service:* go to the component, expand its `session` field, open the menu of `user`. **This works already**, because a nested path may go through a class instance (`property-watch.ts:45-75`). But the watch ends with that component.
- *Nobody injects it:* edit the code, add a setter with `debugger`, reload. The Services tab offers only "Log to console", which shows one moment.

### Where
- **Services tab, section State:** same row, same menu, same words: "Log changes to console" (W), "Pause when it changes" (B), badges "logs changes" and "pauses on change". Right-click comes with round 98 point 7.
- **Dependency injection of a component: no change.** Its rows hold only the name and facts of a service, no values (`inspector-view.html:194-210`). There is nothing to watch there. The service name already links to Services, and the injected field stands under Properties.

### Can it be reused?
Yes, by addressing the target differently. The watch needs an object with a name, a view-model and "still active".
- A service gets the id `service#<container>#<name>`. The hook already uses this text for the debug ids of the state (`install.ts:708`).
- Subscribing, log line, pause and nested paths stay the same code.

Three things must change too; the 505 bytes include all of them:
1. **One value, one watch.** Watches are kept per component today. The same service value watched from two components gives two listeners and two lines, and switching it off in the second row does nothing (`property-watch.ts:134`, `161`). Seen in code. Services would make this common, so the watch must belong to the object.
2. **An edit in Services must not pause.** `setServiceProperty` (`services.ts:369`) does not mark its write as our own. With Pause on, DevTools would stop in its own call.
3. **The Timeline row** of a changed service value must not claim to be a component.

One UI gap: `keepProperties` (`property-list.ts:887`) does not copy the watch fields. Without a fix, badges in Services go stale at the read every 2 seconds.

### Behaviour

| Case | Result |
|---|---|
| Who wrote it | Same as a component: Aurelia 2 shows the source line and "through a binding". Aurelia 1 shows none and pauses after the writer has left the stack |
| Transient, factory, alias, array | No State section, so no watch |
| Not created yet | No State. Never created just to watch it |
| Several containers | One watch per container. Both lines read `SessionStore.user:`, as two counters do today |
| Getter | Only when Aurelia observes it; no source line |
| Private fields | `#x` cannot be read by the page hook, never shown. TypeScript `private` is a normal row |
| Nested, `user.name` | Works when observed. Replacing `user` ends the watch with "Stopped the watch on user.name: user was replaced." |
| Arrays, Maps, Sets | Reports a new array, not `push`. Rows inside have no watch |
| Frozen object | No observer, so no watch |
| Instance replaced in the container | The new one is not watched; the row shows no badge |
| Another service or tab selected | The watch stays on |
| Component that owns the container goes | The watch ends and its listener is removed |
| Page reload | Set again when the service exists within 5 seconds (`RESTORE_MS`); a service created later needs a new click. Work in `watch-keeper.ts`, no hook bytes |
| DevTools closed | All watches end (`install.ts:540`) |

**Seeing and ending watches:** the badge on the row and "N watched" in the State header, as in the inspector. The Console line names the service, so it leads back. No overview list; components have none either.

**Hide values:** the same rule as for components. The Console line gets the real value (`property-watch.ts:90`), because objects must stay expandable. Announcements name the field, never its value.

**Agents:** they can already watch `aui-3.session.user` through a component. Direct `service#root:0#SessionStore.user` fits. Build it last and drop it first.

- **Risks:** a pause freezes the page and must be tested in real DevTools. A listener that stays would keep a container alive.
- **Tests:** unit for each table row and the listener count before and after. e2e in real DevTools on both apps for the log line, link, pause, edit without a pause and reload. The leak check with a watched container service.
- **Stays out:** editing nested values in Services, a list of all watches, watching before creation.

---

## Where it fits

**Join round 98 as items 22 (Find) and 23 (Services), after 21 and before QA.**
- **Room:** points 0 to 3 are done and cost less than planned. 1,771 bytes are free, and only a few more are planned (point 12).
- **QA:** the user named QA as the slow part. A round 99 only for these two would need a second full QA.
- **No collision when last:** point 7 changes `property-list`; points 12 and 14 to 19 touch Services, list keys, shortcuts and words. Building earlier would mean doing it twice.
- **It does add time:** two M items and their checks in the QA. If 1 to 21 run late, both move whole to the start of round 99, Services first.

**Found on the way, not verified by running:** an edit of a *nested* component value does not mark its write as our own either (`property-path.ts:83-94`). With Pause on, it would stop in our own code. Fix it with item 23.

---

## Acceptance criteria

**`find-in-reactivity-graph`** (capability `reactivity-graph`)
1. With more than 20 drawn boxes the row "Find in graph" shows under the bar. With 20 or fewer it shows only after Ctrl+F, Cmd+F or /.
2. With the graph open these keys never reach the tab behind it.
3. Typing marks every drawn box whose name or binding holds the text, ignoring case. No box moves, no layout runs, no value is searched.
4. Enter and Shift+Enter step in the order of the boxes and wrap. The count reads "1 of 2", the box is selected and in view, the zoom stays, the focus stays in the field.
5. A step does not open the details; open details show the match.
6. A marked box is never dimmed. The mark is not the accent colour and is visible in forced colours.
7. Escape clears the text; in the empty field it focuses the graph; in the graph it closes it.
8. Above 300 boxes the search covers all boxes, and Enter opens a chain that holds the match.
9. A refresh keeps text, marks, current match and position. When the current match is gone, the count falls back to "n matches".
10. "and n more" is never a match.
11. Both test apps have `order-form` with 40 properties on its own page, and QA judges it in both themes, full and docked below.

**`watch-service-values`** (`property-watch-and-break`, `services-tab`, `service-registry-inspection`)
1. An observed State row, also a nested one, offers "Log changes to console" (W) and "Pause when it changes" (B) on both Aurelia versions.
2. A row that is not observed offers neither, W and B do nothing, and its tooltip says why. Nothing on the service is changed.
3. One change gives one line `SessionStore.user: <old> → <new>`, on Aurelia 2 with the known source line.
4. One value has one listener, whichever rows switch it on. Every row of that value shows the same badge and can end it.
5. An edit in the panel, top level or nested, logs and never pauses.
6. The watch stays when another service, container or tab is selected; the badge is right after every read. The State header says "N watched" and nothing at zero.
7. Turning it off, removing the owning component or closing DevTools brings the listener count back to its value before the watch.
8. No watch creates a service.
9. After a reload the watch is set again when the same service exists within 5 seconds; otherwise it is dropped.
10. The Timeline row names the service and offers no component.
11. `hook.js` stays under 260,000 and `hook-plugins.js` under 20,000 bytes.

---

## Questions for the user

1. **May a watch start observing a service field that Aurelia does not observe yet?** It would use Aurelia's own observer, as a template does. That would answer "who changes this internal field?". But it turns the field into a getter and setter in the page and stays so after the watch ends, and it breaks today's rule that the hook never creates observers. Cost about 150 to 250 bytes (estimate).
   **Default: no.** The row says why, and we see how often it is missed.
2. **Add both to round 98 before its QA?**
   **Default: yes, as the last two items**, and whole to round 99 if the round runs late.