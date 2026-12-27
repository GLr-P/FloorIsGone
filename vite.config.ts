import { defineConfig } from 'vite'
export default defineConfig({ oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } }, build: { outDir: 'dist', assetsDir: 'files', target: 'es2022', chunkSizeWarningLimit: 4000 } } as never)
