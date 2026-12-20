## MODIFIED Requirements

### Requirement: Pre-hook is declared as a MAIN-world document_start content script
The extension manifest SHALL declare a content script that runs in the page's MAIN world at `document_start` in all frames on all URLs. The manifest SHALL declare a minimum Chrome version of 151.

#### Scenario: Manifest declares the pre-hook
- **WHEN** the built `dist/manifest.json` is read
- **THEN** one `content_scripts` entry has `"world": "MAIN"`, `"run_at": "document_start"`, `"all_frames": true` and `"matches": ["<all_urls>"]`, and lists the pre-hook script
- **AND** `minimum_chrome_version` is `"151"`
