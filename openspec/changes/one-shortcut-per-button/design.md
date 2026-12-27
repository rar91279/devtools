## Context
Checked at HEAD: Router compares `event.key` for Alt+C, which is another character on a Mac; Messaging and the inspector compare `event.code`. Only the inspector asks whether the user types.

## Verify first
- Drive the findings with unit tests first. Which keys the DevTools forwarder takes: listeners stay in the capture phase and stop what they use.
- de-DE: Alt+C, Alt+E and Alt+L have no character on a German keyboard; AltGr sends Ctrl+Alt and must not trigger.

## Decisions
- One listener looks for the visible, enabled button that names the key in `aria-keyshortcuts` inside the details of the shown tab and presses it. So a key can never do more than a button, and a new button gets its key by its attribute.
- Alt+Enter stays where it is and keeps its meaning: it opens what the row is about. The title of Select in Components names Alt+C.
- Physical keys (`event.code`) for Alt; the letter for Ctrl+L, Ctrl+E as today.
- Ctrl+L in the Store works with the focus anywhere in the panel while its tab is shown.
- The listeners of the tabs go.

## Risks
- Two visible buttons with the same key: the first in the head wins; a test counts them per tab.

## Results
Filled in by the developer: the answers to "Verify first", the bytes of the four page scripts, and what was left out.
