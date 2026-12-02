// Registers a DOM (happy-dom) on globalThis before any spec loads; bun test has no jsdom environment.
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });
