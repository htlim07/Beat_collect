import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  publicDir: '.generated-public',
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => /\/node_modules\/(?:@firebase\/|firebase\/)/.test(id) ? 'firebase' : undefined,
      },
    },
  },
})
