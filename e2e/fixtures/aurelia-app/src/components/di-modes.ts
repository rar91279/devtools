import { all, factory, lazy, newInstanceForScope, newInstanceOf, optional, resolve } from 'aurelia';
import { ApiClient, IClock, IFeatureFlags, IGreeter, IMissing, IScopedLogger, ISettings, RequestId, ScopedCounter, SessionStore } from '../services';

// Resolves one service per DI mode; lazy, optional, all, factory and newInstanceOf leave no registration behind
export class DiModes {
  // Constructor injection, so the inspector lists the transient RequestId under Injected
  static inject = [RequestId];
  readonly session = resolve(SessionStore);
  readonly clock = resolve(IClock);
  readonly flags = resolve(IFeatureFlags);
  readonly settings = resolve(ISettings);
  readonly greetings = resolve(all(IGreeter)).map((g) => g.greet()).join(', ');
  readonly getApi = resolve(lazy(ApiClient));
  readonly missing = resolve(optional(IMissing)) === undefined ? 'missing' : 'present';
  readonly nextRequest = resolve(factory(RequestId))().id;
  readonly fresh = resolve(newInstanceOf(ScopedCounter));
  readonly logger = resolve(newInstanceForScope(IScopedLogger));

  constructor(readonly request: RequestId) {}

  get apiUrl() {
    return this.getApi().baseUrl;
  }
}
