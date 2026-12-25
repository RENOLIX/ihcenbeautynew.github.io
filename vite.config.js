import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const file = (p) => fileURLToPath(new URL(p, import.meta.url));
const FIXED = { cloud: 'assets/cloud.js', account: 'assets/account.js' };

// Le site (public/) est copié tel quel ; Vite ne compile que l'admin et le lien boutique ↔ Firebase.
// Adresses relatives : marche dans un sous-dossier GitHub Pages comme avec un nom de domaine.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: ['es2020', 'chrome87', 'safari14', 'firefox85', 'edge88'],
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      input: { admin: file('./admin/index.html'), cloud: file('./src/shop/cloud.js'), account: file('./src/shop/account.js') },
      preserveEntrySignatures: 'exports-only',
      output: { entryFileNames: (c) => FIXED[c.name] || 'assets/app/[name]-[hash].js', chunkFileNames: 'assets/app/[name]-[hash].js', assetFileNames: 'assets/app/[name]-[hash][extname]' },
    },
  },
  server: { port: Number(process.env.PORT) || 5173, host: '127.0.0.1' },
});
