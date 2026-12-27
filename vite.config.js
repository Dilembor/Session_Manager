import { createServer } from 'node:http';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Share Vite's module graph while preserving separate browser storage per library.
function libraryOrigins() {
  return {
    name: 'prm-library-origins',
    configureServer(server) {
      const primary = server.httpServer;
      if (!primary) return;
      const route = req => {
        if (req.url.startsWith('/api/')) req.url = '/__coc' + req.url;
      };
      const secondary = createServer((req, res) => {
        route(req);
        server.middlewares(req, res);
      });
      secondary.on('upgrade', (req, ...args) => { route(req); primary.emit('upgrade', req, ...args); });
      primary.once('close', () => secondary.close());
      return new Promise((resolve, reject) => {
        secondary.once('error', reject);
        secondary.listen(3100, '127.0.0.1', () => resolve());
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['PORT', 'PRM_']);
  const port = Number(env.PORT) || 5000;
  const second = Number(env.PRM_COC_PORT) || (port > 65000 ? port - 100 : port + 100);
  const host = env.PRM_HOST === '::1' ? '[::1]' : env.PRM_HOST || '127.0.0.1';
  const proxy = target => ({
    target: 'http://' + host + ':' + target,
    changeOrigin: true,
    ws: true,
  });
  return {
  plugins: [react(), libraryOrigins()],
  server: {
    port: 3000,
    host: '127.0.0.1',
    strictPort: true,
    watch: {
      ignored: ['**/data/**', '**/database/bestiary/**', '**/database/spells/**', '**/.tmp-5etools-update/**'],
    },
    proxy: {
      '/__coc/api': { ...proxy(second), rewrite: path => path.slice(6) },
      '/api': proxy(port),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler'
      }
    }
  }
  };
});
