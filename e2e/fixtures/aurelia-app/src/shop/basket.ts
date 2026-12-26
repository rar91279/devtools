import { customElement } from 'aurelia';

@customElement({
  name: 'basket-lines',
  template: `
    <p repeat.for="line of lines" class="line">\${line.name}
      <button type="button" class="more" click.trigger="add(line)">+</button> \${line.quantity}
      <button type="button" class="remove" click.trigger="removeLine(line)">Remove</button>
    </p>`,
})
export class BasketLines {
  lines = [{ name: 'Notebook', quantity: 1 }, { name: 'Pencil', quantity: 2 }];

  add(line: { quantity: number }) {
    line.quantity++;
  }

  remove(line: { name: string; quantity: number }) {
    this.lines.splice(this.lines.indexOf(line), 1);
  }
}

@customElement({
  name: 'delivery-note',
  template: '<p>${text}</p>',
})
export class DeliveryNote {
  text = 'Delivered in 3 days';
}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <basket-lines></basket-lines>
    <delivery-note></delivery-note>`,
  dependencies: [BasketLines, DeliveryNote],
})
export class BasketApp {
  title = 'Basket';
}

export { BasketApp as App };
