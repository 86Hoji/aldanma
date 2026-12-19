import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Shared fixtures live outside web/ so backend tests can validate the same files.
      '@contracts': fileURLToPath(new URL('../contracts', import.meta.url)),
    },
  },
  server: {
    fs: {
      // Allow the dev server to serve ../contracts/fixtures in mock mode.
      allow: ['..'],
    },
  },
});
