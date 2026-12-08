// ?collections: a Map and a Set that change without a property change, for the inspector's Map and Set compare
export class CollectionsPage {
  constructor() {
    this.roles = new Map([['admin', 1], ['user', 3]]);
    this.tags = new Set(['red']);
    this.added = 0;
  }

  addRole() {
    this.roles.set(`role${++this.added}`, this.added);
  }

  addTag() {
    this.tags.add(`tag${++this.added}`);
  }
}
