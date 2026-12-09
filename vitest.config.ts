import path from 'path'
import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts so unit tests skip the PWA/Tailwind plugins.
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
  },
})
