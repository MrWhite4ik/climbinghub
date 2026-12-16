import type { ConsensusResult } from '../grades/consensus.js';
import type { GradeFamily, GradeSystem } from '../grades/grades.js';
import type { SessionSummary } from './summary.js';
import type { LocationVisibility } from '../locations/visibility.js';

/** `board`: a training board such as a Kilter Board (climbs there have an angle). */
export const LOCATION_TYPES = ['crag', 'gym', 'board'] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

export const DISCIPLINES = ['boulder', 'sport', 'trad', 'top-rope'] as const;
export type Discipline = (typeof DISCIPLINES)[number];

/** `attempt` means not sent (yet); every other style is a send. */
export const ASCENT_STYLES = ['flash', 'onsight', 'redpoint', 'repeat', 'attempt'] as const;
export type AscentStyle = (typeof ASCENT_STYLES)[number];

export type Setting = 'outdoor' | 'indoor';

export function familyOf(discipline: Discipline): GradeFamily {
  return discipline === 'boulder' ? 'boulder' : 'route';
}

export function isSend(style: AscentStyle): boolean {
  return style !== 'attempt';
}

/** Crags are outdoor; gyms and training boards are indoor. */
export function settingFor(type: LocationType): Setting {
  return type === 'crag' ? 'outdoor' : 'indoor';
}

// Shapes the API sends to the app.

export interface GradeDto {
  label: string;
  system: GradeSystem;
  difficulty: number;
}

/** A location's place on the map, as a viewer who may see it gets it. */
export interface PinDto {
  lat: number;
  lng: number;
  /** Radius in metres at 95% confidence; absent for a pin placed on the map. */
  accuracyM?: number;
  visibility: LocationVisibility;
  sensitive: boolean;
  /** ISO date-time the pin was placed or last moved. */
  placedAt: string;
}

export interface LocationDto {
  id: string;
  name: string;
  type: LocationType;
  /**
   * Only present when the viewer may see the coordinates
   * (`canSeeCoordinates`). Search results and sessions leave it out.
   */
  pin?: PinDto;
}

/** A boulder or route: shared by everyone who climbs it. */
export interface ClimbDto {
  id: string;
  locationId: string;
  name: string;
  discipline: Discipline;
  setting: Setting;
  /** Wall angle in degrees, for climbs on a training board. */
  angle?: number;
  /** The grade it was created with (guidebook or setter). */
  grade: GradeDto;
  /** The grade to show: consensus once enough climbers voted. */
  consensus: ConsensusResult;
}

/** One person's log of a climb, inside a session. */
export interface AscentDto {
  id: string;
  sessionId: string;
  climb: ClimbDto;
  style: AscentStyle;
  attempts: number;
  suggestedGrade?: GradeDto;
  rating?: number;
  notes?: string;
  createdAt: string;
}

export interface SessionListItemDto {
  id: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  timeZone: string;
  location: LocationDto;
  durationMinutes?: number;
  notes?: string;
  summary: SessionSummary;
}

export interface SessionDto extends SessionListItemDto {
  ascents: AscentDto[];
}
