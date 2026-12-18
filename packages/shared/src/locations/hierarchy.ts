import type { LocationType } from '../logbook/model.js';
import type { LocationVisibility } from './visibility.js';

/** Area › crag › sector › boulder › … : deeper nesting is refused. */
export const MAX_DEPTH = 6;

/**
 * Where each kind of place may sit. `null` in the list means "on its own"
 * (no parent). One table, so the app's forms and the API agree.
 */
const PARENTS: Record<LocationType, { allowed: readonly (LocationType | null)[]; message: string }> = {
  area: { allowed: [null, 'area'], message: 'An area belongs to another area, or stands on its own.' },
  crag: { allowed: [null, 'area'], message: 'A crag belongs to an area, or stands on its own.' },
  sector: { allowed: ['crag'], message: 'A sector belongs to a crag.' },
  boulder: { allowed: ['crag', 'sector'], message: 'A boulder belongs to a crag or a sector.' },
  wall: { allowed: ['crag', 'sector'], message: 'A wall belongs to a crag or a sector.' },
  gym: { allowed: [null], message: 'A gym stands on its own.' },
  board: { allowed: [null], message: 'A board stands on its own.' },
};

/** The parent a new place would go under: its kind and its level (1 = top). */
export interface ParentInfo {
  type: LocationType;
  depth: number;
}

/** Whether a place of `type` may sit under `parent` (null: at the top). */
export function checkParent(type: LocationType, parent: ParentInfo | null): { ok: true } | { ok: false; message: string } {
  const rule = PARENTS[type];
  if (!rule.allowed.includes(parent?.type ?? null)) return { ok: false, message: rule.message };
  if (parent && parent.depth + 1 > MAX_DEPTH) {
    return { ok: false, message: `Places can be nested at most ${MAX_DEPTH} levels deep.` };
  }
  return { ok: true };
}

/** The order "add inside" offers kinds of place in: the most common first. */
const CHILD_ORDER: readonly LocationType[] = ['crag', 'sector', 'boulder', 'wall', 'area', 'gym', 'board'];

/** The kinds of place that may be added inside a place of `type`, most common first. */
export function childTypes(type: LocationType): LocationType[] {
  return CHILD_ORDER.filter((child) => PARENTS[child].allowed.includes(type));
}

/** Places a climbing session can take place at (not a single boulder or wall). */
export function isVenue(type: LocationType): boolean {
  return type !== 'boulder' && type !== 'wall';
}

/** Every place has a spot on the map except a training board (it's a kind of wall, anywhere). */
export function isPinnable(type: LocationType): boolean {
  return type !== 'board';
}

/** A place in the tree: its id and its ancestors' ids, root first. */
export interface TreePlace {
  id: string;
  ancestors: readonly string[];
}

/** Whether `place` is the place `id` or somewhere below it. */
export function isWithin(place: TreePlace, id: string): boolean {
  return place.id === id || place.ancestors.includes(id);
}

/** Who may see where a place is. */
export interface Access {
  visibility: LocationVisibility;
  sensitive: boolean;
}

const RESTRICTION: Record<LocationVisibility, number> = { public: 0, crew: 1, private: 2 };

/**
 * A place's access once its ancestors are taken into account: the most
 * restrictive visibility on the way down wins, and everything inside a
 * sensitive area is sensitive.
 */
export function effectiveAccess(own: Access, ancestors: readonly Access[]): Access {
  return ancestors.reduce<Access>(
    (access, above) => ({
      visibility: RESTRICTION[above.visibility] > RESTRICTION[access.visibility] ? above.visibility : access.visibility,
      sensitive: access.sensitive || above.sensitive,
    }),
    own,
  );
}
