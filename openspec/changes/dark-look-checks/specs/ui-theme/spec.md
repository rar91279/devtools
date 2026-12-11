## ADDED Requirements

### Requirement: Syntax, pinned and muted text contrast
In both themes `--syntax-string` on `--bg-active`, `--syntax-name` and `--text-muted` on `--bg`, `--text-muted` on `--bg-selected` and `--bg-hover`, and the cached controller row's text as rendered SHALL each reach a contrast ratio of at least 4.5:1, with translucent backgrounds composited over `--bg`. A dark fix SHALL keep the token's hue and change only the dark value.

#### Scenario: Pinned pill, syntax names and muted rows [unit]
- **WHEN** the unit token test composites `--bg-active`, `--bg-selected` and `--bg-hover` over `--bg` and blends the cached controller row's text as rendered
- **THEN** each listed pair reaches 4.5:1 in both themes

#### Scenario: Dark look [manual]
- **WHEN** the docs screenshots are taken in dark DevTools of Components with cached rows on the v2 `?branches` page and of Store with a pinned path
- **THEN** the cached rows and the pinned pill read clearly in both images
