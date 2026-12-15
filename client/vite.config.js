import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // The server builds the Google, X and GitHub callback URLs from the host it's asked for,
      // so it has to stay the app's address
      '/api': { target: 'http://localhost:5080', changeOrigin: false },
    },
  },
  test: {
    setupFiles: './src/test/setup.js',
    // The UI tests render the whole app, which is slow the first time
    testTimeout: 20000,
  },
})
