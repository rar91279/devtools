# Aurelia DevTools, consistency audit of the interface

27 December 2026, build 1c7b1df6. Nothing in the repository was changed.

**How it was done.** Three agents worked separately: one listed all 509 controls and other elements that react to clicks or keys, one measured the running extension, one collected about 2,700 strings. They reported 20 deviations each. I checked the main ones in the code and in eight screenshots, merged them into 12 groups and dropped what has a good reason or contradicts an earlier decision.

**Effort:** S is a small change, M a medium one. **None of the groups needs room in `hook.js`.**

## 1. The result

1. The base is consistent: search rows, section headers, tree and list rows, text buttons, the status bar and split handles have the same height everywhere, and apart from a menu shadow no colour is hard-coded outside the token file.
2. The differences are in the parts each tab built for itself: the head of the detail pane, list tables, keys and messages.
3. The worst one for daily work is the keyboard: every tree opens with →, but a value does not, and the keys for Sources and Editor work only in some tabs.
4. The worst one for the eye is the detail head: the same place has about seven forms.
5. Some style rules never take effect, because a later general rule wins. That is why a few places look different from what their own code says.

## 2. The 12 groups, best value first

### 1. Every list and value works with the same keys

- **Effort:** M
- **Values:** → and ← do nothing on a value row; an object opens only with the mouse. In trees they open and close. (`property-list.ts:496`)
- **Enter to the details, Esc back:** works in Timeline, Problems, Services and Resources. Missing in Messaging, Store, Router, i18n, Validation, Plugins and Profiler.
- **Router History:** arrows only move the focus, Enter selects. In every other list the arrows select.
- **PgUp and PgDn:** work in Timeline and Store, not in Messages.
- **↓ on "More actions"** opens the menu on value rows, not in the component header or other menus.
- **"Clear filter"** leaves the cursor in the search field in five places and loses it in five others.
- **Change:** one shared key handler for lists, and → ← on value rows. Enter opens a value that cannot be edited.
- This also gives Enter in the Store a meaning, once it no longer jumps (point 8 of the grill round).

### 2. The same shortcut for the same button

- **Effort:** M
- **Sources (Alt+O):** only in Components, Router and Subscribers. **Editor (Alt+Shift+O):** only in Components.
- **Select in Components:** Alt+C in Router and Messaging, Alt+Enter in Timeline and Problems, nothing in Profiler and Validation.
- **Clear (Ctrl+L):** missing in Router History, i18n and Problems. In the Store it works only while the focus is inside the tab.
- **Record (Ctrl+E):** missing in i18n.
- **While typing:** the inspector ignores its Alt keys in text fields, Router and Messaging do not. On a Mac, Alt+C in the Router probably fails, because it compares the typed character. Not tried on a Mac.
- **Change:** a key presses the visible button of the current details, in every tab. The guide's table follows. It also lacks keys that already exist: F2, Shift+F10, `+` `-` `0`, and Shift+click on a stack frame.

### 3. One head for all detail panes

- **Effort:** M
- **Services, Resources, Messaging, Router, Store:** grey bar, name 4 px from the edge, normal weight. (`messaging.png`)
- **Timeline, Problems:** white, 46 px high, name at 12 px in bold, and a second bar below. (`timeline.png`)
- **i18n, Validation:** no bar and no line. Their sections are also 8 px further right than everywhere else. (`i18n.png`)
- **Components:** the name stands 3 px higher than the buttons beside it. (`v2-components-internals.png`)
- **"Caused by":** in three places. In Messaging it hangs between two sections, directly under a line.
- **Change:** one form: grey bar of 26 px, name in bold at 8 px, buttons at the right end. "Caused by" moves into the section it belongs to. Timeline and Problems keep their second text line, but on the same edge.

### 4. The same buttons on every row

- **Effort:** S. Belongs to point 10 of the grill round.
- **Sources, Editor and Elements on rows:** on hover for hooks and stack frames, always visible for hook classes, watches, template bindings, slots, receivers, i18n and validation, and with words in Errors and in the leak check.
- **Log to console:** in "…" for values and components, a visible button in Subscribers.
- **Validation** calls it "Show" where all others say "Elements".
- **Timeline** says "Show subscribers" where all others name the tab: "Show in Messaging".
- **Select in Components** stands before the other buttons in four tabs and after them in two, with five different tooltips.
- **Change:** icons on hover or focus at the right end, one place for each action, tooltip `Select X in Components (key)`.

### 5. All lists look like the same list

- **Effort:** M
- **Tables in i18n, Validation and Memory:** rows of 19 to 22 px instead of 20, white header instead of grey, darker lines in Memory. (`memory.png`)
- **Profiler:** no hover colour, a hand cursor, a blue focus ring instead of ours. Durations do not stand in one column, because "302 ms frame" follows some of them. (`profiler-w.png`)
- **Text one pixel off the line** wherever code and normal font meet: Timeline, Problems, Services, and the colon in every value row.
- **Numbers:** left in Resources, Store and Validation, right in all others.
- **Header:** in the Timeline three of five labels are in the code font.
- **Change:** one shared rule for list tables, one for the text line. Numbers and their headers stand right.

### 6. Switches and counts

- **Effort:** S
- **A switched-on chip is grey,** every other switched-on button is pink. In Services both stand side by side. Chips also show no hover. (`toggles.png`)
- **Counts:** "Errors (1)" in Timeline and Problems, "Components 3" without parentheses in Memory, which also shows "Subscriptions 0". "Received by" has no count.
- **Counts without a word:** a bare "1" in Subscribers, "1 in iframes", "6 before reload", and "Store" as the label of a number of stores.
- **"1 items"** for a `repeat` with one row.
- **Change:** pink for on, everywhere. "(n)" behind titles and nothing at zero. "1 subscriber", "1 app in iframes", "6 actions before reload", "Stores".

### 7. Remove rules that never take effect

- **Effort:** S. Do this first, groups 3 and 5 build on it.
- The general rules for bars and buttons come later in the built file and beat the rules of a tab.
- Dead: the distances in five toolbars, the left edge of the Router details and of two sub-tab bars, and the magenta background of "Jump to state".
- **Change:** delete them, and keep today's look. "Jump to state" stays plain: a coloured button would stand out more than it needs to.

### 8. One sentence for one state

- **Effort:** M, mostly tests
- **The component is gone** has six wordings, among them "Component was detached", "is detached" and "is no longer attached". Follow: `This component is no longer on the page.`
- **Internal text on the screen:** "DevTools hook not available". Follow: `The page did not answer. Reload the page.`
- **"Couldn't"** 11 times against "Could not" more than 60 times. Follow: `Could not`.
- **Nothing found:** three sentences, and in the Profiler without a button to clear. Follow: `No components match "x".` with the button.
- **"No Aurelia application detected"** against "No Aurelia app on this page yet". Follow: `app`.
- **Empty texts** stand at two different positions.

### 9. The same thing is written the same way

- **Effort:** S to M
- **Warnings:** Problems shows "[DEV:aurelia] Fixture warning (2)", the Timeline "Fixture warning (2 times)". Follow the Timeline.
- **Direction of an update:** Updates says `text ← value`, Profiler and Resources say `value → text`. Follow `value → text`. **This changes the words of point 11 of the grill round** to `value → text: 1`.
- **Durations:** Timeline "300.4 ms" and "0.0 ms", Profiler "300 ms" and "<0.1 ms". Follow the Profiler.
- **Large numbers:** "2,025" in Memory, "2025" elsewhere. Follow `2,025`. **Percent:** "12 %" and "12%". Follow `12 %`.
- **MB** means 1,000,000 bytes in Memory and 1,048,576 in the Store.
- **Containers:** "Root" and "Root container". **Components:** `<about-page>` and `about-page`. **Slots:** "filled" and "projected".

### 10. What records looks like recording

- **Effort:** M
- **Timeline and Profiler** show a dot on their tab and a line in Overview while they record. "Record creations" in Memory slows the page down and shows nothing outside its tab. The same holds for i18n.
- **"Reload and record"** in the Timeline, "Reload and profile" in the Profiler, with the same tooltip. Follow: `Reload and record`.
- **"Origin"** means who registered a service, and also where an action came from. Follow for the second: `Record where they come from`.
- **The event limit** is also called "buffer" and "buffer size". Follow: `limit`.

### 11. Single spots

- **Effort:** S each
- **Windows high contrast:** every value has a white frame and looks like an input field. (`fc-components.png`)
- **Settings:** the checkboxes under "Hide …" stand closer together than the others, and the hint of "Let AI agents change the app" is not indented. (`settings.png`)
- **i18n:** the line under the active sub-tab floats 2 px above the divider, and the Locale list has another font size.
- **Memory:** an empty strip above "Where objects are created", and its text is not indented.
- **Store:** `items[0]"item"` without a colon and almost without a gap. (`store-dispatch.png`)

### 12. Small words and feedback

- **Effort:** S each
- **Copy:** says both success and failure in the Store, hides a failure in Components, says nothing for Ctrl+C in the Timeline.
- **"to console", "to the console", "to the Console".** Follow the button: `to console`.
- **"Escape" and "Esc".** Follow: `Esc`.
- **Subscribers:** the search field says "Filter subscribers", but filters channels and signals.
- **"Pause when it changes"** is announced as "Break on change set".
- **"Could not read used by components."** is broken English. Follow: `Could not read the components that use it.`
- **Zoom:** the graph has out, 100 %, in, Fit; the Profiler has in, out, Fit. Follow: out, in, Fit.

## 3. Left out, with the reason

| Finding | Reason |
|---|---|
| Copy on Controller and Scope rows | Decided in the grill round: these are internals. |
| "Export / Import…" in the Store becomes "Save / Load" | Import replaces the state of the page. It is another action, so it keeps another name. |
| "Close" and "Back to live" for a loaded file | The Timeline has a live list behind the file, the Profiler has its own recordings. |
| "AureliaDevTools" and "Aurelia DevTools" | You decided that the extension name stays. I leave both as they are. |
| "Expand all" as a new button in the Profiler | More noise. The key `*` alone can come with group 1. |
| "Copy row" in the Timeline menu | Not a deviation but a new feature. |
| Sources pane has its own Refresh | It has no status bar. |
| Tooltips say Ctrl on a Mac | True, but seen only in the code. Check on a Mac first. |

## 4. How it fits round 98

- Groups 4 and 9 touch points 10 and 11 of the grill round. They should be built together, or the same words change twice.
- Order: 7, then 3 and 5, then 1 and 2, then the words (6, 8, 9, 10, 12) in one go, because they touch many tests and guide pages. 11 fits anywhere.
- Some words and buttons are fixed in the written specifications, which have to follow.
- To keep it consistent afterwards: a shared list handler, a shared detail head and one constant per sentence. No new checking tool.

## 5. What nobody checked

- **Aurelia 1** was not measured. It uses the same panel.
- **Not measured:** the reactivity graph, the command palette, Profiler compare, the publish form, the shortcut table in Settings and the error notices.
- **Actions and most words** were read in the code, not tried. The measured differences were seen in the running extension.
- **Dark theme, high contrast and narrow panel** were spot checks.
- **Mac, screen readers and a normal visible Chrome** were not tried.
