import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: './', // relativo para funcionar no file:// do Electron
  server: {
    port: 5173,
  },
})
