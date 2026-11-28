import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves the playground from a sub-path (/day-kit/); local dev stays at /.
  base: process.env['PLAYGROUND_BASE'] ?? '/',
  plugins: [react(), tailwindcss()],
})
