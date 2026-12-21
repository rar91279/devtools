// Reads user only inside an if on open, for Data flow's Goes to through a template controller that does not read the value
export class FlowCard {
  static $resource = { bindables: ['user'] };

  constructor() {
    this.user = null;
    this.open = true;
  }

  // No @computedFrom, so Aurelia 1 dirty-checks the title binding: the Computed row's mark
  get state() {
    return this.open ? 'open' : 'closed';
  }
}
