import { valueConverter } from 'aurelia';

let ticks = 0;

@valueConverter('probeLocale')
export class ProbeLocaleValueConverter {
  readonly signals = ['locale'];

  toView(value: string) {
    return value;
  }
}

export class HomePage {
  heading = 'Home';
  msg = 'signalled';

  tick() {
    return `tick ${++ticks}`;
  }
}
