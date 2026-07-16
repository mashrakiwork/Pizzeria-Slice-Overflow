import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The dev server proxies /api to the FastAPI backend so the frontend can use
// same-origin relative URLs (no CORS in dev, and identical paths in production).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5188,
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
