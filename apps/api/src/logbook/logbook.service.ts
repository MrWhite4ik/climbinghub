import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  aggregateDays,
  checkAscentRules,
  familyOf,
  heatmapTotals,
  planKilterImport,
  parseGrade,
  settingFor,
  summariseAscents,
  validateGradeFor,
  type AscentDto,
  type ClimbDto,
  type CreateAscentInput,
  type CreateLocationInput,
  type CreateSessionInput,
  type Discipline,
  type GradeFamily,
  type HeatmapDto,
  type HeatmapRangeInput,
  type KilterImportInput,
  type KilterImportResult,
  type LocationDto,
  type SessionDto,
  type SessionListItemDto,
  type SessionRangeInput,
  type UpdateAscentInput,
  type UpdateSessionInput,
} from '@climbinghub/shared';
import { Types, type Model } from 'mongoose';
import {
  sessionFields,
  toAscentDto,
  toClimbDto,
  toLocationDto,
  type Lean,
} from './mappers.js';
import { Ascent } from './schemas/ascent.schema.js';
import { Climb, climbKey, nameKey } from './schemas/climb.schema.js';
import { Location } from './schemas/location.schema.js';
import { Session } from './schemas/session.schema.js';

const SEARCH_LIMIT = 50;

/** The shared location every Kilter Board import goes to. */
const KILTER_BOARD = 'Kilter Board';

@Injectable()
export class LogbookService {
  constructor(
    @InjectModel(Location.name) private readonly locations: Model<Location>,
    @InjectModel(Climb.name) private readonly climbs: Model<Climb>,
    @InjectModel(Session.name) private readonly sessions: Model<Session>,
    @InjectModel(Ascent.name) private readonly ascents: Model<Ascent>,
  ) {}

  // Locations and climbs (shared by everyone)

  async createLocation(
    userId: string,
    input: CreateLocationInput,
  ): Promise<LocationDto> {
    const location = await this.locations.create({
      ...input,
      createdBy: userId,
    });
    return toLocationDto(location.toObject());
  }

  async findLocations(query?: string): Promise<LocationDto[]> {
    const filter = query?.trim()
      ? { name: { $regex: escapeRegex(query.trim()), $options: 'i' } }
      : {};
    const locations = await this.locations
      .find(filter)
      .sort({ name: 1 })
      .limit(SEARCH_LIMIT)
      .lean<Lean<Location>[]>();
    return locations.map(toLocationDto);
  }

  async findClimbs(
    locationId: Types.ObjectId,
    query?: string,
  ): Promise<ClimbDto[]> {
    if (!(await this.locations.exists({ _id: locationId })))
      throw new NotFoundException();
    const filter = query?.trim()
      ? { locationId, nameKey: { $regex: escapeRegex(nameKey(query)) } }
      : { locationId };
    const climbs = await this.climbs
      .find(filter)
      .sort({ nameKey: 1 })
      .limit(SEARCH_LIMIT)
      .lean<Lean<Climb>[]>();
    return this.toClimbDtos(climbs);
  }

  // Sessions (personal)

  async createSession(
    userId: string,
    input: CreateSessionInput,
  ): Promise<SessionDto> {
    const location = await this.findById(this.locations, input.locationId);
    if (!location) throw badRequest('locationId', 'Unknown location.');
    const session = await this.sessions.create({
      ...input,
      userId,
      locationId: location._id,
    });
    const [dto] = await this.toSessionDtos([session.toObject()]);
    return dto!;
  }

  async listSessions(
    userId: string,
    range: SessionRangeInput,
  ): Promise<SessionListItemDto[]> {
    const date: Record<string, string> = {};
    if (range.from) date.$gte = range.from;
    if (range.to) date.$lte = range.to;
    const sessions = await this.sessions
      .find({ userId, ...(Object.keys(date).length > 0 && { date }) })
      .sort({ date: -1, createdAt: -1 })
      .lean<Lean<Session>[]>();
    const dtos = await this.toSessionDtos(sessions);
    return dtos.map(({ ascents: _ascents, ...item }) => item);
  }

  /** Every session on one local date: what a heatmap day opens. */
  async sessionsOn(userId: string, date: string): Promise<SessionDto[]> {
    const sessions = await this.sessions
      .find({ userId, date })
      .sort({ createdAt: 1 })
      .lean<Lean<Session>[]>();
    return this.toSessionDtos(sessions);
  }

  /** Climbing days between two local dates (both included), for the heatmap. */
  async heatmap(userId: string, range: HeatmapRangeInput): Promise<HeatmapDto> {
    const sessions = await this.sessions
      .find({ userId, date: { $gte: range.from, $lte: range.to } })
      .lean<Lean<Session>[]>();
    const days = aggregateDays(await this.toSessionDtos(sessions));
    return { ...range, days, totals: heatmapTotals(days) };
  }

  async getSession(userId: string, id: Types.ObjectId): Promise<SessionDto> {
    const session = await this.sessions
      .findOne({ _id: id, userId })
      .lean<Lean<Session>>();
    if (!session) throw new NotFoundException();
    const [dto] = await this.toSessionDtos([session]);
    return dto!;
  }

  async updateSession(
    userId: string,
    id: Types.ObjectId,
    input: UpdateSessionInput,
  ): Promise<SessionDto> {
    const session = await this.sessions
      .findOne({ _id: id, userId })
      .lean<Lean<Session>>();
    if (!session) throw new NotFoundException();

    const update = setAndUnset({
      date: input.date,
      timeZone: input.timeZone,
      durationMinutes: input.durationMinutes,
      notes: input.notes,
    });
    if (
      input.locationId !== undefined &&
      input.locationId !== String(session.locationId)
    ) {
      const location = await this.findById(this.locations, input.locationId);
      if (!location) throw badRequest('locationId', 'Unknown location.');
      if (await this.ascents.exists({ sessionId: id })) {
        throw badRequest(
          'locationId',
          'Climbs are tied to their location; move or delete them first.',
        );
      }
      update.$set.locationId = location._id;
    }

    await this.sessions.updateOne({ _id: id, userId }, update);
    return this.getSession(userId, id);
  }

  async deleteSession(userId: string, id: Types.ObjectId): Promise<void> {
    const session = await this.sessions.findOneAndDelete({ _id: id, userId });
    if (!session) throw new NotFoundException();
    await this.ascents.deleteMany({ sessionId: id, userId });
  }

  // Ascents (personal)

  async addAscent(
    userId: string,
    sessionId: Types.ObjectId,
    input: CreateAscentInput,
  ): Promise<AscentDto> {
    const session = await this.sessions
      .findOne({ _id: sessionId, userId })
      .lean<Lean<Session>>();
    if (!session) throw new NotFoundException();

    const climb = input.newClimb
      ? await this.findOrCreateClimb(userId, session.locationId, {
          ...input.newClimb,
          grade: gradeFields(
            input.newClimb.grade,
            familyOf(input.newClimb.discipline),
          ),
        })
      : await this.existingClimbAt(session.locationId, input.climbId!);

    let suggestedGrade;
    if (input.suggestedGrade !== undefined) {
      const family = familyOf(climb.discipline);
      const checked = validateGradeFor(input.suggestedGrade, family);
      if (!checked.ok) throw badRequest('suggestedGrade', checked.message);
      suggestedGrade = gradeFields(checked.label, family);
    }

    const ascent = await this.ascents.create({
      userId,
      sessionId,
      climbId: climb._id,
      style: input.style,
      attempts: input.attempts,
      suggestedGrade,
      rating: input.rating,
      notes: input.notes,
    });
    const [dto] = await this.toAscentDtos([ascent.toObject()]);
    return dto!;
  }

  async updateAscent(
    userId: string,
    id: Types.ObjectId,
    input: UpdateAscentInput,
  ): Promise<AscentDto> {
    const ascent = await this.ascents
      .findOne({ _id: id, userId })
      .lean<Lean<Ascent>>();
    if (!ascent) throw new NotFoundException();
    const climb = (await this.climbs
      .findById(ascent.climbId)
      .lean<Lean<Climb>>())!;

    // Check the ascent as it will be after the edit, not just the changed fields.
    const family = familyOf(climb.discipline);
    const rules = checkAscentRules(
      {
        style: input.style ?? ascent.style,
        attempts: input.attempts ?? ascent.attempts,
        suggestedGrade:
          input.suggestedGrade === null
            ? undefined
            : (input.suggestedGrade ?? ascent.suggestedGrade?.label),
      },
      family,
    );
    if (rules.problems.length > 0) {
      throw new BadRequestException(
        rules.problems.map((problem) => `${problem.field}: ${problem.message}`),
      );
    }

    const update = setAndUnset({
      style: input.style,
      attempts: input.attempts,
      rating: input.rating,
      notes: input.notes,
    });
    if (rules.suggestedGrade === undefined) update.$unset.suggestedGrade = 1;
    else update.$set.suggestedGrade = gradeFields(rules.suggestedGrade, family);

    const updated = await this.ascents
      .findOneAndUpdate({ _id: id, userId }, update, {
        returnDocument: 'after',
      })
      .lean<Lean<Ascent>>();
    const [dto] = await this.toAscentDtos([updated!]);
    return dto!;
  }

  async deleteAscent(userId: string, id: Types.ObjectId): Promise<void> {
    const ascent = await this.ascents.findOneAndDelete({ _id: id, userId });
    if (!ascent) throw new NotFoundException();
  }

  // Helpers

  /**
   * A climb is identified by location + discipline + name (case and spaces
   * ignored). If it exists, it is reused and keeps its original grade.
   */
  // Imports

  /**
   * A Kilter Board logbook: one session per day at the shared "Kilter Board"
   * location, ascents with their import key so a second import adds only new
   * entries. The plan is made here again from the entries, not trusted from
   * the app.
   */
  async importKilter(
    userId: string,
    input: KilterImportInput,
  ): Promise<KilterImportResult> {
    const plan = planKilterImport(input.entries);
    const keys = plan.days.flatMap((day) =>
      day.ascents.map((a) => a.importKey),
    );
    const imported = new Set(
      (
        await this.ascents
          .find({ userId, importKey: { $in: keys } }, { importKey: 1 })
          .lean<{ importKey: string }[]>()
      ).map((ascent) => ascent.importKey),
    );
    const board = await this.locations
      .findOneAndUpdate(
        { name: KILTER_BOARD, type: 'board' },
        {
          $setOnInsert: {
            name: KILTER_BOARD,
            type: 'board',
            createdBy: userId,
          },
        },
        { upsert: true, returnDocument: 'after' },
      )
      .lean<Lean<Location>>();

    let added = 0;
    let alreadyImported = 0;
    let days = 0;
    for (const day of plan.days) {
      const fresh = day.ascents.filter((a) => !imported.has(a.importKey));
      alreadyImported += day.ascents.length - fresh.length;
      if (fresh.length === 0) continue;
      days += 1;
      const session = await this.sessions
        .findOneAndUpdate(
          { userId, locationId: board!._id, date: day.date },
          { $setOnInsert: { timeZone: input.timeZone } },
          { upsert: true, returnDocument: 'after' },
        )
        .lean<Lean<Session>>();
      for (const planned of fresh) {
        const climb = await this.findOrCreateClimb(userId, board!._id, {
          name: planned.climbName,
          discipline: 'boulder',
          grade: gradeFields(planned.grade, 'boulder'),
          angle: planned.angle,
        });
        try {
          await this.ascents.create({
            userId,
            sessionId: session!._id,
            climbId: climb._id,
            style: planned.style,
            attempts: planned.attempts,
            suggestedGrade:
              planned.suggestedGrade === undefined
                ? undefined
                : gradeFields(planned.suggestedGrade, 'boulder'),
            notes: planned.notes,
            importKey: planned.importKey,
          });
          added += 1;
        } catch (error) {
          // The same file imported twice at once: the unique index let one win.
          if (!isDuplicateKeyError(error)) throw error;
          alreadyImported += 1;
        }
      }
    }
    return {
      added,
      alreadyImported,
      doubleTaps: plan.doubleTaps,
      days,
      problems: plan.problems,
    };
  }

  private async findOrCreateClimb(
    userId: string,
    locationId: Types.ObjectId,
    newClimb: {
      name: string;
      discipline: Discipline;
      grade: ReturnType<typeof gradeFields>;
      angle?: number;
    },
  ): Promise<Lean<Climb>> {
    const location = await this.locations
      .findById(locationId)
      .lean<Lean<Location>>();
    if (!location) throw new NotFoundException();
    const key = {
      locationId,
      discipline: newClimb.discipline,
      nameKey: climbKey(newClimb.name, newClimb.angle),
    };
    const grade = newClimb.grade;
    const insert = {
      ...key,
      name: newClimb.name,
      ...(newClimb.angle !== undefined && { angle: newClimb.angle }),
      setting: settingFor(location.type),
      gradeLabel: grade.label,
      gradeSystem: grade.system,
      difficulty: grade.difficulty,
      createdBy: userId,
    };
    try {
      return (await this.climbs
        .findOneAndUpdate(
          key,
          { $setOnInsert: insert },
          { upsert: true, returnDocument: 'after' },
        )
        .lean<Lean<Climb>>())!;
    } catch (error) {
      // Two requests created the same climb at once: the unique index let one win.
      if (isDuplicateKeyError(error))
        return (await this.climbs.findOne(key).lean<Lean<Climb>>())!;
      throw error;
    }
  }

  private async existingClimbAt(
    locationId: Types.ObjectId,
    climbId: string,
  ): Promise<Lean<Climb>> {
    const climb = await this.findById(this.climbs, climbId);
    if (!climb) throw badRequest('climbId', 'Unknown climb.');
    if (!climb.locationId.equals(locationId))
      throw badRequest('climbId', 'That climb is at another location.');
    return climb;
  }

  private async findById<T>(
    model: Model<T>,
    id: string,
  ): Promise<Lean<T> | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    return model.findById(id).lean<Lean<T>>();
  }

  /** Each climber's latest grade suggestion per climb (sends only): one vote per person. */
  private async votesFor(
    climbIds: Types.ObjectId[],
  ): Promise<Map<string, number[]>> {
    if (climbIds.length === 0) return new Map();
    const rows = await this.ascents.aggregate<{
      _id: Types.ObjectId;
      votes: number[];
    }>([
      {
        $match: {
          climbId: { $in: climbIds },
          suggestedGrade: { $exists: true },
          style: { $ne: 'attempt' },
        },
      },
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: { climbId: '$climbId', userId: '$userId' },
          difficulty: { $last: '$suggestedGrade.difficulty' },
        },
      },
      { $group: { _id: '$_id.climbId', votes: { $push: '$difficulty' } } },
    ]);
    return new Map(rows.map((row) => [String(row._id), row.votes]));
  }

  private async toClimbDtos(climbs: Lean<Climb>[]): Promise<ClimbDto[]> {
    const votes = await this.votesFor(climbs.map((climb) => climb._id));
    return climbs.map((climb) =>
      toClimbDto(climb, votes.get(String(climb._id)) ?? []),
    );
  }

  private async toAscentDtos(ascents: Lean<Ascent>[]): Promise<AscentDto[]> {
    const climbIds = unique(ascents.map((ascent) => String(ascent.climbId)));
    const climbs = await this.climbs
      .find({ _id: { $in: climbIds } })
      .lean<Lean<Climb>[]>();
    const climbDtos = new Map(
      (await this.toClimbDtos(climbs)).map((climb) => [climb.id, climb]),
    );
    return ascents.map((ascent) =>
      toAscentDto(ascent, climbDtos.get(String(ascent.climbId))!),
    );
  }

  private async toSessionDtos(
    sessions: Lean<Session>[],
  ): Promise<SessionDto[]> {
    if (sessions.length === 0) return [];
    const ascents = await this.ascents
      .find({ sessionId: { $in: sessions.map((session) => session._id) } })
      .sort({ createdAt: 1 })
      .lean<Lean<Ascent>[]>();
    const ascentDtos = await this.toAscentDtos(ascents);
    const bySession = new Map<string, AscentDto[]>();
    for (const ascent of ascentDtos) {
      bySession.set(ascent.sessionId, [
        ...(bySession.get(ascent.sessionId) ?? []),
        ascent,
      ]);
    }

    const locationIds = unique(
      sessions.map((session) => String(session.locationId)),
    );
    const locations = await this.locations
      .find({ _id: { $in: locationIds } })
      .lean<Lean<Location>[]>();
    const locationDtos = new Map(
      locations.map((location) => [
        String(location._id),
        toLocationDto(location),
      ]),
    );

    return sessions.map((session) => {
      const sessionAscents = bySession.get(String(session._id)) ?? [];
      return {
        ...sessionFields(
          session,
          locationDtos.get(String(session.locationId))!,
        ),
        ascents: sessionAscents,
        summary: summariseAscents(
          sessionAscents.map((ascent) => ({
            discipline: ascent.climb.discipline,
            difficulty: ascent.climb.consensus.difficulty,
            style: ascent.style,
          })),
        ),
      };
    });
  }
}

/** Canonical grade label → stored grade fields. The label was already validated. */
function gradeFields(label: string, family: GradeFamily) {
  const parsed = parseGrade(label, family);
  if (!parsed.ok)
    throw new Error(`Grade "${label}" was validated but does not parse`);
  return {
    label: parsed.grade.label,
    system: parsed.grade.system,
    difficulty: parsed.grade.difficulty,
  };
}

/** An edit as MongoDB operators: values are set, `null` unsets, `undefined` is left alone. */
function setAndUnset(fields: Record<string, unknown>): {
  $set: Record<string, unknown>;
  $unset: Record<string, 1>;
} {
  const update = {
    $set: {} as Record<string, unknown>,
    $unset: {} as Record<string, 1>,
  };
  for (const [field, value] of Object.entries(fields)) {
    if (value === null) update.$unset[field] = 1;
    else if (value !== undefined) update.$set[field] = value;
  }
  return update;
}

/** Same shape as the validation pipe's errors: `{ message: ["field: problem"] }`. */
function badRequest(field: string, message: string): BadRequestException {
  return new BadRequestException([`${field}: ${message}`]);
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}
