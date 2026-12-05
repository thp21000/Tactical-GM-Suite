import { barRatio, finiteNumber } from "./statTrackerNumbers";
import type { StatTrackedToken, StatTracker } from "../statTypes";

export function getTrackerPercent(tracker: StatTracker): number | undefined {
  if (tracker.visualType !== "bar" || finiteNumber(tracker.max) <= 0) return undefined;
  return barRatio(tracker.current, tracker.max) * 100;
}

export function getTokenTrackerCount(token: StatTrackedToken): number {
  return token.trackers.length;
}

export function getVisibleOnTokenCount(tokens: StatTrackedToken[]): number {
  return tokens.reduce((total, token) => total + token.trackers.filter((tracker) => tracker.showOnToken).length, 0);
}
