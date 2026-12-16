import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  DEFAULT_LOCATION_VISIBILITY,
  checkParent,
  effectiveAccess,
  isWithin,
  type Access,
  type CreateLocationInput,
  type LocationDto,
  type PlaceRefDto,
  type UpdateLocationInput,
} from '@climbinghub/shared';
import { Types, type Model } from 'mongoose';
import {
  badRequest,
  escapeRegex,
  isDuplicateKeyError,
} from '../../common/errors.js';
import { toPlaceDto, toPlaceRef, type Lean } from '../mappers.js';
import { nameKey } from '../schemas/climb.schema.js';
import { Location } from '../schemas/location.schema.js';

const SEARCH_LIMIT = 50;
const CHILDREN_LIMIT = 500;

function effectiveOf(location: Lean<Location>): Access {
  return {
    visibility: location.effectiveVisibility,
    sensitive: location.effectiveSensitive,
  };
}

/**
 * The tree of places: creating places inside others, reading them with
 * their path, and who may see where they are.
 *
 * Storage pattern: array of ancestors. Each place keeps `parentId` and
 * `ancestors` (top first), so a subtree is one indexed query and a path is
 * one lookup. Access is inherited: each place stores its effective access
 * (`effectiveAccess()` in `packages/shared`), refreshed for the whole
 * subtree when a place changes, so `PinVisibilityPolicy` stays one filter.
 */
@Injectable()
export class PlacesService implements OnModuleInit {
  constructor(
    @InjectModel(Location.name) private readonly locations: Model<Location>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.migrate();
  }

  async create(
    userId: string,
    input: CreateLocationInput,
  ): Promise<LocationDto> {
    let parent: Lean<Location> | null = null;
    if (input.parentId !== undefined) {
      parent = await this.findById(input.parentId);
      if (!parent) throw badRequest('parentId', 'Unknown place.');
    }
    const rule = checkParent(
      input.type,
      parent && { type: parent.type, depth: parent.ancestors.length + 1 },
    );
    if (!rule.ok) throw badRequest('parentId', rule.message);

    const own: Access = {
      visibility: DEFAULT_LOCATION_VISIBILITY,
      sensitive: false,
    };
    const effective = effectiveAccess(own, parent ? [effectiveOf(parent)] : []);
    try {
      const created = await this.locations.create({
        name: input.name,
        type: input.type,
        createdBy: userId,
        ...(parent && {
          parentId: parent._id,
          ancestors: [...parent.ancestors, parent._id],
        }),
        visibility: own.visibility,
        sensitive: own.sensitive,
        effectiveVisibility: effective.visibility,
        effectiveSensitive: effective.sensitive,
      });
      const [dto] = await this.present([created.toObject()]);
      return dto!;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw badRequest(
          'name',
          `There is already a place called “${nameKey(input.name)}” here.`,
        );
      }
      throw error;
    }
  }

  /** Places by name; with `within`, only the places inside that one. */
  async search(query?: string, within?: string): Promise<LocationDto[]> {
    if (within !== undefined && !Types.ObjectId.isValid(within)) return [];
    const filter = {
      ...(query?.trim() && {
        name: { $regex: escapeRegex(query.trim()), $options: 'i' },
      }),
      ...(within !== undefined && { ancestors: new Types.ObjectId(within) }),
    };
    const found = await this.locations
      .find(filter)
      .sort({ name: 1 })
      .limit(SEARCH_LIMIT)
      .lean<Lean<Location>[]>();
    return this.present(found);
  }

  /** The places directly inside one, by name. */
  async children(id: Types.ObjectId): Promise<LocationDto[]> {
    if (!(await this.locations.exists({ _id: id })))
      throw new NotFoundException();
    const found = await this.locations
      .find({ parentId: id })
      .sort({ nameKey: 1 })
      .limit(CHILDREN_LIMIT)
      .lean<Lean<Location>[]>();
    return this.present(found);
  }

  /** Changes who may see where a place is; everything inside it follows. */
  async setAccess(
    userId: string,
    id: Types.ObjectId,
    input: UpdateLocationInput,
  ): Promise<LocationDto> {
    const place = await this.locations.findById(id).lean<Lean<Location>>();
    if (!place) throw new NotFoundException();
    if (place.createdBy !== userId) {
      throw new ForbiddenException([
        'access: Only the climber who added this place can change who sees it, for now.',
      ]);
    }
    await this.locations.updateOne(
      { _id: id },
      {
        $set: {
          ...(input.visibility !== undefined && {
            visibility: input.visibility,
          }),
          ...(input.sensitive !== undefined && { sensitive: input.sensitive }),
        },
      },
    );
    await this.refreshSubtree(id);
    const updated = await this.locations.findById(id).lean<Lean<Location>>();
    const [dto] = await this.present([updated!]);
    return dto!;
  }

  /** Whether `placeId` is the place `venueId` or inside it. */
  async isInside(
    placeId: Types.ObjectId,
    venueId: Types.ObjectId,
  ): Promise<boolean> {
    const place = await this.locations
      .findById(placeId, { ancestors: 1 })
      .lean<Lean<Location>>();
    return (
      place !== null &&
      isWithin(
        { id: String(place._id), ancestors: place.ancestors.map(String) },
        String(venueId),
      )
    );
  }

  /** A place and everything inside it. */
  async subtreeIds(id: Types.ObjectId): Promise<Types.ObjectId[]> {
    const inside = await this.locations
      .find({ ancestors: id }, { _id: 1 })
      .lean<{ _id: Types.ObjectId }[]>();
    return [id, ...inside.map((place) => place._id)];
  }

  /** Locations for the location endpoints, each with its path and access. */
  async present(locations: Lean<Location>[]): Promise<LocationDto[]> {
    const ids = [...new Set(locations.flatMap((l) => l.ancestors.map(String)))];
    const above = ids.length
      ? await this.locations
          .find({ _id: { $in: ids } }, { name: 1, type: 1 })
          .lean<Lean<Location>[]>()
      : [];
    const refs = new Map<string, PlaceRefDto>(
      above.map((place) => [String(place._id), toPlaceRef(place)]),
    );
    return locations.map((location) =>
      toPlaceDto(
        location,
        location.ancestors.flatMap((id) => refs.get(String(id)) ?? []),
      ),
    );
  }

  /**
   * Brings places saved before the hierarchy up to date: moves visibility
   * from the pin to the place and fills the tree and access fields. Runs at
   * start-up; a second run changes nothing. Returns how many it changed.
   */
  async migrate(): Promise<number> {
    const old = await this.locations.collection
      .find({
        $or: [
          { nameKey: { $exists: false } },
          { ancestors: { $exists: false } },
          { effectiveVisibility: { $exists: false } },
          { 'pin.visibility': { $exists: true } },
          { 'pin.sensitive': { $exists: true } },
        ],
      })
      .toArray();
    for (const place of old) {
      const visibility =
        place['visibility'] ??
        place['pin']?.visibility ??
        DEFAULT_LOCATION_VISIBILITY;
      const sensitive = place['sensitive'] ?? place['pin']?.sensitive ?? false;
      await this.locations.collection.updateOne(
        { _id: place._id },
        {
          $set: {
            nameKey: nameKey(String(place['name'])),
            ancestors: place['ancestors'] ?? [],
            visibility,
            sensitive,
            // Saved before places could nest: nothing above them to inherit from.
            effectiveVisibility: place['effectiveVisibility'] ?? visibility,
            effectiveSensitive: place['effectiveSensitive'] ?? sensitive,
          },
          $unset: { 'pin.visibility': '', 'pin.sensitive': '' },
        },
      );
    }
    return old.length;
  }

  /** Recomputes the effective access of a place and every place inside it. */
  private async refreshSubtree(rootId: Types.ObjectId): Promise<void> {
    const places = await this.locations
      .find({ $or: [{ _id: rootId }, { ancestors: rootId }] })
      .lean<Lean<Location>[]>();
    places.sort((a, b) => a.ancestors.length - b.ancestors.length);
    const root = places[0]!;
    const parent = root.parentId
      ? await this.locations.findById(root.parentId).lean<Lean<Location>>()
      : null;

    const effective = new Map<string, Access>();
    if (parent) effective.set(String(parent._id), effectiveOf(parent));
    const updates = [];
    for (const place of places) {
      const above = place.parentId
        ? effective.get(String(place.parentId))
        : undefined;
      const access = effectiveAccess(
        { visibility: place.visibility, sensitive: place.sensitive },
        above ? [above] : [],
      );
      effective.set(String(place._id), access);
      if (
        access.visibility !== place.effectiveVisibility ||
        access.sensitive !== place.effectiveSensitive
      ) {
        updates.push({
          updateOne: {
            filter: { _id: place._id },
            update: {
              $set: {
                effectiveVisibility: access.visibility,
                effectiveSensitive: access.sensitive,
              },
            },
          },
        });
      }
    }
    if (updates.length) await this.locations.bulkWrite(updates);
  }

  private async findById(id: string): Promise<Lean<Location> | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return this.locations.findById(id).lean<Lean<Location>>();
  }
}
