import { inlineView } from 'aurelia-framework';
import { element } from './element';

const OrderChat = element('order-chat', '<p class="chat">${status}, ${messages.length} messages</p>', class OrderChat {
  status = navigator.onLine ? 'Online' : 'Offline';
  messages = Array.from({ length: 1000 }, (_, i) => `Message ${i}`);

  attached() {
    window.addEventListener('online', this.update);
    window.addEventListener('offline', this.update);
  }

  detached() {
    window.removeEventListener('offline', this.update);
  }

  update = () => {
    this.status = navigator.onLine ? 'Online' : 'Offline';
  };
});

const OrderSummary = element('order-summary', '<p>Order 7, sent</p>', class OrderSummary {});

export const elements = [OrderChat, OrderSummary];

export class App {
  title = 'Order';
  open = false;
}
inlineView(`<template>
  <h1>\${title}</h1>
  <order-summary></order-summary>
  <button type="button" class="toggle" click.trigger="open = !open">Chat</button>
  <order-chat if="condition.bind: open; cache: false"></order-chat>
</template>`)(App);
