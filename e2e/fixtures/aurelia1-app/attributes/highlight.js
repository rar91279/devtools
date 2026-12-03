export class Highlight {
  static get $resource() {
    return { type: 'attribute', name: 'highlight', bindables: ['color'] };
  }

  static inject = [Element];

  constructor(element) {
    this.element = element;
  }

  colorChanged(color) {
    this.element.style.backgroundColor = color;
  }

  bind() {
    this.colorChanged(this.color);
  }
}
