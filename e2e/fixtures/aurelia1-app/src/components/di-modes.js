import { All, Factory, Lazy, NewInstance, Optional } from 'aurelia-framework';
import { ApiClient, IClock, IGreeter, IMissing, ISettings, RequestId, ScopedCounter, SessionStore } from '../services';

// Resolves one service per DI mode; lazy, optional, all and factory leave no registration behind
export class DiModes {
  static inject = [SessionStore, RequestId, IClock, ISettings, All.of(IGreeter), Lazy.of(ApiClient), Optional.of(IMissing), Factory.of(RequestId), NewInstance.of(ScopedCounter)];

  constructor(session, request, clock, settings, greeters, getApi, missing, makeRequest, scoped) {
    this.session = session;
    this.request = request;
    this.clock = clock;
    this.settings = settings;
    this.greetings = greeters.map((g) => g.greet()).join(', ');
    this.getApi = getApi;
    this.missing = missing === null ? 'missing' : 'present';
    this.nextRequest = makeRequest().id;
    this.scoped = scoped;
  }
}
