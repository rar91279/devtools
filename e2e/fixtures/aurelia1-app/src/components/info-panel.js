// Its slot has default content with a component; panels-page shows it once with it and once filled
export class InfoPanel {
  constructor() {
    this.title = 'Info';
    this.hint = 'Default help';
  }

  more() {
    this.hint += '!';
  }
}
