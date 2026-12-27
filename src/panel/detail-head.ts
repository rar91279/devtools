import { bindable } from 'aurelia';

/** The head of a detail pane: one bar with the name, its state and the projected actions, and an optional second text line */
export class DetailHead {
  @bindable heading = '';
  /** The full name, or empty when the heading is already whole */
  @bindable tip = '';
  /** Muted text behind the name */
  @bindable state = '';
  /** Where the state comes from, or empty for the state itself */
  @bindable stateTip = '';
  /** The line below the bar; the name of such a head wraps instead of being cut */
  @bindable meta = '';
}
