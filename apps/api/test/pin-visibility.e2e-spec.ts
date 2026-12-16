import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import {
  LOCATION_VISIBILITIES,
  type LocationVisibility,
} from '@climbinghub/shared';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import type { Model } from 'mongoose';
import type { App } from 'supertest/types.js';
import type { Lean } from '../src/logbook/mappers.js';
import { PinVisibilityPolicy } from '../src/logbook/pins/pin-visibility.policy.js';
import { Location } from '../src/logbook/schemas/location.schema.js';
import { clearDatabase, startApp, startDatabase } from './test-app.js';

/**
 * The policy has two forms of one rule: `canSee()` for a single location and
 * `visibleTo()` as a MongoDB filter. These tests run every combination
 * through a real MongoDB and check that both forms always agree.
 */
describe('PinVisibilityPolicy (e2e)', () => {
  let mongo: MongoMemoryServer;
  let app: INestApplication<App>;
  let locations: Model<Location>;
  let policy: PinVisibilityPolicy;

  const OWNERS = ['climber-a', 'climber-b'];
  const VIEWERS = ['climber-a', 'climber-b', 'climber-c', undefined];

  beforeAll(async () => {
    mongo = await startDatabase();
    app = await startApp('climber-a');
    locations = app.get<Model<Location>>(getModelToken(Location.name));
    policy = app.get(PinVisibilityPolicy);
  });

  afterAll(async () => {
    await app.close();
    await mongo.stop();
  });

  beforeEach(async () => {
    await clearDatabase(app);
  });

  /** A pinned crag `metres` east of a reference point. */
  function pinned(
    createdBy: string,
    visibility: LocationVisibility,
    sensitive: boolean,
    metres = 0,
  ) {
    return {
      name: `${createdBy} ${visibility}${sensitive ? ' sensitive' : ''} ${metres}`,
      type: 'crag' as const,
      createdBy,
      visibility,
      sensitive,
      // No places above it here, so the effective access is its own.
      effectiveVisibility: visibility,
      effectiveSensitive: sensitive,
      pin: {
        point: {
          type: 'Point' as const,
          coordinates: [2.6364 + metres / 73_800, 48.4465],
        },
        accuracyM: 5,
        placedAt: new Date(),
      },
    };
  }

  async function seedEveryCombination(): Promise<void> {
    const docs = OWNERS.flatMap((owner) =>
      LOCATION_VISIBILITIES.flatMap((visibility) =>
        [false, true].map((sensitive) => pinned(owner, visibility, sensitive)),
      ),
    );
    await locations.create([
      ...docs,
      { name: 'No pin yet', type: 'crag', createdBy: 'climber-a' },
    ]);
  }

  async function namesVisibleTo(viewer: string | undefined): Promise<string[]> {
    const found = await locations
      .find(policy.visibleTo(viewer))
      .lean<Lean<Location>[]>();
    return found.map((l) => l.name).sort();
  }

  it('gives the same answer as a filter and as a check, for every viewer', async () => {
    await seedEveryCombination();
    const all = await locations.find().lean<Lean<Location>[]>();

    for (const viewer of VIEWERS) {
      const checked = all
        .filter((location) => policy.canSee(location, viewer))
        .map((l) => l.name)
        .sort();
      expect(await namesVisibleTo(viewer)).toEqual(checked);
    }
  });

  it('shows a climber all their own pins plus other public, non-sensitive ones', async () => {
    await seedEveryCombination();
    expect(await namesVisibleTo('climber-b')).toEqual(
      [
        'climber-a public 0',
        'climber-b crew 0',
        'climber-b crew sensitive 0',
        'climber-b private 0',
        'climber-b private sensitive 0',
        'climber-b public 0',
        'climber-b public sensitive 0',
      ].sort(),
    );
    expect(await namesVisibleTo(undefined)).toEqual([
      'climber-a public 0',
      'climber-b public 0',
    ]);
  });

  it('never matches a location without a pin', async () => {
    await seedEveryCombination();
    expect(await namesVisibleTo('climber-a')).not.toContain('No pin yet');
    const noPin = await locations
      .findOne({ name: 'No pin yet' })
      .lean<Lean<Location>>();
    expect(policy.canSee(noPin!, 'climber-a')).toBe(false);
  });

  it('fails closed: a pin missing its privacy fields stays hidden from others', async () => {
    // Written past Mongoose, so no defaults are filled in.
    await locations.collection.insertOne({
      name: 'Old pin',
      type: 'crag',
      createdBy: 'climber-a',
      pin: { point: { type: 'Point', coordinates: [2.6364, 48.4465] } },
    });
    expect(await namesVisibleTo('climber-b')).toEqual([]);
    expect(await namesVisibleTo('climber-a')).toEqual(['Old pin']);
    const old = await locations
      .findOne({ name: 'Old pin' })
      .lean<Lean<Location>>();
    expect(policy.canSee(old!, 'climber-b')).toBe(false);
  });

  it('keeps hidden pins out of a distance search, so their order gives nothing away', async () => {
    await locations.create([
      pinned('climber-a', 'private', false, 10),
      pinned('climber-a', 'public', true, 20),
      pinned('climber-a', 'public', false, 30),
      pinned('climber-b', 'private', false, 40),
    ]);
    const near = await locations
      .find({
        ...policy.visibleTo('climber-b'),
        'pin.point': {
          $near: {
            $geometry: { type: 'Point', coordinates: [2.6364, 48.4465] },
          },
        },
      })
      .lean<Lean<Location>[]>();
    expect(near.map((l) => l.name)).toEqual([
      'climber-a public 30',
      'climber-b private 40',
    ]);
  });
});
