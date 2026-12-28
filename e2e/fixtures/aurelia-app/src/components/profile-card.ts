import { observable } from 'aurelia';

// ?profile=slow keeps the page busy in the hook, so this component is behind a long frame
const slow = new URLSearchParams(location.search).get('profile') === 'slow';
const work = () => {
  const until = performance.now() + 200;
  while (slow && performance.now() < until);
};

export class ProfileCard {
  rows: number[] = [];
  @observable step = 1;
  stepChanges = 0;

  stepChanged(): void {
    this.stepChanges++;
  }

  // Its bindings update inside its own activation: the Profiler counts that time once, in Updates
  binding(): void {
    work();
    this.rows = Array.from({ length: 1000 }, (_, i) => i);
  }
}
