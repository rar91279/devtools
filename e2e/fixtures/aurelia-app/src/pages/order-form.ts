// Its reactivity graph is the largest one of the fixtures, about 90 boxes; the Aurelia 1 app has the same component
export class OrderForm {
  customerName = 'Ada Lovelace';
  customerEmail = 'ada@example.com';
  customerPhone = '';
  company = 'Analytical Engines';
  vatNumber = '';
  street = 'Main Street';
  houseNumber = '12';
  postalCode = '10115';
  city = 'Berlin';
  country = 'DE';
  deliveryMethod = 'standard';
  deliveryDate = '';
  giftWrap = true;
  giftMessage = '';
  productName = 'Desk lamp';
  quantity = 3;
  unitPrice = 40;
  weight = 2;
  voucherCode = 'SPRING';
  voucherRate = 10;
  loyaltyPoints = 100;
  paymentMethod = 'transfer';
  cardHolder = '';
  iban = '';
  newsletter = false;
  acceptTerms = false;

  // Neither the template nor a getter reads these three, so nothing observes them
  internalNote = '';
  readonly limits = Object.freeze({ maxQuantity: 99, maxTotal: 5000 });
  readonly couriers = Object.freeze(['Post', 'Express']);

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
