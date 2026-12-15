import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:5080',
    },
  },
  test: {
    setupFiles: './src/test/setup.js',
    // The UI tests render the whole app, which is slow the first time
    testTimeout: 20000,
  },
})
