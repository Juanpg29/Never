import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `npm run dev` necesita el servidor de salas en otra terminal: `npm run dev:servidor`.
const servidor = { target: 'http://127.0.0.1:8787', ws: true };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': servidor, '/parties': servidor } },
});
