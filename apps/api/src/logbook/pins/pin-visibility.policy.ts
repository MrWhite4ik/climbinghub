import { Injectable } from '@nestjs/common';
import { canSeeCoordinates } from '@climbinghub/shared';
import type { QueryFilter } from 'mongoose';
import type { Location } from '../schemas/location.schema.js';

/**
 * Who may see a location's coordinates.
 *
 * Pattern: Specification / Policy. The rule itself is `canSeeCoordinates()`
 * in `packages/shared`; this class gives it the two forms the API needs:
 *
 * - `canSee()` checks one location that is already loaded, e.g. before
 *   putting its pin into a response.
 * - `visibleTo()` is the same rule as a MongoDB filter. Every query that
 *   uses coordinates (distance search, map area) must include it, so
 *   hidden pins never take part. Filtering afterwards is not enough: the
 *   order of a distance search would still give hidden pins away.
 *
 * Both read the place's effective access (inherited from the places above
 * it, see `PlacesService`) and fail closed: a place without an explicit
 * effective `public` visibility and `sensitive: false` counts as hidden. The e2e test
 * `test/pin-visibility.e2e-spec.ts` checks that the two forms agree.
 */
@Injectable()
export class PinVisibilityPolicy {
  canSee(
    location: Pick<
      Location,
      'createdBy' | 'pin' | 'effectiveVisibility' | 'effectiveSensitive'
    >,
    viewerId: string | undefined,
  ): boolean {
    if (!location.pin) return false;
    return canSeeCoordinates(
      {
        createdBy: location.createdBy,
        visibility: location.effectiveVisibility,
        sensitive: location.effectiveSensitive,
      },
      viewerId,
    );
  }

  /** Matches the pinned locations whose coordinates `viewerId` may see. */
  visibleTo(viewerId: string | undefined): QueryFilter<Location> {
    const pinned = { pin: { $exists: true } };
    const publicPin = {
      effectiveVisibility: 'public',
      effectiveSensitive: false,
    } as const;
    if (viewerId === undefined) return { ...pinned, ...publicPin };
    return { ...pinned, $or: [{ createdBy: viewerId }, publicPin] };
  }
}
