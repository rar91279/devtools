## ADDED Requirements

### Requirement: Chrome update troubleshooting note
The user guide's Troubleshooting section and the Antora troubleshooting page SHALL have the entry "It broke after a Chrome update.": a DevTools bug in Chrome can look like an extension bug (Chrome 140-142, Discourse 6542); turn the extension off to check whether the problem stays, update Chrome, reload the extension in `chrome://extensions`, and report the problem with the Chrome version.

#### Scenario: Note present [unit]
- **WHEN** `docs/user-guide.md` and `docs/antora/modules/ROOT/pages/troubleshooting.adoc` are read
- **THEN** both contain "It broke after a Chrome update."
