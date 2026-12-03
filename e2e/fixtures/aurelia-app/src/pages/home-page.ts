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
  static dependencies = [ProbeLocaleValueConverter];

  heading = 'Home';
  msg = 'signalled';

  tick() {
    return `tick ${++ticks}`;
  }
}
