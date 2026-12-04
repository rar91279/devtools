import { NewInstance } from 'aurelia-framework';
import { ScopedCounter } from '../services';

// NewInstance registers the new ScopedCounter in this component's own container
export class ServiceScope {
  static inject = [NewInstance.of(ScopedCounter)];

  constructor(counter) {
    this.counter = counter;
  }
}
