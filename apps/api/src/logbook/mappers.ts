import {
  consensusGrade,
  type AscentDto,
  type ClimbDto,
  type GradeDto,
  type LocationDto,
  type PinDto,
  type PlaceRefDto,
} from '@climbinghub/shared';
import type { Types } from 'mongoose';
import type { Ascent } from './schemas/ascent.schema.js';
import type { Climb } from './schemas/climb.schema.js';
import type { Location, Pin } from './schemas/location.schema.js';
import type { Session } from './schemas/session.schema.js';

/** A plain document as `.lean()` returns it. */
export type Lean<T> = T & { _id: Types.ObjectId };

export function toLocationDto(location: Lean<Location>): LocationDto {
  return { id: String(location._id), name: location.name, type: location.type };
}

/** A place as a link (in a path or a list of children). */
export function toPlaceRef(location: Lean<Location>): PlaceRefDto {
  return { id: String(location._id), name: location.name, type: location.type };
}

/** A location for the location endpoints: with its parent, path and access. */
export function toPlaceDto(
  location: Lean<Location>,
  path: PlaceRefDto[],
): LocationDto {
  return {
    ...toLocationDto(location),
    ...(location.parentId && { parentId: String(location.parentId) }),
    path,
    access: {
      visibility: location.visibility,
      sensitive: location.sensitive,
      effective: {
        visibility: location.effectiveVisibility,
        sensitive: location.effectiveSensitive,
      },
    },
  };
}

/**
 * A pin for the response. Only call it after `PinVisibilityPolicy.canSee()`
 * said yes. GeoJSON is [longitude, latitude]; the API speaks lat/lng.
 */
export function toPinDto(pin: Pin): PinDto {
  const [lng, lat] = pin.point.coordinates;
  return {
    lat,
    lng,
    ...(pin.accuracyM !== undefined && { accuracyM: pin.accuracyM }),
    placedAt: pin.placedAt.toISOString(),
  };
}

export function toClimbDto(
  climb: Lean<Climb>,
  votes: readonly number[],
): ClimbDto {
  return {
    id: String(climb._id),
    locationId: String(climb.locationId),
    name: climb.name,
    discipline: climb.discipline,
    setting: climb.setting,
    ...(climb.angle !== undefined && { angle: climb.angle }),
    grade: {
      label: climb.gradeLabel,
      system: climb.gradeSystem,
      difficulty: climb.difficulty,
    },
    consensus: consensusGrade(votes, climb.difficulty),
  };
}

export function toAscentDto(ascent: Lean<Ascent>, climb: ClimbDto): AscentDto {
  return {
    id: String(ascent._id),
    sessionId: String(ascent.sessionId),
    climb,
    style: ascent.style,
    attempts: ascent.attempts,
    ...(ascent.suggestedGrade && {
      suggestedGrade: toGradeDto(ascent.suggestedGrade),
    }),
    ...(ascent.rating !== undefined && { rating: ascent.rating }),
    ...(ascent.notes !== undefined && { notes: ascent.notes }),
    createdAt: ascent.createdAt.toISOString(),
  };
}

export function sessionFields(session: Lean<Session>, location: LocationDto) {
  return {
    id: String(session._id),
    date: session.date,
    timeZone: session.timeZone,
    location,
    ...(session.durationMinutes !== undefined && {
      durationMinutes: session.durationMinutes,
    }),
    ...(session.notes !== undefined && { notes: session.notes }),
  };
}

function toGradeDto(grade: GradeDto): GradeDto {
  return {
    label: grade.label,
    system: grade.system,
    difficulty: grade.difficulty,
  };
}
