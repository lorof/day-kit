import { defineConfig } from 'vite'

export default defineConfig({
  base: process.env['EXAMPLE_BASE'] ?? '/',
})
