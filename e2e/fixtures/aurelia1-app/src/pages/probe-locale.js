export class ProbeLocaleValueConverter {
  static $resource = { type: 'valueConverter', name: 'probeLocale' };

  toView(value) {
    return value;
  }
}
