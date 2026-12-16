import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  AscentsController,
  DaysController,
  HeatmapController,
  ImportsController,
  LocationsController,
  SessionsController,
} from './logbook.controllers.js';
import { LogbookService } from './logbook.service.js';
import { PinService } from './pins/pin.service.js';
import { PlacesService } from './places/places.service.js';
import { PinVisibilityPolicy } from './pins/pin-visibility.policy.js';
import { PinsController } from './pins/pins.controller.js';
import { Ascent, AscentSchema } from './schemas/ascent.schema.js';
import { Climb, ClimbSchema } from './schemas/climb.schema.js';
import { Location, LocationSchema } from './schemas/location.schema.js';
import { Session, SessionSchema } from './schemas/session.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Location.name, schema: LocationSchema },
      { name: Climb.name, schema: ClimbSchema },
      { name: Session.name, schema: SessionSchema },
      { name: Ascent.name, schema: AscentSchema },
    ]),
  ],
  controllers: [
    LocationsController,
    SessionsController,
    AscentsController,
    DaysController,
    HeatmapController,
    ImportsController,
    PinsController,
  ],
  providers: [LogbookService, PinService, PinVisibilityPolicy, PlacesService],
})
export class LogbookModule {}
