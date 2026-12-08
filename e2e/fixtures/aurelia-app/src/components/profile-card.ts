export class ProfileCard {
  rows: number[] = [];

  // Its bindings update inside its own activation: the Profiler counts that time once, in Updates
  binding(): void {
    this.rows = Array.from({ length: 1000 }, (_, i) => i);
  }
}
