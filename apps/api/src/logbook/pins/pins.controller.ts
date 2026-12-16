import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Put,
} from '@nestjs/common';
import {
  setPinSchema,
  type LocationDto,
  type SetPinInput,
} from '@climbinghub/shared';
import type { Types } from 'mongoose';
import { CurrentUserId } from '../../common/current-user.js';
import { ObjectIdPipe } from '../../common/object-id.pipe.js';
import { PinService } from './pin.service.js';

/** Locations with their pins. Shares the `/locations` path with `LocationsController`. */
@Controller('locations')
export class PinsController {
  constructor(private readonly pins: PinService) {}

  /** Every pinned location the viewer may see, for the map. Before `:id`. */
  @Get('pinned')
  pinned(@CurrentUserId() userId: string): Promise<LocationDto[]> {
    return this.pins.findPinned(userId);
  }

  @Get(':id')
  findOne(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
  ): Promise<LocationDto> {
    return this.pins.findOne(userId, id);
  }

  @Put(':id/pin')
  setPin(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
    @Body({ schema: setPinSchema }) body: SetPinInput,
  ): Promise<LocationDto> {
    return this.pins.setPin(userId, id, body);
  }

  @Delete(':id/pin')
  @HttpCode(204)
  removePin(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
  ): Promise<void> {
    return this.pins.removePin(userId, id);
  }
}
