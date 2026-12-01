import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { tmpdir } from 'os';
import { join } from 'path';

export default defineConfig({
  plugins: [react()],
  // Caché fuera de Dropbox: el sync bloquea node_modules/.vite y el
  // pre-bundling falla con EBUSY (mismo arreglo que la landing).
  cacheDir: join(tmpdir(), 'vite-cache-selvaggio-panel'),
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        // SheetJS aparte: solo se descarga al tocar "Exportar a Excel".
        manualChunks: (id) => (id.includes('node_modules/xlsx') ? 'xlsx' : 'index'),
      },
    },
    chunkSizeWarningLimit: 1200, // Firebase (pantallas de src/web/) suma ~600 kB
  },
});
