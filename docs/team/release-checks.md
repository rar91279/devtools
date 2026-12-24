# Release checks

Moved from the user guide (Log changes) in round 81.

Manual checks, once per release in real Chrome:

- [ ] Pause when `counter.value` changes, click +, press Shift+F11: the paused frame is
  the fixture code that assigned `value`.
- [ ] Pause when `counter.value` changes, reload the page: the row says "pauses on change" again and
  click + pauses. Resume, close DevTools, open it again, reload: the row has no badge and click + does not pause.
- [ ] Change a boolean property with its checkbox, once with the mouse and once with Tab and Space: the page
  follows and the focus stays on the checkbox.
- [ ] In a real app remove one component import and open Problems from its tile on the Overview: it names the tag and the component
  whose template uses it.
- [ ] W and B switch on AZERTY and QWERTZ layouts (the printed letter counts).
- [ ] A screen reader reads "logs changes, pauses on change" for a row with both on.
- [ ] Forced colours: active toggles use ButtonText, inactive ones GrayText,
  and filled and outline shapes stay distinguishable.
- [ ] Light and dark themes: the active toggle colour (`--accent`) is readable
  on a plain and on a selected row.
