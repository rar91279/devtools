import { afterAll, describe, it, expect } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { OrderForm } from '../e2e/fixtures/aurelia-app/src/pages/order-form';
import { install } from '@/hook/install';
import { buildGraph, neighbours, ownId } from '@/panel/reactivity-graph/graph-model';
import { FlowChains } from '@/shared/flow-chains';
import type { DataFlowSnapshot } from '@/shared/types';
import { endEarlierHooks } from './helpers';

const read = (path: string) => readFileSync(resolve(import.meta.dir, '../e2e/fixtures', path), 'utf8').replaceAll('\r\n', '\n');
const template = read('aurelia-app/src/pages/order-form.html');
const v1 = read('aurelia1-app/src/pages/order-form.js');
const NOT_OBSERVED = ['internalNote', 'limits', 'couriers'];

const getters = Object.entries(Object.getOwnPropertyDescriptors(OrderForm.prototype)).filter(([, { get }]) => get).map(([name]) => name);
const readsOf = (getter: string) => [...new Set([...String(Object.getOwnPropertyDescriptor(OrderForm.prototype, getter)!.get).matchAll(/this\.(\w+)/g)].map(([, name]) => name))].sort();

/** Find in the graph is judged on this component, so its graph has to stay large and still be drawn */
describe('order-form of the test apps', () => {
  // else the hook goes on watching the apps of the spec files that follow
  afterAll(endEarlierHooks);

  it('has 40 properties, and a graph of 60 to 300 boxes that leads to canSubmit', async () => {
    const { hooks } = install({});
    const { appHost, stop, startPromise } = createFixture('<order-form></order-form>', class {}, [CustomElement.define({ name: 'order-form', template }, OrderForm), Registration.instance(IPlatform, PLATFORM)]);
    await startPromise;
    const flow = hooks.getDataFlow(hooks.getCustomElementInfo(appHost.querySelector('order-form')!, false)!.customElementInfo!.instanceId!) as DataFlowSnapshot;
    const model = buildGraph(new FlowChains(flow).rows, () => '');
    const own = model.nodes.filter((node) => node.property).map((node) => node.property);

    expect(own.length).toBe(40);
    expect(own).not.toContain('internalNote');
    expect(model.nodes.length).toBeGreaterThan(60);
    expect(model.nodes.length).toBeLessThan(300);
    const { from } = neighbours(model);
    expect(from.get(ownId('total'))).toEqual(expect.arrayContaining(['subtotal', 'discount', 'shipping', 'tax'].map(ownId)));
    expect(from.get(ownId('canSubmit'))).toContain(ownId('total'));
    await stop(true);
  });

  it('has a field that nothing observes a frozen object and a frozen list', () => {
    const form = new OrderForm();
    expect(NOT_OBSERVED.filter((name) => template.includes(name) || getters.some((getter) => readsOf(getter).includes(name)))).toEqual([]);
    expect([form.limits, form.couriers].every(Object.isFrozen)).toBe(true);
    const before = form.internalNote;
    form.submit();
    expect(form.internalNote).not.toBe(before);
  });

  it('is the same in the Aurelia 1 app, where every getter names what it reads', () => {
    const indent = (text: string) => text.replace(/^(?=.)/gm, '  ');
    expect(read('aurelia1-app/src/pages/order-form.html') === `<template>\n${indent(template)}</template>\n`).toBe(true);
    const fields = [...v1.slice(0, v1.indexOf('get customerLine')).matchAll(/^ {4}this\.(\w+) = /gm)].map(([, name]) => name);
    expect(fields).toEqual(Object.keys(new OrderForm()));
    const computed = Object.fromEntries([...v1.matchAll(/^ {2}(\w+): \[(.*)\],$/gm)].map(([, name, reads]) => [name, reads.replace(/[' ]/g, '').split(',').sort()]));
    expect(computed).toEqual(Object.fromEntries(getters.map((getter) => [getter, readsOf(getter)])));
  });
});
