## Context
Rulings in `docs/team/roadmap.md`; not reopened here. `versionLabel` is also used for the announcement "Aurelia 2 app detected", which stays. Every tab has a status source, so today the bar always shows.

## Verify first
- Which e2e specs wait for `.toolbar-version` as a sign that the panel is ready (`app-switcher-devtools`, `iframe-apps-devtools`), and what they can wait for instead.
- The widths at which "Not in use", "Framework" and the field fit once the word "Regex" is gone; the limits in `search.css` (480 and 320 px) were set with it.

## Decisions
- **1** Only the two labels go. The version stays in the Overview heading, in Settings of both surfaces and in the row of each iframe.
- **7** Text ".*", name and title "Use regular expression".
- **9** Removed: "N panels", "N snapshots", "N activities", "N controllers · N fields · N errors". Kept: creation totals in Memory, "and N more" in Validation, all other tabs as they are. A tab still offers `statusItems`; the bar renders when there are items or a Refresh. Below the Profiler, and below Memory without creation totals, there is no bar.
- **10** Title of the chip while it is off and hides some: "Show registrations made by Aurelia (174 hidden)" and "Show Aurelia's own resources (if, repeat, au-compose, ...) (68 hidden)". The number keeps its meaning: rows the chip hides, not those the text filter hides.
- **Resources:** the switch turns into its icon only when the field would get narrower than 80 px with the words, with and without text.

## Answers that must stay
Which version: Overview, Settings. Is something hidden by Framework: the chip's title, and the empty text that already offers "Show framework resources". Are there more validation controllers than listed: "and N more".

## Noise review
Gone: two labels, one word, four counts, one status item, two empty bars. New: nothing.
