## ADDED Requirements

### Requirement: Help links lead to answers
Every notice that links to Troubleshooting SHALL have an entry on the Troubleshooting page that names its text, in the Antora page and in `docs/user-guide.md`. The install steps in `README.md`, `docs/user-guide.md` and the Antora start page SHALL clone https://github.com/rar91279/devtools.git; links that credit the original project SHALL stay on github.com/aurelia/devtools.

#### Scenario: Navigation notices are explained [unit]
- **WHEN** both Troubleshooting texts are read
- **THEN** each contains "nothing rendered to scroll to" and "Could not open the component class in Sources"

#### Scenario: Install steps [unit]
- **WHEN** the three files are read
- **THEN** each `git clone` line names the fork, and the credit link to the original project is still there
