import { computedFrom } from 'aurelia-binding';

// The same component as in the Aurelia 2 app; its reactivity graph is the largest one of the fixtures, about 90 boxes
export class OrderForm {
  constructor() {
    this.customerName = 'Ada Lovelace';
    this.customerEmail = 'ada@example.com';
    this.customerPhone = '';
    this.company = 'Analytical Engines';
    this.vatNumber = '';
    this.street = 'Main Street';
    this.houseNumber = '12';
    this.postalCode = '10115';
    this.city = 'Berlin';
    this.country = 'DE';
    this.deliveryMethod = 'standard';
    this.deliveryDate = '';
    this.giftWrap = true;
    this.giftMessage = '';
    this.productName = 'Desk lamp';
    this.quantity = 3;
    this.unitPrice = 40;
    this.weight = 2;
    this.voucherCode = 'SPRING';
    this.voucherRate = 10;
    this.loyaltyPoints = 100;
    this.paymentMethod = 'transfer';
    this.cardHolder = '';
    this.iban = '';
    this.newsletter = false;
    this.acceptTerms = false;

    // Neither the template nor a getter reads these three, so nothing observes them
    this.internalNote = '';
    this.limits = Object.freeze({ maxQuantity: 99, maxTotal: 5000 });
    this.couriers = Object.freeze(['Post', 'Express']);
  }

  get customerLine() {
    return [this.customerName, this.company].filter(Boolean).join(', ');
  }

  get hasCustomer() {
    return [this.customerName, this.customerEmail].every(Boolean);
  }

  get fullAddress() {
    return `${this.street} ${this.houseNumber}, ${this.postalCode} ${this.city}, ${this.country}`;
  }

  get hasAddress() {
    return [this.street, this.postalCode, this.city].every(Boolean);
  }

  get hasPayment() {
    return [this.cardHolder, this.iban].every(Boolean) || this.paymentMethod === 'transfer';
  }

  get subtotal() {
    return this.quantity * this.unitPrice;
  }

  get discount() {
    return (this.subtotal * this.voucherRate) / 100 + this.loyaltyPoints * 0.01;
  }

  get shipping() {
    return this.weight * (this.deliveryMethod === 'express' ? 4 : 2) * (this.country === 'DE' ? 1 : 2);
  }

  get giftCost() {
    return this.giftWrap ? 3 : 0;
  }

  get taxRate() {
    return [this.country !== 'DE', this.vatNumber].every(Boolean) ? 0 : 19;
  }

  get tax() {
    return ((this.subtotal - this.discount + this.shipping) * this.taxRate) / 100;
  }

  get total() {
    return this.subtotal - this.discount + this.shipping + this.giftCost + this.tax;
  }

  get canSubmit() {
    return [this.total > 0, this.hasCustomer, this.hasAddress, this.hasPayment, this.acceptTerms].every(Boolean);
  }

  get summary() {
    return `${this.customerLine}: ${this.total.toFixed(2)} EUR to ${this.fullAddress}`;
  }

  submit() {
    this.internalNote = `${this.total > this.limits.maxTotal ? 'Check' : 'Sent'} at ${performance.now()}`;
  }
}

const reads = {
  customerLine: ['customerName', 'company'],
  hasCustomer: ['customerName', 'customerEmail'],
  fullAddress: ['street', 'houseNumber', 'postalCode', 'city', 'country'],
  hasAddress: ['street', 'postalCode', 'city'],
  hasPayment: ['cardHolder', 'iban', 'paymentMethod'],
  subtotal: ['quantity', 'unitPrice'],
  discount: ['subtotal', 'voucherRate', 'loyaltyPoints'],
  shipping: ['weight', 'deliveryMethod', 'country'],
  giftCost: ['giftWrap'],
  taxRate: ['country', 'vatNumber'],
  tax: ['subtotal', 'discount', 'shipping', 'taxRate'],
  total: ['subtotal', 'discount', 'shipping', 'giftCost', 'tax'],
  canSubmit: ['total', 'hasCustomer', 'hasAddress', 'hasPayment', 'acceptTerms'],
  summary: ['customerLine', 'total', 'fullAddress'],
};
for (const [name, names] of Object.entries(reads)) computedFrom(...names)(OrderForm.prototype, name, Object.getOwnPropertyDescriptor(OrderForm.prototype, name));
