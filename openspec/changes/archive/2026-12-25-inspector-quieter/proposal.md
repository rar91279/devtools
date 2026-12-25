## Why
The inspector shows many facts that say "no", "none" or what the title already says. Feature: rulings 2, 11, 12, 16, 17, 18, 24 and 26, round 95 item 4. Depends on: nothing. The unread fields leave the hook in `template-snapshot-fields`.

## What Changes
- Dependency injection is hidden when the component injects nothing.
- No kind label for a custom element.
- Definition shows only rows that say something; Name, Server HTML and Template always.
- The tags "has slots", "shadow DOM" and "containerless" leave Template: Definition shows them when true.
- The line `$first $even` and the first and last flags go; the scope chain still lists them.
- "In the Console: $au0" becomes a muted "== $au0" on the title line, as Elements shows `== $0`.
- Clearer tooltips for Reactivity and "Pause when it changes".

Aurelia 1 and 2 alike.

## Capabilities
### Modified Capabilities
- `component-inspector`, `console-references`, `detection-status-ui`, `reactivity-section`, `property-watch-and-break`.

## Impact
`src/sidebar/components/inspector-view.*`, `property-list.html`, `src/sidebar/styles/`. 0 hook bytes.
