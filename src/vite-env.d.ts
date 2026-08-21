/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_APP_NAME?: string
  readonly VITE_DEV_PORT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Injected at container start-up by `docker-entrypoint.sh` (see public/config.js). */
interface Window {
  __APP_CONFIG__?: Partial<Record<'VITE_API_BASE_URL' | 'VITE_APP_NAME', string>>
}
