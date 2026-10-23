import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(() => {
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        allowedHosts: ['terminal.local'],
      },
      plugins: [react()],
      // AI is disabled until a server-side proxy is configured. Never embed keys in the browser.
      define: { 'process.env.API_KEY': JSON.stringify('') },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
