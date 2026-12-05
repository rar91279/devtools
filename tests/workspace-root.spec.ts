import { describe, it, expect } from 'bun:test';
import { isLocalOrigin, parseDevtoolsJson, WORKSPACE_JSON_PATH } from '@/shared/workspace-root';

const json = (root: unknown) => JSON.stringify({ workspace: { root, uuid: '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f' } });

describe('isLocalOrigin', () => {
  it.each(['http://localhost:4173', 'https://app.localhost', 'http://127.0.0.1:8080', 'http://[::1]:3000'])('accepts %s', (origin) => {
    expect(isLocalOrigin(origin)).toBe(true);
  });

  it.each(['https://example.com', 'http://192.168.0.5', 'http://localhost.example.com', 'file://', 'null', 'chrome-extension://abc'])('rejects %s', (origin) => {
    expect(isLocalOrigin(origin)).toBe(false);
  });
});

describe('parseDevtoolsJson', () => {
  it.each(['C:\\dev\\my-app', 'C:/dev/my-app', '/home/me/my-app', 'D:\\work\\app\\'])('accepts %s', (root) => {
    expect(parseDevtoolsJson(json(root))).toBe(root);
  });

  it.each([
    ['a drive root', 'C:\\'],
    ['a bare drive', 'C:'],
    ['the file system root', '/'],
    ['a relative path', 'relative/path'],
    ['a parent segment', 'C:\\dev\\..\\x'],
    ['a dot segment', '/home/./me'],
    ['a UNC path', '\\\\server\\share'],
    ['a long path', `/${'a'.repeat(2000)}`],
    ['a number', 42],
  ])('rejects %s', (_, root) => {
    expect(parseDevtoolsJson(json(root))).toBeNull();
  });

  it('rejects bad JSON, a missing workspace and an oversized file', () => {
    expect(parseDevtoolsJson('{')).toBeNull();
    expect(parseDevtoolsJson(JSON.stringify({ root: 'C:\\dev' }))).toBeNull();
    expect(parseDevtoolsJson('null')).toBeNull();
    expect(parseDevtoolsJson(json('C:\\dev\\app') + ' '.repeat(17000))).toBeNull();
  });

  it('names the well-known path', () => {
    expect(WORKSPACE_JSON_PATH).toBe('/.well-known/appspecific/com.chrome.devtools.json');
  });
});
