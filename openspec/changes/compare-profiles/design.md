# Design

## Context

A profile (`ProfileSnapshotV3`) is a list of `Activity` objects, each with a `trigger` (`kind`, `text`) and `spans` (`WaterfallSpan`: `kind`, `label`, optional `name` = component name, `start`, `end`). `parseProfileFile` checks a saved file; `openLoad()` and the file input load one; `profile-file.ts` holds the limits (20 MB). Slow interactions are `profile.interactions`.

## Decisions

**D1 Pure comparison.** `src/panel/profile-compare.ts`:
- `matchActivity(after: Activity, before: Activity[]): number | null`: the first `before` activity with the same `trigger.kind` and `trigger.text`, else the one at the same position in its list, else null.
- `compareActivities(before, after, beforeInteractions, afterInteractions): { rows: ProfileComparisonRow[]; more: number }`: spans grouped by key `name ?? '' | kind | label`, each side summing `end - start`; a key on one side only has `null` on the other; `change = (after ?? 0) - (before ?? 0)`; sorted by `|change|` descending, then by key; at most 200 rows, `more` counts the rest. One extra row "Slow interactions" (component "–") compares the count and longest duration of interactions that start inside each activity.

**D2 Entry.** A toolbar button "Compare…" (title "Compare this profile with a saved one") after "Load", shown when a profile is shown, disabled while recording. It opens the same file input and checks as Load (same error texts). A valid file becomes "Before"; the shown profile stays "After". The tab enters comparison mode.

**D3 Comparison view.** Above the Activities list: "Comparing with <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." and a button "Close comparison". Under the selected activity's waterfall header a select "Compared with" lists the file's activities by trigger text (default from `matchActivity`; "No matching activity" when null). In place of the waterfall, a table "Differences" with the columns "Component", "Step", "Before", "After", "Change". Times as the Profiler formats them ("12.3 ms"); a missing side as "–"; change as "+12.3 ms" or "−4.0 ms" (true minus sign) or "0 ms"; increases use the existing error colour token, decreases the muted one, never colour alone (the sign carries it). After 200 rows: "and <n> more". Selecting another activity updates the table. The table is a plain `<table>` with header cells for screen readers.

**D4 Close.** "Close comparison" (or loading or recording a new profile) leaves comparison mode and shows the waterfall again; the file is dropped.

## Copy

- Button "Compare…" (title "Compare this profile with a saved one")
- "Comparing with <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." button "Close comparison"
- Select label "Compared with"; option for no match "No matching activity"
- Table caption "Differences"; columns "Component", "Step", "Before", "After", "Change"; row "Slow interactions"; "and <n> more"
- Change values: "+12.3 ms", "−4.0 ms", "0 ms"; missing: "–"

## Risks

Two recordings of the same click differ by noise of a few ms; the table shows raw differences without a threshold, sorted so real changes come first.
