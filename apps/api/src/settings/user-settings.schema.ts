import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import {
  BOULDER_SCALES,
  ROUTE_SCALES,
  type GradeScales,
} from '@climbinghub/shared';

/**
 * One user's settings. A user without a document uses `DEFAULT_SETTINGS`;
 * fields are only stored once they are changed.
 */
@Schema({ collection: 'user_settings', timestamps: true })
export class UserSettings {
  @Prop({ required: true, unique: true })
  userId!: string;

  @Prop({
    type: {
      boulder: { type: String, enum: BOULDER_SCALES },
      route: { type: String, enum: ROUTE_SCALES },
    },
    _id: false,
  })
  gradeScales?: Partial<GradeScales>;
}

export const UserSettingsSchema = SchemaFactory.createForClass(UserSettings);
