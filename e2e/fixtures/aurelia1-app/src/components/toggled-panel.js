export class ToggledPanel {
  constructor() {
    this.title = 'Toggled panel';
    this.selectedUser = null;
    this.picked = 0;
  }

  pickUser() {
    this.selectedUser = { name: `User ${++this.picked}` };
  }

  renameUser() {
    if (this.selectedUser) this.selectedUser.name += '!';
  }
}
