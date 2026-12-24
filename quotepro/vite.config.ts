import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// dist/assets lleva hash salvo site.js/site.css, que el Worker enlaza por nombre
export default defineConfig({
  plugins: [{ name: 'precache', generateBundle(_, b) { this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(Object.keys(b).filter((f) => /^assets\/(?!ceo|site)[\w.-]+\.(js|css|woff2)$/.test(f)).map((f) => '/' + f)) }) } }, react()],
  build: {
    target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 2500,
    rollupOptions: { input: { app: 'app.html', site: 'src/site/site.ts' }, output: { entryFileNames: (c) => (c.name === 'site' ? 'assets/site.js' : 'assets/[name]-[hash].js'), assetFileNames: (a) => (a.names?.some((n) => n === 'site.css') ? 'assets/site.css' : 'assets/[name]-[hash][extname]') } },
  },
})
