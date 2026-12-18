/** A rectangle on screen, in CSS pixels. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A marker as it sits on screen right now. */
export interface PlacedMarker {
  id: string;
  /** 0 for the biggest places; bigger places are placed first and win. */
  rank: number;
  badge: Box;
  name: Box;
}

export interface MarkerLayout {
  /** False when the marker is folded into a bigger one nearby. */
  shown: boolean;
  showName: boolean;
  /** How many markers are folded into this one. */
  folded: number;
  /** The marker this one is folded into. */
  foldedInto?: string;
}

/** Room kept between marks, so they never look glued together. */
const GAP_PX = 2;

function collide(a: Box, b: Box): boolean {
  return (
    a.left < b.right + GAP_PX && b.left < a.right + GAP_PX && a.top < b.bottom + GAP_PX && b.top < a.bottom + GAP_PX
  );
}

/**
 * Decides which markers and names to show so nothing overlaps, the way map
 * labels are placed: greedily, most important first. Biggest places come
 * first (ties keep the given order). A badge that would touch anything
 * already placed folds into that marker, which counts it; a name that would
 * touch anything already placed is hidden.
 */
export function layoutMarkers(markers: readonly PlacedMarker[]): Map<string, MarkerLayout> {
  const ordered = [...markers].sort((a, b) => a.rank - b.rank);
  const placed: { owner: string; box: Box }[] = [];
  const layout = new Map<string, MarkerLayout>();

  for (const marker of ordered) {
    const hit = placed.find((mark) => collide(marker.badge, mark.box));
    if (hit) {
      layout.set(marker.id, { shown: false, showName: false, folded: 0, foldedInto: hit.owner });
      layout.get(hit.owner)!.folded++;
      continue;
    }
    placed.push({ owner: marker.id, box: marker.badge });
    const showName = !placed.some((mark) => mark.owner !== marker.id && collide(marker.name, mark.box));
    if (showName) placed.push({ owner: marker.id, box: marker.name });
    layout.set(marker.id, { shown: true, showName, folded: 0 });
  }
  return layout;
}
