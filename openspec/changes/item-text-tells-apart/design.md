## Context

`readItemTexts` writes each text at once. The requirement "Item text of a repeated component" stays; this one stands beside it.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. The cut to 20 characters comes first: two long texts that differ only later look the same in the tree, so they count as the same.
2. A view with two components gives two texts for each item. When both are labels but different ones, the texts stay. Is that worth more bytes? Default: no.
3. Items whose text Hide values leaves out do not count.
4. A list that grows from one to two items loses its text with the next read. The tree reads again on a change of the tree; check that no old text stays.

## Decisions

- Collect the texts of one repeat, then add them only when fewer than two or not all the same.
- Nothing is searched for instead of the label: the first text stays the rule.

## Risks

- The tree search finds item texts, so it no longer finds a text that every row has.
