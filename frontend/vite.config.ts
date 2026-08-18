import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// The dev server proxies /api to the FastAPI backend so the frontend can use
// same-origin relative URLs (no CORS in dev, and identical paths in production).
//
// The target is configurable through VITE_API_TARGET so the storefront can be
// pointed at a backend on another port or another machine without editing this
// file. It defaults to a local backend on its usual port.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5188,
      proxy: {
        '/api': env.VITE_API_TARGET || 'http://localhost:8000',
      },
    },
  }
})
