/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "sample" runs the app on the built-in sample day (development, UI checks); "live" reads /api/matchday. */
  readonly VITE_DATA?: 'sample' | 'live'
}
