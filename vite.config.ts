import { defineConfig } from 'vite';

export default defineConfig({
  base: '/BotCraft/',
  server: {
    port: 5173,
    open: true,
    headers: {
      // utile se in futuro servono SharedArrayBuffer / threading
    },
  },
  optimizeDeps: {
    exclude: ['pyodide'],
  },
  assetsInclude: ['**/*.wasm'],
});
