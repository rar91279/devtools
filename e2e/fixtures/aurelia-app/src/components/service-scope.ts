import { Registration } from 'aurelia';
import { ScopedCounter } from '../services';

export class ServiceScope {
  static dependencies = [Registration.singleton(ScopedCounter, ScopedCounter)];
  // Constructor injection, so the inspector lists ScopedCounter under Injected
  static inject = [ScopedCounter];

  constructor(readonly counter: ScopedCounter) {}
}
