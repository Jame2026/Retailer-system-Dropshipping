import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
const port = Number(process.env.VITE_PORT || 5173);
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: { port, strictPort: true, host: true },
  optimizeDeps: { include: ['lucide-react', 'axios', 'react', 'react-dom', 'react-router-dom'] },
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.ts'], include: ['tests/**/*.test.tsx'], clearMocks: true, restoreMocks: true },
});
