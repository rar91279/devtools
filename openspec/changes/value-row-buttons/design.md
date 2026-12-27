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
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
