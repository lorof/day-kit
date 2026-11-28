import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Served from /day-kit/registry/ on GitHub Pages; local dev stays at /.
  base: process.env['REGISTRY_BASE'] ?? '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      // Registry sources import each other as @/registry/…, like the shadcn CLI expects.
      {
        find: /^@\/registry\//,
        replacement: fileURLToPath(new URL('./registry/', import.meta.url)),
      },
      { find: /^@\//, replacement: fileURLToPath(new URL('./src/', import.meta.url)) },
    ],
  },
})
