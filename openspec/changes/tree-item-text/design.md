## Context
The condition behind `if` is the pattern: a field of the row, muted text, cut, in title and accessible name. Two differences: this text changes while the app runs, and it is searched.

## Verify first
- **Cost, measured in Chrome** (headless, a page of its own without DevTools, median of 40 reads, 5,000 repeated components). Reading the texts inside the tree read made it 40 to 200 % slower (`many-item` 18 to 27 ms, `user-card` 8 to 25 ms), far over the 10 % that round 95 set. So the texts are a read of their own:

  | 5,000 components | tree read | item texts |
  |---|---|---|
  | `many-item` with an `if` | 19 ms, unchanged | 25 ms |
  | `user-card` with four texts | 8 to 14 ms, unchanged | 30 to 37 ms |

  The rows appear as fast as before and the texts follow. About half of the text read is walking the components, a sixth the texts, a third Hide values. At 500 components it is about a tenth of these times.
- **The key of Aurelia 2.** The repeat keeps it only in a private Map of key to scope, whose name is mangled. The Map is found by its type and holds the values of `key: id` and `key.bind` alike, so nothing is evaluated again.
- **When the texts are read:** after each tree read. A text that changes alone changes no component, so the row shows the old one until the next tree read. Accepted; components.adoc says it.
- **Containerless items** end at their comment. Text inside a child component counts, an `input` has none, an element with the attribute `hidden` and a `style` are passed over. An element hidden by a style is read, because asking for styles costs a layout.

## Decisions
- `getItemTexts()` answers component id to text, cut at 20 characters with "…": `user-card  John Doe`. Neither key nor text: nothing. The panel asks only when a tree repeats a component.
- The key wins when it is a text or a number; an object as key is skipped.
- **Initials.** `user-card` of both fixtures starts with "JD", but the accepted example is `user-card  John Doe`. A text of one or two characters without a digit counts only when there is no other.
- Static and bound parts next to each other are one text: "Row 3", not "Row".
- **Hide values**, decided in the hook for panel and agent. No text when the key's name is a hidden key, or when a property with a hidden name holds the text. Added to the default: the repeated item and the repeat's local count too, because a component often gets the whole item (`entry.bind="entry"`) or one of its fields under another name (`name.bind="user.token"`). When only a getter knows the value, or it is an object, there is no text either.
- New keys send a tree change, so texts on show follow at once.
- Page text is data: it stands in its own field, never in our advice or in an announcement of its own.
- A component behind an `if` inside the `repeat` is not directly in it and gets no text. Hidden, cached components get none.

## Results
hook.js 259,940 of 260,000 (was 258,399, +1,541), hook-plugins.js 18,794 (+62). Unchanged: hook-agents.js 29,980, prehook.js 3,714.

The built hook was read once in headless Chrome on the pages of both fixtures and of `aurelia-app-compat`, without the extension: "John Doe" and "Jane Smith" on all three, nothing with the hidden key `^name$`. The panel itself was not opened.
