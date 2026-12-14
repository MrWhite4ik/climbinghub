import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  applySettingsChange,
  DEFAULT_SETTINGS,
  type UpdateSettingsInput,
  type UserSettingsDto,
} from '@climbinghub/shared';
import type { Model } from 'mongoose';
import { UserSettings } from './user-settings.schema.js';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(UserSettings.name)
    private readonly settings: Model<UserSettings>,
  ) {}

  async get(userId: string): Promise<UserSettingsDto> {
    const stored = await this.settings.findOne({ userId }).lean<UserSettings>();
    return toDto(stored);
  }

  /** Saves only the fields the change names, so two changes never undo each other. */
  async update(
    userId: string,
    change: UpdateSettingsInput,
  ): Promise<UserSettingsDto> {
    const set: Record<string, string> = {};
    for (const [family, scale] of Object.entries(change.gradeScales ?? {})) {
      if (scale !== undefined) set[`gradeScales.${family}`] = scale;
    }
    const stored = await this.settings
      .findOneAndUpdate({ userId }, { $set: set }, { upsert: true, new: true })
      .lean<UserSettings>();
    return toDto(stored);
  }
}

function toDto(stored: UserSettings | null): UserSettingsDto {
  return applySettingsChange(DEFAULT_SETTINGS, {
    gradeScales: stored?.gradeScales ?? {},
  });
}
