import { defineConfig } from 'vite';
import aurelia from '@aurelia/vite-plugin';

export default defineConfig({
  plugins: [aurelia()],
  build: {
    sourcemap: true,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
