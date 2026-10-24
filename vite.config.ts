import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { handleAI } from './server/ai.js';

export default defineConfig(() => {
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        allowedHosts: ['terminal.local'],
      },
      plugins: [react(), {
        name: 'local-ai-api',
        configureServer(server) {
          server.middlewares.use('/api/ai', async (req, res) => {
            // Local preview never calls a provider or impersonates a hosted identity.
            const response = await handleAI(new Request('http://localhost/api/ai', { method: 'GET' }), {});
            res.statusCode = response.status;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            res.end(await response.text());
          });
        },
      }],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
