import { observable } from 'aurelia';

export class ProfileCard {
  rows: number[] = [];
  @observable step = 1;
  stepChanges = 0;

  stepChanged(): void {
    this.stepChanges++;
  }

  // Its bindings update inside its own activation: the Profiler counts that time once, in Updates
  binding(): void {
    this.rows = Array.from({ length: 1000 }, (_, i) => i);
  }
}
