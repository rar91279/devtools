## ADDED Requirements

### Requirement: Shortcuts page heads its groups
The shortcuts page SHALL show the column names "Keys" and "Action" once, and the groups under headings.

#### Scenario: Column names [unit]
- **WHEN** the page of keyboard shortcuts renders
- **THEN** "Keys" and "Action" occur once as column names and every group has a heading

## MODIFIED Requirements

### Requirement: Keyboard shortcuts view
The "Keyboard shortcuts" link on the Settings page SHALL open a view with the heading "Keyboard shortcuts" (`h2`, `tabindex="-1"`), a "Back to Settings" button, and every shortcut from `src/shared/shortcuts.ts`, in one table with a heading per area in the order the areas first appear (columns "Keys" and "Action", keys in `<kbd>`). A unit test SHALL fail when the table and the rows of the Antora `shortcuts.adoc` differ.

#### Scenario: Link opens the view [unit]
- **WHEN** the user activates "Keyboard shortcuts" on the Settings page
- **THEN** the view shows the group "Any details with the button" with the row "Alt+Shift+O" / "Open in editor", and "Back to Settings" returns to Settings
