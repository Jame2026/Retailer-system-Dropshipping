import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const appMode = process.env.VITE_APP_MODE || 'all';
const port = Number(process.env.VITE_PORT || (appMode === 'admin' ? 3001 : 3000));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port,
    strictPort: true,
    host: true,
  },
  optimizeDeps: {
    include: ['lucide-react', 'axios', 'react', 'react-dom', 'react-router-dom'],
  },
});
