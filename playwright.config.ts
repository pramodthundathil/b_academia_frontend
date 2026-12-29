import { defineConfig } from '@playwright/test'

// Needs the container setup running (docs/liveclass/LOCAL_SETUP.md) and Google Chrome.
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL: process.env.E2E_URL ?? 'http://localhost:5180',
    channel: 'chrome',
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--auto-select-desktop-capture-source=Entire screen'],
    },
    screenshot: 'only-on-failure',
  },
})
