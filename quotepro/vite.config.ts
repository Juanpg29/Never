import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// dist/assets lleva hash salvo site.js/site.css, que el Worker enlaza por nombre
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 2500,
    rollupOptions: { input: { app: 'app.html', site: 'src/site/site.ts' }, output: { entryFileNames: (c) => (c.name === 'site' ? 'assets/site.js' : 'assets/[name]-[hash].js'), assetFileNames: (a) => (a.names?.some((n) => n === 'site.css') ? 'assets/site.css' : 'assets/[name]-[hash][extname]') } },
  },
})
