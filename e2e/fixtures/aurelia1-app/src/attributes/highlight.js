export class Highlight {
  static $resource = { type: 'attribute', name: 'highlight', aliases: ['hl'], bindables: ['color'] };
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
