import { NewInstance } from 'aurelia-framework';
import { PLATFORM } from 'aurelia-pal';
import { ScopedCounter } from '../services';

// Bundles local-tag for the <require> in service-scope.html without making it global
PLATFORM.moduleName('components/local-tag');

// NewInstance registers the new ScopedCounter in this component's own container
export class ServiceScope {
  static inject = [NewInstance.of(ScopedCounter)];

  constructor(counter) {
    this.counter = counter;
  }
}
