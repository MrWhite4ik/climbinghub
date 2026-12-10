import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { LOCATION_TYPES, type LocationType } from '@climbinghub/shared';

/** A crag or gym. Shared by everyone. Coordinates come with the maps (phase 5). */
@Schema({ timestamps: true })
export class Location {
  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ type: String, required: true, enum: LOCATION_TYPES })
  type!: LocationType;

  @Prop({ required: true })
  createdBy!: string;
}

export type LocationDocument = HydratedDocument<Location>;
export const LocationSchema = SchemaFactory.createForClass(Location);
LocationSchema.index({ name: 1 });
