import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { handleRaw } from './server/proxy';

const proxy = {
  name: 'market-proxy',
  configureServer(s: any) { s.middlewares.use('/api/raw', handleRaw); },
  configurePreviewServer(s: any) { s.middlewares.use('/api/raw', handleRaw); },
};
export default defineConfig({ plugins: [react(), proxy] });
