import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const cmsDir = path.resolve(rootDir, 'frontend-cms');
const outDir = path.resolve(rootDir, 'app_build/cms');

export default defineConfig({
  root: cmsDir,
  publicDir: path.resolve(cmsDir, 'public'),
  envDir: rootDir,
  plugins: [react(), tailwindcss()],
  build: {
    outDir,
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022',
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': cmsDir,
    },
  },
  server: {
    host: '0.0.0.0',
    port: Number(process.env.CMS_PORT) || 3001,
    allowedHosts: true as const,
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
    proxy: {
      '/api': process.env.API_URL || 'http://127.0.0.1:4000',
      '/media': process.env.API_URL || 'http://127.0.0.1:4000',
    },
  },
  preview: {
    host: '0.0.0.0',
    port: Number(process.env.CMS_PORT) || 3001,
    allowedHosts: true as const,
    headers: {
      'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
      'X-Content-Type-Options': 'nosniff',
    },
  },
});
