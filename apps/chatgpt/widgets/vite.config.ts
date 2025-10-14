import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        'schematic-widget': resolve(__dirname, 'src/schematic-widget/index.html'),
        'symbol-widget': resolve(__dirname, 'src/symbol-widget/index.html'),
      },
      output: {
        entryFileNames: '[name]-[hash].js',
        chunkFileNames: '[name]-[hash].js',
        assetFileNames: '[name]-[hash].[ext]'
      }
    },
    outDir: '../../../backend/static/widgets',
    emptyOutDir: true,
  },
  base: '/static/widgets/'
});

