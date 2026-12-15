import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Inlines the tiny (~4KB) loading-chase micro sprite sheet as a base64 CSS
 * custom property in index.html so the instant boot splash animates Yato
 * chasing Minchu on first paint (<100ms) with zero extra network round-trips.
 */
function inlineBootChaseSprite(): Plugin {
  const spritePath = path.resolve(process.cwd(), 'public/assets/sprites/ui/loading-chase.png');
  return {
    name: 'inline-boot-chase-sprite',
    transformIndexHtml(html) {
      if (!fs.existsSync(spritePath)) return html;
      const b64 = fs.readFileSync(spritePath).toString('base64');
      const styleTag = `<style id="boot-chase-vars">:root{--boot-chase-sheet:url("data:image/png;base64,${b64}");}</style>`;
      return html.replace('</head>', `    ${styleTag}\n  </head>`);
    },
  };
}

// Use relative base in production so GitHub Pages works cleanly under both
// root custom domains and /<repo-name>/ project pages without manual edits.
export default defineConfig({
  plugins: [react(), inlineBootChaseSprite()],
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom', 'react-dom/client', 'scheduler'],
        },
      },
    },
  },
});
