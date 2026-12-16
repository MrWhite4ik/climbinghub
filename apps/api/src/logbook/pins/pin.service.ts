import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  DEFAULT_LOCATION_VISIBILITY,
  roundCoordinate,
  type LocationDto,
  type SetPinInput,
} from '@climbinghub/shared';
import type { Model, Types } from 'mongoose';
import { toLocationDto, toPinDto, type Lean } from '../mappers.js';
import { Location, type Pin } from '../schemas/location.schema.js';
import { PinVisibilityPolicy } from './pin-visibility.policy.js';

/** Enough for a whole region on the map; a map-area query comes with "near me". */
const PINNED_LIMIT = 1000;

/**
 * Places, moves and removes location pins, and reads locations with the
 * pin each viewer may see. Every read goes through `PinVisibilityPolicy`:
 * single locations through `canSee()`, lists through `visibleTo()` inside
 * the query.
 */
@Injectable()
export class PinService {
  constructor(
    @InjectModel(Location.name) private readonly locations: Model<Location>,
    private readonly visibility: PinVisibilityPolicy,
  ) {}

  async findOne(viewerId: string, id: Types.ObjectId): Promise<LocationDto> {
    const location = await this.locations.findById(id).lean<Lean<Location>>();
    if (!location) throw new NotFoundException();
    return this.present(location, viewerId);
  }

  async findPinned(viewerId: string): Promise<LocationDto[]> {
    const locations = await this.locations
      .find(this.visibility.visibleTo(viewerId))
      .sort({ name: 1 })
      .limit(PINNED_LIMIT)
      .lean<Lean<Location>[]>();
    return locations.map((location) => this.present(location, viewerId));
  }

  /**
   * Places or moves the pin. Visibility and the sensitive flag keep their
   * current values unless given; the accuracy always belongs to the new
   * position (a pin placed on the map has none).
   */
  async setPin(
    userId: string,
    id: Types.ObjectId,
    input: SetPinInput,
  ): Promise<LocationDto> {
    const current = await this.editable(userId, id);
    const pin: Pin = {
      point: {
        type: 'Point',
        coordinates: [roundCoordinate(input.lng), roundCoordinate(input.lat)],
      },
      ...(input.accuracyM !== undefined && { accuracyM: input.accuracyM }),
      visibility:
        input.visibility ??
        current.pin?.visibility ??
        DEFAULT_LOCATION_VISIBILITY,
      sensitive: input.sensitive ?? current.pin?.sensitive ?? false,
      placedAt: new Date(),
    };
    // `createdBy` again in the filter: the check and the write are one step.
    const updated = await this.locations
      .findOneAndUpdate(
        { _id: id, createdBy: userId },
        { $set: { pin } },
        { returnDocument: 'after', runValidators: true },
      )
      .lean<Lean<Location>>();
    if (!updated) throw new NotFoundException();
    return this.present(updated, userId);
  }

  async removePin(userId: string, id: Types.ObjectId): Promise<void> {
    await this.editable(userId, id);
    await this.locations.updateOne(
      { _id: id, createdBy: userId },
      { $unset: { pin: 1 } },
    );
  }

  private present(location: Lean<Location>, viewerId: string): LocationDto {
    const dto = toLocationDto(location);
    return location.pin && this.visibility.canSee(location, viewerId)
      ? { ...dto, pin: toPinDto(location.pin) }
      : dto;
  }

  /**
   * The location, if `userId` may change its pin. Pins are shared and
   * public, so for now only the climber who added the location can place
   * or move it (see "Who can move a shared pin" in `docs/DECISIONS.md`).
   */
  private async editable(
    userId: string,
    id: Types.ObjectId,
  ): Promise<Lean<Location>> {
    const location = await this.locations.findById(id).lean<Lean<Location>>();
    if (!location) throw new NotFoundException();
    if (location.createdBy !== userId) {
      throw new ForbiddenException([
        'pin: Only the climber who added this location can place its pin for now.',
      ]);
    }
    if (location.type === 'board') {
      throw new BadRequestException([
        'pin: A training board has no place on the map.',
      ]);
    }
    return location;
  }
}
