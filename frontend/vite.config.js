import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/auth': 'http://localhost:3000', '/software': 'http://localhost:3000', '/api': 'http://localhost:3000' } },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.js' },
})
