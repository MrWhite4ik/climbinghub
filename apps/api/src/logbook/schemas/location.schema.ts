import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import {
  DEFAULT_LOCATION_VISIBILITY,
  LOCATION_TYPES,
  LOCATION_VISIBILITIES,
  type LocationType,
  type LocationVisibility,
} from '@climbinghub/shared';
import { nameKey } from './climb.schema.js';

/** A GeoJSON point. Careful: `coordinates` is [longitude, latitude]. */
@Schema({ _id: false })
export class GeoPoint {
  @Prop({ type: String, required: true, enum: ['Point'] })
  type!: 'Point';

  @Prop({ type: [Number], required: true })
  coordinates!: [lng: number, lat: number];
}
const GeoPointSchema = SchemaFactory.createForClass(GeoPoint);

/** Where a location is on the map. Who may see it is a property of the place. */
@Schema({ _id: false })
export class Pin {
  @Prop({ type: GeoPointSchema, required: true })
  point!: GeoPoint;

  /** Radius in metres at 95% confidence; absent for a pin placed on the map. */
  @Prop({ min: 0 })
  accuracyM?: number;

  @Prop({ required: true })
  placedAt!: Date;
}
const PinSchema = SchemaFactory.createForClass(Pin);

/**
 * A place: area, crag, sector, boulder, wall, gym or board. Shared by
 * everyone. Places nest (rules: `checkParent` in `packages/shared`) and are
 * stored as an array of ancestors, so a whole subtree is one query.
 */
@Schema({ timestamps: true })
export class Location {
  @Prop({ required: true, trim: true })
  name!: string;

  /** The name for comparing: case and extra spaces ignored. Set on save. */
  @Prop({ required: true })
  nameKey!: string;

  @Prop({ type: String, required: true, enum: LOCATION_TYPES })
  type!: LocationType;

  @Prop({ required: true })
  createdBy!: string;

  @Prop({ type: Types.ObjectId })
  parentId?: Types.ObjectId;

  /** Every place above this one, top first. Empty at the top. */
  @Prop({ type: [Types.ObjectId], default: [] })
  ancestors!: Types.ObjectId[];

  /** This place's own choice of who may see where it is. */
  @Prop({
    type: String,
    required: true,
    enum: LOCATION_VISIBILITIES,
    default: DEFAULT_LOCATION_VISIBILITY,
  })
  visibility!: LocationVisibility;

  /** A sensitive-access area: coordinates never go to anyone else. */
  @Prop({ required: true, default: false })
  sensitive!: boolean;

  /**
   * After the places above it (`effectiveAccess`). What `PinVisibilityPolicy`
   * reads; refreshed for the whole subtree when a place above changes.
   */
  @Prop({
    type: String,
    required: true,
    enum: LOCATION_VISIBILITIES,
    default: DEFAULT_LOCATION_VISIBILITY,
  })
  effectiveVisibility!: LocationVisibility;

  @Prop({ required: true, default: false })
  effectiveSensitive!: boolean;

  /** Set once someone pins the location on the map. */
  @Prop({ type: PinSchema })
  pin?: Pin;
}

export type LocationDocument = HydratedDocument<Location>;
export const LocationSchema = SchemaFactory.createForClass(Location);
LocationSchema.pre('validate', function () {
  if (this.name) this.nameKey = nameKey(this.name);
});
LocationSchema.index({ name: 1 });
LocationSchema.index({ ancestors: 1 });
// Sibling names are unique; top-level places may share a name.
LocationSchema.index(
  { parentId: 1, nameKey: 1 },
  { unique: true, partialFilterExpression: { parentId: { $exists: true } } },
);
// Distance searches ("near me"); locations without a pin are left out.
LocationSchema.index({ 'pin.point': '2dsphere' });
