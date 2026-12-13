import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The built page is served by the Python server; in development the API calls are forwarded to it.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:49980' } },
  build: { outDir: 'dist', emptyOutDir: true },
})
