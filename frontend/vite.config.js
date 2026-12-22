import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In development, Vite forwards API and WebSocket calls to the backend container,
// except recommendations, which go to the AI service (FastAPI).
// In production, the gateway does this job instead, and this file is not used.
const target = process.env.VITE_PROXY_TARGET ?? 'http://127.0.0.1:3001';
const aiTarget = process.env.VITE_AI_PROXY_TARGET ?? 'http://127.0.0.1:8000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,          // listen on all interfaces, so the container port is reachable
    port: 5173,
    proxy: {
      // Only /api/users/recommendations, with or without a final "/" and "?city=...".
      // Must stay before '/api': Vite uses the first rule that matches.
      '^/api/users/recommendations/?(\\?.*)?$': {
        target: aiTarget,
        // Like the gateway: drop the final "/" so FastAPI does not answer with a redirect.
        rewrite: (path) => path.replace('/api/users/recommendations/', '/api/users/recommendations'),
      },
      '/api': target,
      '/media': target,
      '/socket.io': { target, ws: true },   // ws: true allows the WebSocket upgrade
    },
  },
});


