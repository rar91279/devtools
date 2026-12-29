export class DraftPage {
  constructor() {
    this.unsaved = true;
  }

  canDeactivate() {
    return !this.unsaved;
  }
}
