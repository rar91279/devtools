import { resolve } from 'aurelia';
import { IHttpClient } from '@aurelia/fetch-client';
import type { Params } from '@aurelia/router';

export class UserDetail {
  id = '';
  name = '';
  private readonly http = resolve(IHttpClient);

  // users/locked and users/guest are the e2e routes of a guard that says no and of one that redirects
  canLoad(params: Params) {
    if (params.id === 'locked') return false;
    return params.id === 'guest' ? 'about' : true;
  }

  // users/fail is the e2e route whose navigation errors: @aurelia/router cancels unknown paths instead
  // The fetch starts inside loading, so the Profiler records it as owned by this hook
  loading(params: Params) {
    if (params.id === 'fail') throw new Error('User fail could not be loaded');
    this.id = params.id ?? '';
    return this.http
      .fetch(`/users/${this.id}.json`)
      .then((response) => response.json())
      .then(
        (user) => (this.name = user?.name ?? ''),
        () => (this.name = ''),
      );
  }
}
