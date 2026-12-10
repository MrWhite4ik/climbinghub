import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';

/** One person's climbing session at one location on one local date. */
@Schema({ timestamps: true })
export class Session {
  @Prop({ required: true })
  userId!: string;

  /** Local calendar date, YYYY-MM-DD: string comparison sorts correctly. */
  @Prop({ required: true })
  date!: string;

  @Prop({ required: true })
  timeZone!: string;

  @Prop({ type: Types.ObjectId, required: true })
  locationId!: Types.ObjectId;

  @Prop()
  durationMinutes?: number;

  @Prop()
  notes?: string;

  createdAt!: Date;
}

export type SessionDocument = HydratedDocument<Session>;
export const SessionSchema = SchemaFactory.createForClass(Session);
SessionSchema.index({ userId: 1, date: -1 });
