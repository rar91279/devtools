import { describe, it, expect } from 'bun:test';
import { FRAMEWORK_RESOURCES } from '@/hook/framework-names';

describe('FRAMEWORK_RESOURCES', () => {
  it('holds the resources Aurelia 2 and its plugins register, by kind and name', () => {
    const pinned = [
      'custom-attribute:if', 'custom-attribute:else', 'custom-attribute:repeat', 'custom-attribute:with',
      'custom-attribute:switch', 'custom-attribute:case', 'custom-attribute:default-case',
      'custom-attribute:promise', 'custom-attribute:pending', 'custom-attribute:then', 'custom-attribute:catch',
      'custom-attribute:focus', 'custom-attribute:show', 'custom-attribute:hide', 'custom-attribute:portal',
      'custom-element:au-compose', 'custom-element:au-slot',
      'value-converter:sanitize',
      'binding-behavior:debounce', 'binding-behavior:throttle', 'binding-behavior:signal',
      'binding-behavior:oneTime', 'binding-behavior:toView', 'binding-behavior:fromView', 'binding-behavior:twoWay',
      'binding-behavior:attr', 'binding-behavior:self', 'binding-behavior:updateTrigger',
      'custom-attribute:load', 'custom-attribute:href', 'custom-element:au-viewport',
      'value-converter:t', 'binding-behavior:t', 'value-converter:df', 'binding-behavior:df',
      'value-converter:nf', 'binding-behavior:nf', 'value-converter:rt', 'binding-behavior:rt',
      'binding-behavior:validate', 'custom-attribute:validation-errors', 'custom-element:validation-container',
      'binding-behavior:state', 'custom-attribute:virtual-repeat',
    ];
    expect(pinned.filter((key) => !FRAMEWORK_RESOURCES.has(key))).toEqual([]);
  });

  it('holds no binding commands and no app names', () => {
    expect(FRAMEWORK_RESOURCES.has('binding-command:bind')).toBe(false);
    expect([...FRAMEWORK_RESOURCES].filter((key) => !/^(custom-element|custom-attribute|value-converter|binding-behavior):[\w-]+$/.test(key))).toEqual([]);
  });
});
