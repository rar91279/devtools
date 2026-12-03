import { Registration, resolve } from 'aurelia';
import { ScopedCounter } from '../services';

export class ServiceScope {
  static dependencies = [Registration.singleton(ScopedCounter, ScopedCounter)];

  readonly counter = resolve(ScopedCounter);
}
