import { defineConfig } from '@playwright/test'

const url = 'http://127.0.0.1:5178'
export default defineConfig({
  testDir: './e2e',
  use: { baseURL: url, channel: process.env.DARPAN_TEST_BROWSER },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5178 --strictPort',
    url,
    timeout: 180000,
  },
})
