export class ProfileCard {
  constructor() {
    this.rows = [];
  }

  // Its bindings update inside its own activation: the Profiler counts that time once, in Updates
  bind() {
    this.rows = Array.from({ length: 1000 }, (_, i) => i);
  }
}
