import Aurelia, { customElement, IEventAggregator, Registration, resolve, type IDisposable } from 'aurelia';

// ?twoApps: a second, small app in the same document, without router and store; names differ from the first app's so name-based tests never match it
export class SecondService {
  readonly label = 'second';
}

@customElement({ name: 'second-note', template: '<p class="second-note">${text}</p>' })
export class SecondNote {
  text = 'Second app note';
}

@customElement({ name: 'second-app', template: '<second-note></second-note><p class="second-pings">${pings}</p>' })
export class SecondApp {
  pings = 0;
  readonly service = resolve(SecondService);
  private readonly events = resolve(IEventAggregator);
  private subscription: IDisposable | null = null;

  binding(): void {
    const onSecondPing = () => this.pings++;
    this.subscription = this.events.subscribe('second:ping', onSecondPing);
  }

  unbinding(): void {
    this.subscription?.dispose();
  }
}

export function startSecondApp() {
  (window as any).__fixtureServiceNames.SecondService = SecondService.name;
  const host = document.body.appendChild(document.createElement('second-app'));
  return new Aurelia().register(SecondNote, Registration.singleton(SecondService, SecondService)).app({ host, component: SecondApp }).start();
}
