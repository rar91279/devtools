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
**Verify first**, read in the code at HEAD and covered by unit tests, not driven red first:
- True: the Router compared `event.key` for Alt keys. The Router and Messaging acted while the user typed in a field. The Alt keys were missing in the Timeline, Problems, Profiler, Validation, Services, Resources, the creation flame of Memory and the reactivity graph. The Store cleared only with the focus inside it. Clear had no key in Router History, i18n and Problems, Record none in i18n.
- The listener sits on `window` in the capture phase and stops the keys it uses. Which keys the DevTools forwarder takes is not driven; that is QA's part.
- Ctrl+Alt presses nothing, so AltGr is safe; covered by a unit test, not tried on a German keyboard.

**Built**
- `src/sidebar/button-keys.ts` finds the shown button by `aria-keyshortcuts` and presses it. `DevtoolsShell` calls it, so the panel, the Elements pane and the Sources pane share it. The listeners of the tabs are gone.
- A shown but disabled button keeps the key from Chrome and does nothing.
- An open dialog (the reactivity graph) is the only place where keys look for a button.
- The inspector keeps a small listener for Alt+L and Alt+S, whose entries stand in "More actions" and are not rendered while the menu is closed. Its header buttons work by key also where a narrow pane hides them.
- A checkbox or radio button no longer counts as typing.

**Bytes**: hook.js 258,939, hook-plugins.js 19,917, hook-agents.js 29,941, prehook.js 3,714 (all unchanged).

**Left out**: icons on rows have no key. Ctrl+E and Ctrl+L are not kept from Chrome where their button is not shown, as with a loaded Timeline file or in the leak check.
