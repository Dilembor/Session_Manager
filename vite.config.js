import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['PORT', 'PRM_']);
  const port = Number(env.PORT) || 5000;
  const host = env.PRM_HOST === '::1' ? '[::1]' : env.PRM_HOST || '127.0.0.1';
  const proxy = target => ({
    target: 'http://' + host + ':' + target,
    changeOrigin: true,
    ws: true,
  });
  return {
  plugins: [react()],
  server: {
    port: 3000,
    host: '127.0.0.1',
    strictPort: true,
    watch: {
      ignored: ['**/data/**', '**/database/bestiary/**', '**/database/spells/**', '**/.tmp-5etools-update/**'],
    },
    proxy: {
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
