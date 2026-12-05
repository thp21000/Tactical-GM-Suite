import type { StatTrackedToken } from "../statTypes";

export type TrackerMoveDirection = -1 | 1;

// The existing tracker array is the sole source of order. No extra sort index,
// migration or change to tracker identities is necessary.
export function moveTrackerInToken(
  token: StatTrackedToken,
  trackerId: string,
  direction: TrackerMoveDirection,
): StatTrackedToken {
  if (direction !== -1 && direction !== 1) return token;
  const from = token.trackers.findIndex(tracker => tracker.id === trackerId);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= token.trackers.length) return token;
  const trackers = [...token.trackers];
  [trackers[from], trackers[to]] = [trackers[to], trackers[from]];
  const previous = Date.parse(token.updatedAt);
  const timestamp = Math.max(Date.now(), Number.isFinite(previous) ? previous + 1 : 0);
  return { ...token, trackers, updatedAt: new Date(timestamp).toISOString(),
    isItemMetadataSynced: token.sourceItemId ? false : token.isItemMetadataSynced };
}
