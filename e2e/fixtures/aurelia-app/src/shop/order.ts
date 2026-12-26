import { customElement } from 'aurelia';

@customElement({
  name: 'order-chat',
  template: '<p class="chat">${status}, ${messages.length} messages</p>',
})
export class OrderChat {
  status = navigator.onLine ? 'Online' : 'Offline';
  messages = Array.from({ length: 1000 }, (_, i) => `Message ${i}`);

  attached() {
    window.addEventListener('online', this.update);
    window.addEventListener('offline', this.update);
  }

  detaching() {
    window.removeEventListener('offline', this.update);
  }

  private readonly update = () => {
    this.status = navigator.onLine ? 'Online' : 'Offline';
  };
}

@customElement({ name: 'order-summary', template: '<p>Order 7, sent</p>' })
export class OrderSummary {}

@customElement({
  name: 'app',
  template: `
    <h1>\${title}</h1>
    <order-summary></order-summary>
    <button type="button" class="toggle" click.trigger="open = !open">Chat</button>
    <order-chat if="value.bind: open; cache: false"></order-chat>`,
  dependencies: [OrderChat, OrderSummary],
})
export class OrderApp {
  title = 'Order';
  open = false;
}

export { OrderApp as App };
