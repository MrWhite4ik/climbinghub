import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import {
  DISCIPLINES,
  type Discipline,
  type GradeSystem,
  type Setting,
} from '@climbinghub/shared';

/** A boulder or route. Shared by everyone who climbs it; holds no personal data. */
@Schema({ timestamps: true })
export class Climb {
  @Prop({ type: Types.ObjectId, required: true })
  locationId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name!: string;

  /** Lowercased name with single spaces: finds "La marie-rose" as "La Marie-Rose". */
  @Prop({ required: true })
  nameKey!: string;

  @Prop({ type: String, required: true, enum: DISCIPLINES })
  discipline!: Discipline;

  @Prop({ type: String, required: true, enum: ['outdoor', 'indoor'] })
  setting!: Setting;

  /** Original grade (guidebook or setter), as entered. */
  @Prop({ required: true })
  gradeLabel!: string;

  @Prop({ type: String, required: true })
  gradeSystem!: GradeSystem;

  @Prop({ required: true })
  difficulty!: number;

  @Prop({ required: true })
  createdBy!: string;
}

export type ClimbDocument = HydratedDocument<Climb>;
export const ClimbSchema = SchemaFactory.createForClass(Climb);
ClimbSchema.index(
  { locationId: 1, discipline: 1, nameKey: 1 },
  { unique: true },
);

export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}
