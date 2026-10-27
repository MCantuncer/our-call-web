import { defineConfig } from '@playwright/test'

// The UI checks (e2e/ui.spec.ts): every page at phone and desktop widths, light and dark.
// Run `npm run build` first; the checks serve dist/ with `vite preview`.
const phone = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
const sizes = [
  { name: 'phone-360', viewport: { width: 360, height: 780 }, ...phone },
  { name: 'phone-390', viewport: { width: 390, height: 844 }, ...phone },
  { name: 'phone-430', viewport: { width: 430, height: 932 }, ...phone },
  { name: 'desktop-1280', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 },
]

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 4 : undefined,
  timeout: 60_000,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4175',
    trace: 'off',
    reducedMotion: 'reduce',
    timezoneId: 'Europe/Istanbul',
    locale: 'en-US',
    // A cloud container ships its own Chromium; CI installs Playwright's.
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: sizes.flatMap((s) =>
    (['light', 'dark'] as const).map((theme) => ({
      name: `${s.name}-${theme}`,
      use: { ...s, colorScheme: theme, theme },
    })),
  ),
  webServer: {
    command: 'npx vite preview --port 4175 --strictPort',
    url: 'http://localhost:4175',
    reuseExistingServer: !process.env.CI,
  },
})
