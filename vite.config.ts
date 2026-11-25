import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'path';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src')
    }
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        // 可通过 ADMIN_PROXY 指向本地临时后端，避免和 IDE 里跑的实例抢 8080
        target: process.env.ADMIN_PROXY || 'http://localhost:8080',
        changeOrigin: true
      }
    }
  }
});
