## Context
Checked at HEAD: `messaging-tab.html` has `Log payload`, `Copy as JSON` and `Exclude this message` as buttons; the Timeline has Save and Load as buttons and, in a narrow pane, already in a menu. "Actions shown in pairs and on hover" names only Internals rows and stack frames.

## Verify first
- List every row with a visible Sources, Editor or Elements button before changing it; the audit read them in code.
- Whether an icon that shows on hover keeps its place while hidden, so that the text beside it does not jump.

## Decisions
- Hidden buttons stay reachable by Tab from the focused row, as Copy is.
- Subscribers and Errors keep words on the buttons of their detail pane; only rows get icons.
- The key in the title of Select in Components comes with item 17; this item puts in the key the tab has today.
- The leak check keeps its `Log to console` with words: it is the main action of its row.

## Risks
- Many unit tests and guide pages name these buttons; change them in the same commit.

## Results
**Rows with a visible button before this change:**

| Where | Before |
|---|---|
| Inspector: Errors, the Template line in Definition | words |
| Inspector: hook classes, slots, watches, template bindings | icons, always visible |
| Messaging: Received by | icons, always visible |
| i18n: Used on page; Validation: Errors, Fields | icons, always visible |
| Router: the `fallback` fact; Memory: leak check | words |

Hook rows, route hooks, stack frames and Computed rows showed theirs on hover or focus already.

**Place while hidden:** a hidden icon has `opacity: 0`, so it keeps its place and its Tab stop. The group of icons does not shrink, so it does not wrap in a narrow row.

- **One rule:** `.nav-action.compact` in `base.css` hides every icon, and one list names the rows that show it. A unit test reads all templates: an action on a row must be an icon, and an icon must stand on a row of that list.
- **Stack frames:** the Editor icon stands at the right end now, not behind the link.
- **i18n:** the icon stands at the right end now.
- **Validation notice:** `Show` is the `Elements` button with words, because a notice is no row.
- **Loaded Timeline:** Load stays a button and there is no menu, as "Timeline toolbar in a narrow pane" asks.
- **Order in the Timeline and in Problems:** Select in Components stands before the docs link, which was first. "Error row detail" says so now.
- **Reactivity graph:** `Select <component>` reads `Select in Components` too and stands first.
- **Overview:** the button with the app's name has the same title form.
- **No key in the title:** Profiler, Validation, Overview and the graph have none.
- **More requirements changed than planned:** also in `ui-states`, `validation-tab` and `reactivity-graph`. Two later changes that repeat these requirements got the same words.

Bytes: no page script changed. hook.js 258,768, hook-plugins.js 19,806, hook-agents.js 29,941, prehook.js 3,714.

Left out: nothing. The aria-labels "Select in Components: <name>" stay as they are.
