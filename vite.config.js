import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { spawn } from 'node:child_process';

// Port of the Ocean Watch backend in development (override with API_PORT=... if 8787 is taken).
const API_PORT = process.env.API_PORT || '8787';

/** `npm run dev` also starts the Ocean Watch backend (server/index.js). */
function oceanWatchBackend() {
  let child;
  return {
    name: 'ocean-watch-backend',
    apply: 'serve',
    configureServer(server) {
      if (process.env.NO_BACKEND) return;
      child = spawn(process.execPath, ['server/index.js'], { stdio: 'inherit', env: { ...process.env, PORT: API_PORT } });
      server.httpServer?.once('close', () => child?.kill());
      process.once('exit', () => child?.kill());
    },
  };
}

export default defineConfig({
  plugins: [react(), oceanWatchBackend()],
  server: { port: 5173, open: false, proxy: { '/api': `http://localhost:${API_PORT}` } },
  preview: { proxy: { '/api': `http://localhost:${API_PORT}` } },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three', '@react-three/fiber', '@react-three/drei'],
          charts: ['recharts'],
          map: ['leaflet', 'react-leaflet'],
        },
      },
    },
  },
});
