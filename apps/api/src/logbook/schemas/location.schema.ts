import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import {
  DEFAULT_LOCATION_VISIBILITY,
  LOCATION_TYPES,
  LOCATION_VISIBILITIES,
  type LocationType,
  type LocationVisibility,
} from '@climbinghub/shared';

/** A GeoJSON point. Careful: `coordinates` is [longitude, latitude]. */
@Schema({ _id: false })
export class GeoPoint {
  @Prop({ type: String, required: true, enum: ['Point'] })
  type!: 'Point';

  @Prop({ type: [Number], required: true })
  coordinates!: [lng: number, lat: number];
}
const GeoPointSchema = SchemaFactory.createForClass(GeoPoint);

/**
 * Where a location is on the map. Who may see it is decided only by
 * `PinVisibilityPolicy`.
 */
@Schema({ _id: false })
export class Pin {
  @Prop({ type: GeoPointSchema, required: true })
  point!: GeoPoint;

  /** Radius in metres at 95% confidence; absent for a pin placed on the map. */
  @Prop({ min: 0 })
  accuracyM?: number;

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

  @Prop({ required: true })
  placedAt!: Date;
}
const PinSchema = SchemaFactory.createForClass(Pin);

/** A crag, gym or board. Shared by everyone. */
@Schema({ timestamps: true })
export class Location {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ type: String, required: true, enum: LOCATION_TYPES })
  type!: LocationType;

  @Prop({ required: true })
  createdBy!: string;

  /** Set once someone pins the location on the map. */
  @Prop({ type: PinSchema })
  pin?: Pin;
}

export type LocationDocument = HydratedDocument<Location>;
export const LocationSchema = SchemaFactory.createForClass(Location);
LocationSchema.index({ name: 1 });
// Distance searches ("near me"); locations without a pin are left out.
LocationSchema.index({ 'pin.point': '2dsphere' });
