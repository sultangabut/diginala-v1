import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const tokoDir = path.resolve(rootDir, 'frontend-toko');
const outDir = path.resolve(rootDir, 'app_build/toko');

export default defineConfig({
  root: tokoDir,
  publicDir: path.resolve(tokoDir, 'public'),
  envDir: rootDir,
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'copy-unbundled-src-assets',
      apply: 'build',
      closeBundle(error?: Error): void {
        if (error) return;
        const srcAssets = path.resolve(tokoDir, 'src/assets');
        const distAssets = path.resolve(outDir, 'src/assets');
        if (fs.existsSync(outDir) && fs.existsSync(srcAssets)) {
          fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
        }
      },
    },
  ],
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
      '@': tokoDir,
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true as const,
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
