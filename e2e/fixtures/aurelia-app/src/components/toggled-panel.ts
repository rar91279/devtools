const slow = new URLSearchParams(location.search).has('slow');

export class ToggledPanel {
  title = 'Toggled panel';
  selectedUser: { name: string } | null = null;
  picked = 0;

  attaching(): Promise<void> | void {
    if (slow) return new Promise((resolve) => setTimeout(resolve, 60));
  }

  pickUser(): void {
    this.selectedUser = { name: `User ${++this.picked}` };
  }

  renameUser(): void {
    if (this.selectedUser) this.selectedUser.name += '!';
  }
}
