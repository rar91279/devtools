## Context
Read in code: `openMenu` in `property-list.ts` serves the click, Shift+F10 and the context-menu key; the row has no `contextmenu` handler. The hook can log a path below a component, a service, a store, a message; a Timeline payload is a copy in the panel and has no target.

## Verify first
- Whether a Timeline payload row can be logged without hook bytes. If not, the row has no `…` there, and the Results say so.
- Copy on a Computed row shown as `(…)` must not run the getter: no Copy there.
- What `contextmenu` does on a touchpad and with the context-menu key, which already opens the menu: it must not open twice.

## Decisions
- Right-click: `preventDefault` only when the row has a menu with entries. An open editor field, a click inside a text selection, a link and every other surface keep the native menu.
- The menu opens at the row as with `…`, with the focus on its first entry. No new entry, no menu at the pointer.
- Controller and Scope rows stay without buttons.
- One place in `property-list` decides what a row offers; the tabs pass what they can log.

## Risks
- Hover controls must not leave a gap when they are hidden; the space rules of the row stay.

## Results
**Payload rows of the Timeline and the Store.** They can be logged without hook bytes, as the copy the panel shows: `logCopy` in `sidebar-debug-host.ts` evaluates a `console.log` with the prefix of every other log (`src/shared/page-log.ts`, used by the hook too). The page keeps neither the event's payload nor a store action as a live value, and the docs say that these are copies. A message logs its live value by its number; one from before a reload logs the copy, and so does one whose payload the page has freed, since the hook holds payloads weakly and answers `not-found`. The same path fixes a store state from before a reload, whose `Log to console` did nothing.

**Copy on a getter without a setter.** The hook sent only a preview of its value, so Copy would have written `Array(3) […]` or a cut text. It now sends the same property row as for a setter, marked as not editable (+24 bytes in hook.js, against the 0 planned). Two effects: Copy writes the full JSON, and an object or list opens. A row that shows `(…)` has no Copy, and nothing runs its getter.

**The context-menu key.** On Windows Chrome sends `contextmenu` when the key goes up; by then the keydown has opened our menu and its first entry has the focus. The event is therefore prevented inside the open menu, so a right-click on the menu itself opens nothing. Read in code and tested with these two events in happy-dom, not in Chrome (task 2.1).

**A selection.** macOS selects the word under a right-click before it asks for the menu. So a selection counts only when it was there at the press.

**Order.** Sources and Editor stand inside the row, through a slot of `property-list`, so the tab order is the visible order and the rows of an open value do not repeat them. The right end of a Computed row is now that of every other row.

**Alt+L in Messaging** logged the whole payload also with the focus on a payload row; there it now logs the row, as in the inspector.

**Left as it is.** Controller and Scope rows have no Copy and no `Log to console`; a DOM element there keeps `Reveal in Elements`, which another requirement asks for.

**Bytes.** hook.js 258,768 (+24), hook-plugins.js 19,806, hook-agents.js 29,941, prehook.js 3,714.
