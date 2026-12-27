# Aurelia DevTools, second consistency audit of the interface

27 December 2026, build 7d7e51db (after round 98). Nothing in the repository was changed.

**How it was done.** Three agents started from scratch and were told not to read any earlier report. One listed every control and key from the code, one took fresh screenshots and measured the running extension, one collected every visible text. They reported 20 deviations each. I checked the main ones in the code and on the screenshots, merged all 60 into 9 groups, and compared them with the first audit at the end.

**Effort:** S is a small change, M a medium one. Only one text needs room in the hook files: 1 byte.

**How sure.** "Checked" means I saw it myself in the code or on a picture. "Reported" means only the agent did.

## 1. The result

1. The base is consistent now: toolbars and search rows are 26 px everywhere, list rows 20 px, and buttons, chips and section headers match in all tabs.
2. Most texts come from one place. There is no serious contradiction left.
3. Five things are real faults, not matters of taste. They come first.
4. The largest gap is the keyboard in Components: the most used tab does not follow the rule that all other lists follow.
5. The rest is polish. Little of it costs a developer time, so not all of it has to be built.

## 2. Fix first: five faults

### 1. A selected row in the Waterfall cannot be read after scrolling sideways

- **Effort:** S. **Checked:** picture and code.
- **Problem:** the name column loses its solid background, so the coloured bars run through the text. The same happens on hover.
- **Change:** keep the background and put the pink on top. In high contrast the frame of this row also lacks two sides.
- `wf-scrolled.png`

### 2. After a reload two rows look selected in the Timeline

- **Effort:** M. **Checked:** picture; the page starts counting its rows at 1 again (`src/hook/timeline.ts:290`), and the panel keeps the old rows. Router History looks the same (reported).
- **Problem:** the row of the old page and the row of the new page have the same id.
- **Change:** the panel adds a page number to the id. No hook bytes.
- `timeline-detail.png`

### 3. Components: Enter does not go to the details, Esc does not come back

- **Effort:** S. **Checked:** code.
- **Problem:** the shortcut table promises this for "Any list with details". Only Components does not do it.
- **Related, checked:** in Timeline and Services, Enter lands on a button. A second Enter can leave the tab or close the section.
- **Related, checked:** in Computed, ↑ and ↓ stop at every getter.
- **Change:** the same handlers as in Resources; the focus goes to the details pane itself; the arrows go on to the next value of the section.

### 4. The Sources pane reacts to keys it cannot serve

- **Effort:** S. **Checked:** code.
- **Problem:** `?` opens settings that this pane does not have. From then on Alt+P is dead; before, it starts a picker without any sign of it.
- **Change:** the pane ignores both keys.

### 5. Keys that also move something else

- **Effort:** S. **The missing lines are checked, the effect is not:** both need a try in a real Chrome.
- **Waterfall and creation graph:** the arrow keys and Space probably scroll the pane as well.
- **Router:** Esc in the empty address field probably also opens or closes Chrome's drawer.

## 3. Same thing, same way

### 6. Loading, closing and naming

- **Effort:** S to M
- **One app has two names (checked):** the switcher says "second-app", Messaging says "App 2". Follow the switcher.
- **Load (checked):** "Load" and "Open a saved profile" are the same action. Follow "Load…".
- **Closing a loaded file (checked, found by two agents):** "Back to live" in the Timeline, "Close" in the Profiler. Follow "Close", with a tooltip that says what comes back.
- **A property of a component (checked):** `counter-badge · count` in Reactivity, `counter-badge.count` in Updates, `forms-page › validation` in Validation. Follow the dot.
- **"Used by components" and "Used in" (checked)** head the same list in Services and Resources. Follow the first.
- **"Action payload" and "Payload" (checked).** Follow "Payload".

### 7. Words that mislead or are wrong

- **Effort:** S
- **"when it re-renders" (checked)** in Settings: Aurelia writes single bindings. New: "when it updates".
- **"not tracked" (checked)** straight after "Not observed": new "not observed".
- **"The page runs an older inspector" (checked):** new "The page still runs the old version of Aurelia DevTools. Reload the page."
- **"reconnect the Aurelia pane" (checked),** also shown in the panel: new "Close and reopen DevTools to reconnect."
- **Slips on the screen:** "Select the Root container container" (checked) and "Origin res" (reported).
- **"Exclude this event" (reported)** has the tooltip "Stop recording DOM events click rows". New: "Stop recording click (DOM event)".
- **"a.k.a." (checked)** for aliases. New: "aliases: …".
- **"layer" (reported)** in Timeline texts, while the column says "Type". Follow "type".

### 8. The same control for the same action

- **Effort:** S each, all reported unless marked
- **Memory:** the filters "All / Components / Bindings" are plain text buttons, chips elsewhere. "Hide framework frames" is a reversed checkbox; four other tabs have a chip "Framework" (both checked on the picture).
- **Pause in Messaging and Store** has no key; Record has Ctrl+E.
- **Double-click on a problem** does nothing; Alt+Enter selects its component.
- **Ctrl+F in the Elements pane** does not reach "Find component" from outside the inspector.
- **"More tabs"** lacks Home and End. Two dividers reset with different keys.
- **Clear** promises to clear when nothing is there in six tabs. In Memory the button "Stop" still has the tooltip of "Record".
- **Two disabled buttons** cannot be reached by keyboard, so nobody can read why they are disabled: "Jump to state" and "Check for leaks".
- **Values in Scope chain** have no Copy and no Alt+L.
- **The shortcut table is wrong in three places.** Five buttons have a screen reader name without their visible words.
- `memory-rec.png`

## 4. Looks

### 9. Alignment and air

All measured by the agent. Those marked with * I saw on the picture myself. All S except the first.

- **Small words float above their line*** (twoWay, toView, event) by 1.0 to 1.4 px in the inspector. In trees and lists they stand on the line. M. The first audit's follow-up had already left this open.
- **Binding rows** are 24 px high when they hold an event, otherwise 20: hidden buttons stretch them.
- **Command palette***: a pink box around the field. Every other search has a blue line.
- **Timeline chips** touch the line above when they wrap.
- **Detail head in a narrow pane:** the name is cut to "sco…" while the less important state keeps its space.
- **Facts in a section** have about 8 px too much air above and below.
- **Labels in Publish and Dispatch** stand 8 px right of their fields.
- **Memory table*** sits 4 px below the sentence, ends in the middle of the pane, and the next section starts right under it.
- **Component header:** gaps and right edge differ by 2 to 4 px from all other heads.
- **Profiler:** the recording text almost touches the right edge.
- **Before the colon** there are 4, 2 or 0 px, depending on the list.
- **Form fields** come in two styles: Settings against the rest.
- **Shortcuts page:** "Keys / Action" is repeated in every group, and the group titles do not stand out.
- **Three single spots:** "Reset columns", "Used on page" in i18n, and "Check for leaks" start at another edge than their neighbours.
- `z-bindings.png`
- `palette2.png`
- `n-timeline.png`
- `n-messaging.png`
- `messaging-pub.png`
- `settings-keys.png`

## 5. What I would leave out

| Finding | Why |
|---|---|
| Scroll only the list in Components, Router and Store, so that a scrollbar does not push the search row by 15 px | The virtual lists hang on this scroller. High risk for a small effect |
| "Copy row" in the Timeline menu, Ctrl+C in Problems | A new feature, not a difference |
| "Reveal in Elements" as an icon on value rows | One more icon for rare rows; the menu entry is found by right-click now |
| The 1 px between the name and the buttons of a detail head | Nobody sees half a pixel; touches all heads |
| The popup box written five times in CSS, and other duplicates without a visible effect | Only worth it when somebody changes that code anyway |
| The extension's name written in three ways | "AureliaDevTools" is your decision. Only the icon tooltip "Aurelia 2 Devtools" is a slip |

## 6. Compared with the first audit

The first audit of today (build 1c7b1df6) had 12 groups. Round 98 built all of them. This table is mine; the agents did not know the first audit.

| Group of the first audit | Today |
|---|---|
| Keys in every list and value | Mostly solved. **Components was missed**, and Computed stops the arrows |
| Same shortcut for the same button | Solved; Pause and a few single keys are left |
| One head for all detail panes | Solved; the header in Components still has its own gaps |
| Same buttons on every row | Solved; values in Scope chain are left |
| All lists look the same | Solved; the summary table in Memory is left |
| Switches and counts | Solved except Memory's filters |
| Rules that never take effect | Solved except one, the command palette |
| One sentence for one state | Solved |
| Same notation | Mostly solved; the name of a property is still written in three ways |
| What records looks like recording | Solved |
| Single spots, small words | Solved; new ones were found |

**Are we going in circles?** No finding asks to undo something from round 98. But the findings get smaller: the first audit was about whole tabs working differently, this one is mostly about single places. After the five faults, a third full audit would not be worth its time.

## 7. Not checked

- The Aurelia 1 app was not measured. The interface is the same code, but some rows are not.
- Nothing was heard with a screen reader, tried on a Mac or used by touch.
- Dark and high contrast only in the main tabs.
- Loaded files, two compared profiles, real leaks and two apps on one page were only read in the code.
