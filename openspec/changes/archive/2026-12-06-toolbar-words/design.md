# Design

## Context

- Timeline: Record is an `aria-pressed` button named "Start recording"/"Stop recording" whose visible text stays "Record"; chips are `aria-pressed` buttons with a coloured underline; rows show a Layer tag (EVT, BUS, LIFE, NAV, ERR); a `shown/buffer` count; a dropped banner "N older events dropped (buffer B)." with "Change buffer size".
- Profiler: Record toggle, Clear (enabled without a profile), Flame graph / Ranked before any data.
- Store toolbar: picker or "Store: default", Dispatch…, Reset, `⊘`, filter + `.*`, Hide matching, Refresh. Current row marked `*`. Empty: "No actions yet. Dispatch an action in the page."
- Messaging: `⏸`/`▶` and `⊘` icons; a "Framework" chip (Messages) and a "Show framework channels" chip (Subscribers), shared state, on by default.

## Decisions

**D1 Record/Stop.** Visible text follows `aria-pressed`: "Record" / "Stop" (accessible names unchanged). Timeline empty text: "Press Record, use the app, then press Stop. Events, messages, lifecycle hooks and navigations show up here." (Ctrl+E stays in the title).

**D2 Clear and Pause.** Every Clear button is icon + "Clear" (`aria-label` keeps naming the thing: "Clear action log", "Clear the message log", "Clear history"). Clear is disabled while there is nothing to clear, so toolbars do not jump. Messaging Pause is a text toggle "Pause" / "Resume" with `aria-pressed`. The Store Clear `aria-keyshortcuts` is "Control+L".

**D3 Timeline chips and rows.** Chips keep `aria-pressed`; on = filled with a "✓" before the label, off = outlined, count dimmed. Labels and row tags: Events/`Event`, Messages/`Message`, Lifecycle/`Lifecycle`, Navigation/`Navigation`, Errors/`Error`; the column is "Type". Layer ids are unchanged (`event-bus` stays). On Aurelia 1 the Events and Lifecycle chips are not rendered and the note goes; the v1 empty text says "Press Record, use the app, then press Stop. Messages, navigations and errors show up here.". A DOM event row whose handler threw reads "<event>: handler threw" (no leading "!").

**D4 Buffer notice.** The `shown/buffer` count goes. Only after drops, the top of the list shows "Showing the last <B> events. Older ones were dropped." with a "Change limit" button (opens Settings at "Keep the last [B] Timeline events"). "This event was dropped from the buffer." stays for a dropped selected row.

**D5 Profiler.** "Flame graph" / "Ranked" render only while a profile is shown; Clear is disabled without a profile and while recording.

**D6 Store.** Reset and Shift+R go (and their `shortcuts.ts` row); Hide matching goes (filter shows matches only). The picker is a select labelled "Store" only with two or more stores; with one store nothing is shown. The current row shows the word "current" (muted pill) instead of `*`. Show in Timeline is not rendered for `@init`. Empty text with only `@init`: "Only the initial state so far. Actions the app dispatches appear here."

**D7 Framework messages.** One checkbox "Include Aurelia's own messages" (pref key unchanged, default off) in both Messaging views; it hides `au:` and `i18n:` messages and the framework channels group.

**D8 Chip words.** Services chips read "App", "Framework", "Resources" at every width; chip rows wrap (`toolbar-wrap`).

## Copy (before -> after)

| Where | Before | After |
|---|---|---|
| Timeline/Profiler Record while recording | "Record" (red dot) | "Stop" |
| Store, Messaging, Router history Clear | `⊘` | "⊘ Clear" |
| Messaging pause | `⏸` / `▶` | "Pause" / "Resume" |
| Timeline chips | "Event bus", no on/off mark | "✓ Messages" (on), outlined (off) |
| Timeline Layer column | EVT, BUS, LIFE, NAV, ERR | Type: Event, Message, Lifecycle, Navigation, Error |
| Timeline toolbar | "0/500" | nothing |
| Timeline after drops | "10 older events dropped (buffer 50)." + "Change buffer size" | "Showing the last 50 events. Older ones were dropped." + "Change limit" |
| Timeline v1 | five chips + "Aurelia 1: only Event bus, Navigation and Errors are recorded." | three chips, no note |
| Timeline error row | "! click" | "click: handler threw" |
| Profiler before a recording | Clear enabled, "Flame graph" / "Ranked" | Clear disabled, no view switch |
| Store toolbar | "Reset" | nothing |
| Store toolbar | "Hide matching" | nothing |
| Store with one store | "Store: default" | nothing |
| Store current row | `*` | "current" |
| Store with only `@init` | "No actions yet. Dispatch an action in the page." | "Only the initial state so far. Actions the app dispatches appear here." |
| Messaging | "Framework" / "Show framework channels" chip | checkbox "Include Aurelia's own messages" |
| Services chips (narrow) | "Fw", "Res" | "Framework", "Resources" |

## Aurelia 1 and 2

D3 hides v1-unrecorded chips. The rest is framework-independent.

## Risks

- e2e that rely on framework channels being shown (router channels) must check the box first.
- Users who used Reset: Jump to state on `@init` does the same; user guide says so.

## Out of scope

A Reset confirmation, new filters, hook changes.
