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
  gradeConverter: {
    title: 'Grade converter',
    families: { boulder: 'Boulder', route: 'Route' },
    inputLabel: 'Grade',
    placeholders: { boulder: 'e.g. 7c+, V5 or 6C/6C+', route: 'e.g. 7a, 5.11d or 6c/6c+' },
    scales: { font: 'Font', v: 'V-scale', french: 'French', yds: 'YDS' },
    readAs: 'Read as',
    difficulty: 'Difficulty number',
    errors: {
      empty: '',
      unknown: 'Not a grade we know.',
      'not-adjacent': 'A slash grade needs two neighbouring grades, like 6C/6C+.',
      'mixed-systems': 'Use the same scale on both sides of the slash.',
    },
    fullTable: 'Full conversion table',
  },
  apiStatus: {
    label: 'Server',
    loading: 'checking…',
    ok: 'online',
    degraded: 'online, database down',
    offline: 'offline',
  },
} as const;
