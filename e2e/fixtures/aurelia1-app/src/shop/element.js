import { bindable, customElement, inlineView } from 'aurelia-framework';

/** Makes a class a custom element with the template and the bindables written beside it */
export function element(name, template, Type, bindables = []) {
  bindables.forEach((property) => bindable(property)(Type));
  inlineView(`<template>${template}</template>`)(Type);
  customElement(name)(Type);
  return Type;
}
