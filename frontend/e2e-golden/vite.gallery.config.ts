import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Builds only the golden component gallery. It is not part of the app build (vite.config.ts has no such input).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { rollupOptions: { input: 'e2e-golden/gallery/index.html' } },
})
