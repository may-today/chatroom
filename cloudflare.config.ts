import { bindings, defineConfig, exports } from 'cf/config'
import * as entrypoint from './src/worker/index.ts' with { type: 'cf-worker' }

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'mayday-chatroom',
    compatibilityDate: '2026-12-01',
    entrypoint,
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*', '/toulou'],
    },
    observability: { enabled: true },
    env: {
      // Opening hours in TIMEZONE local time: "start-end" ranges joined by commas, may wrap midnight.
      // Empty string = always open (the default under `cf dev`). History is cleared whenever the room closes.
      OPEN_HOURS: bindings.text(mode === 'development' ? '' : '10-2'),
      TIMEZONE: bindings.text('Asia/Shanghai'),
      // Room-wide cap on broadcast chat messages per second.
      MAX_BROADCAST_PER_SEC: bindings.text('5'),
      // Bearer token for /api/admin/* (keyword list, message removal); admin is disabled while empty.
      ADMIN_TOKEN: bindings.secret(),
    },
    exports: {
      ChatRoom: exports.durableObject({ storage: 'sqlite' }),
    },
  },
}))
