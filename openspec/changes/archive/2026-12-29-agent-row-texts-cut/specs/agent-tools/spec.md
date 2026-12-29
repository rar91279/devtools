## MODIFIED Requirements

### Requirement: Timeline rows action
`aurelia_timeline` with `action` `rows` SHALL return the last `limit` Timeline rows (default 100, at most 500), of one `layer` when given, each with its id, time, layer, title, `componentId`, component name, duration, payload, `detail` and cause, masked. Payloads and long texts (warning, error, plugin) SHALL share 20,000 characters, newest first; a cut one is a text and says `truncated`. A title over 200 SHALL end in "…". It SHALL say when the Timeline is not recording and which layers are off.

#### Scenario: Not recording [unit]
- **WHEN** the Timeline is not recording and an agent asks for `rows`
- **THEN** the result has `recording: false` and a note to use `start`

#### Scenario: Row fields and layer [unit]
- **WHEN** the Timeline holds an `events` row of `aui-3` with a `detail` and a `warnings` row, and an agent asks for `rows` with `layer` `events`
- **THEN** only the `events` row is returned, with `componentId` `aui-3` and its `detail`

#### Scenario: Layer off in the panel [unit]
- **WHEN** the user records only `events` in the panel and an agent asks for `rows`
- **THEN** the note names the layers that are not recorded

#### Scenario: Message on a matching channel [unit]
- **WHEN** a text was sent on `token:changed` and an agent asks for `rows`
- **THEN** the row's payload is `[hidden]`

#### Scenario: Hiding off [unit]
- **WHEN** the hook received an empty pattern and a row payload holds `token: "x"`
- **THEN** the row's payload holds `token: "x"`

#### Scenario: Large message [unit]
- **WHEN** two messages of 15,000 characters each are recorded and an agent asks for `rows`
- **THEN** the newer payload is complete, the older one is a text of the characters that are left, and the answer has `truncated: true`

#### Scenario: Hidden before the cut [unit]
- **WHEN** a large payload holds an object under `token` behind the place of the cut or across it
- **THEN** no part of the hidden value is in the answer

#### Scenario: Long warnings [unit]
- **WHEN** 50 warnings of 2,000 characters are recorded and an agent asks for `rows`
- **THEN** the `detail` texts of the answer together hold at most 20,000 characters, the newest are complete, cut rows and the answer have `truncated: true`

#### Scenario: Rows of the panel stay [unit]
- **WHEN** an answer cut the text of a warning
- **THEN** the row in the Timeline still has the whole text

#### Scenario: Hidden text before the cut [unit]
- **WHEN** a hidden value stands across the place of the cut in the text of an error
- **THEN** no part of it is in the answer

#### Scenario: Long error title [unit]
- **WHEN** an error of 50,000 characters is recorded and an agent asks for `rows`
- **THEN** the row's title is its first 200 characters and "…", and `detail` holds the first 20,000
