import { layoutMarkers, type PlacedMarker } from './marker-layout.logic';

/** A marker whose badge is centred on (x, y), with its name pill above it. */
function at(id: string, rank: number, x: number, y: number, nameWidth = 60): PlacedMarker {
  const r = 14;
  return {
    id,
    rank,
    badge: { left: x - r, top: y - r, right: x + r, bottom: y + r },
    name: { left: x - nameWidth / 2, top: y - r - 26, right: x + nameWidth / 2, bottom: y - r - 6 },
  };
}

describe('layoutMarkers', () => {
  it('shows every marker and name when nothing collides', () => {
    const layout = layoutMarkers([at('crag', 0, 100, 100), at('boulder', 2, 300, 300)]);
    expect(layout.get('crag')).toEqual({ shown: true, showName: true, folded: 0 });
    expect(layout.get('boulder')).toEqual({ shown: true, showName: true, folded: 0 });
  });

  it('folds a boulder sitting on its crag into the crag, which counts it', () => {
    const layout = layoutMarkers([at('crag', 0, 100, 100), at('boulder', 2, 104, 102)]);
    expect(layout.get('crag')).toEqual({ shown: true, showName: true, folded: 1 });
    expect(layout.get('boulder')).toEqual({ shown: false, showName: false, folded: 0, foldedInto: 'crag' });
  });

  it('lets the bigger place win whatever order the markers come in', () => {
    const layout = layoutMarkers([at('boulder', 2, 104, 102), at('crag', 0, 100, 100)]);
    expect(layout.get('crag')?.shown).toBe(true);
    expect(layout.get('boulder')).toMatchObject({ shown: false, foldedInto: 'crag' });
  });

  it('counts every place folded into the same marker', () => {
    const layout = layoutMarkers([
      at('crag', 0, 100, 100),
      at('sector', 1, 110, 105),
      at('boulder a', 2, 95, 98),
      at('boulder b', 2, 100, 112),
    ]);
    expect(layout.get('crag')?.folded).toBe(3);
  });

  it('folds a smaller badge that sits under a bigger place’s name', () => {
    // 40 px north of the crag: right where the crag's name pill is.
    const layout = layoutMarkers([at('crag', 0, 100, 100), at('boulder', 2, 100, 64)]);
    expect(layout.get('crag')).toMatchObject({ showName: true, folded: 1 });
    expect(layout.get('boulder')).toMatchObject({ shown: false, foldedInto: 'crag' });
  });

  it('hides only the smaller place’s name when the names collide but the badges don’t', () => {
    // Side by side, 40 px apart: badges clear each other, 60 px names do not.
    const layout = layoutMarkers([at('boulder', 2, 140, 100), at('crag', 0, 100, 100)]);
    expect(layout.get('crag')).toEqual({ shown: true, showName: true, folded: 0 });
    expect(layout.get('boulder')).toEqual({ shown: true, showName: false, folded: 0 });
  });

  it('hides a name that would cover another place’s badge', () => {
    // The sector's name runs over the crag's badge to its upper left.
    const layout = layoutMarkers([at('crag', 0, 100, 100), at('sector', 1, 150, 140, 120)]);
    expect(layout.get('sector')).toMatchObject({ shown: true, showName: false });
  });

  it('keeps the first of two places the same size', () => {
    const layout = layoutMarkers([at('kuku', 2, 100, 100), at('egg', 2, 101, 101)]);
    expect(layout.get('kuku')).toMatchObject({ shown: true, folded: 1 });
    expect(layout.get('egg')).toMatchObject({ shown: false, foldedInto: 'kuku' });
  });

  it('keeps a small gap: badges that only touch still collide', () => {
    // Badges 28 px wide, diagonal neighbours: 1 px of air each way, under the
    // 2 px gap. The names are clear of everything.
    const layout = layoutMarkers([at('crag', 0, 100, 300), at('boulder', 2, 129, 329, 10)]);
    expect(layout.get('boulder')?.shown).toBe(false);
  });

  it('lays out nothing for no markers', () => {
    expect(layoutMarkers([]).size).toBe(0);
  });
});
