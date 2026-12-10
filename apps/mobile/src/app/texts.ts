/**
 * All user-facing text lives here, so a translation can be added later
 * without touching components.
 */
export const TEXTS = {
  appName: 'ClimbingHub',
  tabs: {
    log: 'Log',
    map: 'Map',
    profile: 'Profile',
  },
  log: {
    title: 'Climbing log',
    heatmapPlaceholder: 'Your climbing days will appear here as a yearly heatmap.',
  },
  map: {
    title: 'Map',
    placeholder: 'Crags and boulders you have climbed will appear here on a map.',
  },
  profile: {
    title: 'Profile',
    placeholder: 'Your grade pyramid and climbing statistics will appear here.',
  },
  apiStatus: {
    label: 'Server',
    loading: 'checking…',
    ok: 'online',
    degraded: 'online, database down',
    offline: 'offline',
  },
} as const;
