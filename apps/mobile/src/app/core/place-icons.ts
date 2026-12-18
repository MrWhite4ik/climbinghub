import type { LocationType } from '@climbinghub/shared';

/**
 * Our own icon for each kind of place (24 × 24, drawn with the text colour,
 * so it follows light and dark mode). Used in lists through ion-icon and
 * inside the map markers.
 */
export const PLACE_ICONS: Record<LocationType, string> = {
  // A region outline with a peak.
  area: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8 9 4.5l6 1.5 5 3-1 7.5-5.5 4-6-1.5L4 15z" stroke-dasharray="2.4 2.2"/><path d="M8 15l3-4.5 1.8 2.6 1.4-1.8L17 15"/></svg>',
  // A cliff band with cracks.
  crag: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 20.5h19"/><path d="M4 20.5V9l3-4 3.5 2.5L14 3.5l3.5 4L20 9.5v11"/><path d="M8.5 11v5.5M13.5 9v8M17 12v4"/></svg>',
  // A flag marking part of a crag.
  sector:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21V3.5"/><path d="M6 4.5h11l-2.8 3.75L17 12H6"/><path d="M3.5 21h5"/></svg>',
  // A faceted block on the ground.
  boulder:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 19.5h19"/><path d="M3.5 19.5 5 13.5 8.5 9l5-2 4.5 2.5 2.5 5 .5 4.5"/><path d="M8.5 9l2 4.5-1 6M10.5 13.5l6.5-1.5"/></svg>',
  // A face with a line of bolts.
  wall: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 21 4.5 3h12L19.5 21z"/><circle cx="10" cy="17.5" r="1" fill="currentColor" stroke="none"/><circle cx="11.2" cy="13.5" r="1" fill="currentColor" stroke="none"/><circle cx="10.6" cy="9.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="6" r="1" fill="currentColor" stroke="none"/></svg>',
  // A building with holds inside.
  gym: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 4l9 6.5V20.5H3z"/><circle cx="9" cy="16.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="12.5" cy="13" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="1.1" fill="currentColor" stroke="none"/><circle cx="9.5" cy="11.8" r="1.1" fill="currentColor" stroke="none"/></svg>',
  // A training board: a grid of holds above the kicker.
  board:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="14.5" rx="1.5"/><path d="M2.5 21h19M6 17.5 4.5 21M18 17.5l1.5 3.5"/><circle cx="8" cy="6.5" r="0.95" fill="currentColor" stroke="none"/><circle cx="12" cy="6.5" r="0.95" fill="currentColor" stroke="none"/><circle cx="16" cy="6.5" r="0.95" fill="currentColor" stroke="none"/><circle cx="8" cy="10.25" r="0.95" fill="currentColor" stroke="none"/><circle cx="12" cy="10.25" r="0.95" fill="currentColor" stroke="none"/><circle cx="16" cy="10.25" r="0.95" fill="currentColor" stroke="none"/><circle cx="8" cy="14" r="0.95" fill="currentColor" stroke="none"/><circle cx="12" cy="14" r="0.95" fill="currentColor" stroke="none"/><circle cx="16" cy="14" r="0.95" fill="currentColor" stroke="none"/></svg>',
};

/**
 * The icon as a data URL for `addIcons()`. ion-icon reads ";utf8," data URLs
 * by parsing them as HTML, so the SVG goes in as plain text, not
 * percent-encoded (the same form as Ionicons' own icons).
 */
export function placeIconUrl(type: LocationType): string {
  return `data:image/svg+xml;utf8,${PLACE_ICONS[type]}`;
}
