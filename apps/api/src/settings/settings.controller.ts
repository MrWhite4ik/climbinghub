import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  updateSettingsSchema,
  type UpdateSettingsInput,
  type UserSettingsDto,
} from '@climbinghub/shared';
import { CurrentUserId } from '../common/current-user.js';
import { SettingsService } from './settings.service.js';

/** The signed-in user's own settings. */
@Controller('me/settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(@CurrentUserId() userId: string): Promise<UserSettingsDto> {
    return this.settings.get(userId);
  }

  @Patch()
  update(
    @CurrentUserId() userId: string,
    @Body({ schema: updateSettingsSchema }) body: UpdateSettingsInput,
  ): Promise<UserSettingsDto> {
    return this.settings.update(userId, body);
  }
}
