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
- **Resources and Components:** the switch turns into its icon only when the field would get narrower than 80 px with the words, with and without text.

## Answers that must stay
Which version: Overview, Settings. Is something hidden by Framework: the chip's title, and the empty text that already offers "Show framework resources". Are there more validation controllers than listed: "and N more".

## Noise review
Gone: two labels, one word, four counts, one status item, two empty bars. New: nothing.

## As built
- **Ready signal in e2e:** the two specs read `versionLabel` of the panel view-model, the same moment as before; the text on the page is gone.
- **Limits** measured in headless Chrome with the built `panel.css` (system font, Windows), as row widths: without text 280 px (Resources) and 353 px (Components with "Still activating"); with text 385 px and 496 px. "Components only" alone keeps its words down to 240 px without text. The Resources row with text would keep 80 px from 378 px on; it shares the 385 px of Components with *Track updates*. One place in `search.css` sets the icon look; the limits only switch it on.
- **Resources below 260 px with text:** the field is 62 to 80 px wide although the words are gone, because both chips, the count, Clear and `.*` stay. The tab's list can be made 240 px narrow.
- **Status bar:** the Profiler offers no `statusItems` any more; Plugins offers an empty list because it has a Refresh.
- **Validation:** the bar holds only Refresh unless there are more controllers than listed.
