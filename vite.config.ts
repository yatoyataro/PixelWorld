import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use relative base in production so GitHub Pages works cleanly under both
// root custom domains and /<repo-name>/ project pages without manual edits.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
});
