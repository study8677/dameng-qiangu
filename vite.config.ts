import { defineConfig } from 'vitest/config'
import { loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd())
  const endpoint = env.VITE_AI_PROXY_URL
  const origin = endpoint && !/^\/(?!\/)/.test(endpoint) ? new URL(endpoint).origin : ''
  if (origin && !origin.startsWith('https://')) throw new Error('Use an HTTPS AI proxy')
  return {
    base: env.VITE_BASE_PATH || './',
    plugins: [
      react(),
      {
        name: 'production-csp',
        transformIndexHtml(html) {
          // React Refresh needs its development-only inline preamble.
          if (command !== 'build') {
            return html.replace(/<meta http-equiv="Content-Security-Policy"[^>]+>/, '')
          }
          return origin ? html.replace("connect-src 'self'", `connect-src 'self' ${origin}`) : html
        },
      },
    ],
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.ts',
      include: ['tests/unit/**/*.test.{ts,tsx}'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}', 'api/**/*.ts'],
        exclude: ['src/main.tsx', 'src/types.ts', 'src/**/*.d.ts', 'src/test/**'],
        reporter: ['text', 'html', 'json-summary'],
        thresholds: {
          statements: 90,
          branches: 85,
          functions: 90,
          lines: 90,
          'src/lib/**': { statements: 95, branches: 90, functions: 95, lines: 95 },
          'api/**': { statements: 90, branches: 85, functions: 95, lines: 90 },
          'src/**/*.tsx': { statements: 80, branches: 75, functions: 80, lines: 80 },
        },
      },
    },
  }
})
