import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { ServerResponse } from 'http';

function proxyOpts(target: string) {
  return {
    target,
    changeOrigin: true,
    on: {
      error(_err: Error, _req: unknown, res: unknown) {
        if (res instanceof ServerResponse && !res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'backend_unavailable' }));
        }
      },
    },
  };
}

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    host: 'localhost',
    port: 5173,
    proxy: {
      '/api': proxyOpts('http://localhost:3000'),
      '^/s/': proxyOpts('http://localhost:3000'),
    },
  },
});
