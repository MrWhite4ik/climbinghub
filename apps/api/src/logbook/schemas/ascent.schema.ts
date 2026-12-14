import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import {
  ASCENT_STYLES,
  type AscentStyle,
  type GradeSystem,
} from '@climbinghub/shared';

@Schema({ _id: false })
export class StoredGrade {
  @Prop({ required: true })
  label!: string;

  @Prop({ type: String, required: true })
  system!: GradeSystem;

  @Prop({ required: true })
  difficulty!: number;
}
const StoredGradeSchema = SchemaFactory.createForClass(StoredGrade);

/** One person's log of a climb within a session. */
@Schema({ timestamps: true })
export class Ascent {
  @Prop({ required: true })
  userId!: string;

  @Prop({ type: Types.ObjectId, required: true })
  sessionId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true })
  climbId!: Types.ObjectId;

  @Prop({ type: String, required: true, enum: ASCENT_STYLES })
  style!: AscentStyle;

  @Prop({ required: true, min: 1 })
  attempts!: number;

  /** The climber's grade vote (sends only). Feeds the climb's consensus. */
  @Prop({ type: StoredGradeSchema })
  suggestedGrade?: StoredGrade;

  @Prop({ min: 1, max: 5 })
  rating?: number;

  @Prop()
  notes?: string;

  /** Set on imported ascents: importing the same log entry again finds it. */
  @Prop()
  importKey?: string;

  createdAt!: Date;
}

export type AscentDocument = HydratedDocument<Ascent>;
export const AscentSchema = SchemaFactory.createForClass(Ascent);
AscentSchema.index({ sessionId: 1 });
AscentSchema.index({ climbId: 1, userId: 1, createdAt: 1 });
AscentSchema.index(
  { userId: 1, importKey: 1 },
  { unique: true, partialFilterExpression: { importKey: { $exists: true } } },
);
