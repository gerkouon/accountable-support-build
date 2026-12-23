import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

// Ports and a database of their own, so tests never touch a running app's data.
const FRONTEND_PORT = '5181'
const BACKEND_PORT = '8781'

export default defineConfig({
  testDir: 'e2e',
  // The tests share one database.
  workers: 1,
  use: { baseURL: `http://localhost:${FRONTEND_PORT}`, channel: 'chrome' },
  webServer: {
    command: 'node scripts/dev.mjs',
    url: `http://127.0.0.1:${BACKEND_PORT}/api/options`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      FRONTEND_PORT,
      BACKEND_PORT,
      SUPPORT_DB: join(tmpdir(), 'accountable-support-e2e.db'),
      SUPPORT_RESET: '1',
    },
  },
})
