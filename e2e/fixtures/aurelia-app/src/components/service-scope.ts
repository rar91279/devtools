import { Registration } from 'aurelia';
import { ScopedCounter } from '../services';
import { LocalTag } from './local-tag';

export class ServiceScope {
  static dependencies = [Registration.singleton(ScopedCounter, ScopedCounter), LocalTag];
  // Constructor injection, so the inspector lists ScopedCounter under Injected
  static inject = [ScopedCounter];

  constructor(readonly counter: ScopedCounter) {}
}
