import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: Number(env.VITE_DEV_PORT ?? 5173),
      host: true,
      strictPort: false,
    },
    preview: {
      port: 4173,
      host: true,
    },
    build: {
      outDir: 'dist',
      sourcemap: mode !== 'production',
      chunkSizeWarningLimit: 900,
      /**
       * No `manualChunks`.
       *
       * Hand-splitting vendor code into "long-lived" chunks looks like a free caching
       * win, but it breaks React: forcing `react` into its own chunk separates it from
       * modules that touch its namespace at init time, and Rollup can then evaluate them
       * in the wrong order. The symptom is a blank page and
       * `TypeError: Cannot set properties of undefined (setting 'Activity')`.
       *
       * Rollup's default chunking is order-correct by construction, and the routes are
       * already lazily imported, so each page (and Recharts with the report pages) still
       * loads on demand. That is where the real win was anyway.
       */
    },
  }
})
