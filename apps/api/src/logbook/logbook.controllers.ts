import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  createAscentSchema,
  createLocationSchema,
  createSessionSchema,
  heatmapRangeSchema,
  kilterImportSchema,
  localDateSchema,
  sessionRangeSchema,
  updateAscentSchema,
  updateLocationSchema,
  updateSessionSchema,
  type AscentDto,
  type ClimbDto,
  type CreateAscentInput,
  type CreateLocationInput,
  type CreateSessionInput,
  type HeatmapDto,
  type HeatmapRangeInput,
  type KilterImportInput,
  type KilterImportResult,
  type LocationDto,
  type SessionDto,
  type SessionListItemDto,
  type SessionRangeInput,
  type UpdateAscentInput,
  type UpdateLocationInput,
  type UpdateSessionInput,
} from '@climbinghub/shared';
import type { Types } from 'mongoose';
import { CurrentUserId } from '../common/current-user.js';
import { ObjectIdPipe } from '../common/object-id.pipe.js';
import { LogbookService } from './logbook.service.js';
import { PlacesService } from './places/places.service.js';

/** `?q=` as a single string; repeated or missing values count as no search. */
function searchText(q: unknown): string | undefined {
  return typeof q === 'string' ? q : undefined;
}

@Controller('locations')
export class LocationsController {
  constructor(
    private readonly logbook: LogbookService,
    private readonly places: PlacesService,
  ) {}

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body({ schema: createLocationSchema }) body: CreateLocationInput,
  ): Promise<LocationDto> {
    return this.places.create(userId, body);
  }

  /** `?q=` searches by name; `?within=` keeps the places inside one place. */
  @Get()
  find(
    @Query('q') q?: unknown,
    @Query('within') within?: unknown,
  ): Promise<LocationDto[]> {
    return this.places.search(searchText(q), searchText(within));
  }

  /** Who may see where a place is; everything inside it follows. */
  @Patch(':id')
  setAccess(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
    @Body({ schema: updateLocationSchema }) body: UpdateLocationInput,
  ): Promise<LocationDto> {
    return this.places.setAccess(userId, id, body);
  }

  @Get(':id/children')
  children(
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
  ): Promise<LocationDto[]> {
    return this.places.children(id);
  }

  @Get(':id/climbs')
  climbs(
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
    @Query('q') q?: unknown,
  ): Promise<ClimbDto[]> {
    return this.logbook.findClimbs(id, searchText(q));
  }
}

@Controller('sessions')
export class SessionsController {
  constructor(private readonly logbook: LogbookService) {}

  @Post()
  create(
    @CurrentUserId() userId: string,
    @Body({ schema: createSessionSchema }) body: CreateSessionInput,
  ): Promise<SessionDto> {
    return this.logbook.createSession(userId, body);
  }

  @Get()
  list(
    @CurrentUserId() userId: string,
    @Query({ schema: sessionRangeSchema }) range: SessionRangeInput,
  ): Promise<SessionListItemDto[]> {
    return this.logbook.listSessions(userId, range);
  }

  @Get(':id')
  get(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
  ): Promise<SessionDto> {
    return this.logbook.getSession(userId, id);
  }

  @Patch(':id')
  update(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
    @Body({ schema: updateSessionSchema }) body: UpdateSessionInput,
  ): Promise<SessionDto> {
    return this.logbook.updateSession(userId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
  ): Promise<void> {
    return this.logbook.deleteSession(userId, id);
  }

  @Post(':id/ascents')
  addAscent(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
    @Body({ schema: createAscentSchema }) body: CreateAscentInput,
  ): Promise<AscentDto> {
    return this.logbook.addAscent(userId, id, body);
  }
}

@Controller('ascents')
export class AscentsController {
  constructor(private readonly logbook: LogbookService) {}

  @Patch(':id')
  update(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
    @Body({ schema: updateAscentSchema }) body: UpdateAscentInput,
  ): Promise<AscentDto> {
    return this.logbook.updateAscent(userId, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @CurrentUserId() userId: string,
    @Param('id', ObjectIdPipe) id: Types.ObjectId,
  ): Promise<void> {
    return this.logbook.deleteAscent(userId, id);
  }
}

/** One local date: everything a heatmap day opens. */
@Controller('days')
export class DaysController {
  constructor(private readonly logbook: LogbookService) {}

  @Get(':date')
  sessions(
    @CurrentUserId() userId: string,
    @Param('date', { schema: localDateSchema }) date: string,
  ): Promise<SessionDto[]> {
    return this.logbook.sessionsOn(userId, date);
  }
}

@Controller('heatmap')
export class HeatmapController {
  constructor(private readonly logbook: LogbookService) {}

  /** Climbing days in a range of local dates; the app works out the range. */
  @Get()
  days(
    @CurrentUserId() userId: string,
    @Query({ schema: heatmapRangeSchema }) range: HeatmapRangeInput,
  ): Promise<HeatmapDto> {
    return this.logbook.heatmap(userId, range);
  }
}

@Controller('imports')
export class ImportsController {
  constructor(private readonly logbook: LogbookService) {}

  /** A Kilter Board logbook, parsed by the app from BoardLib's CSV. */
  @Post('kilter')
  kilter(
    @CurrentUserId() userId: string,
    @Body({ schema: kilterImportSchema }) body: KilterImportInput,
  ): Promise<KilterImportResult> {
    return this.logbook.importKilter(userId, body);
  }
}
