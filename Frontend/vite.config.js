import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // in dev the api runs on 5000, so forward /api calls to it
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
