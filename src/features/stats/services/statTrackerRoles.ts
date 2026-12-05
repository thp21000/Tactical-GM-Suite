import type {StatTrackerRole,StatTrackerVisualType,StatTracker} from "../statTypes";
export function allowedTrackerRoles(type:StatTrackerVisualType):readonly StatTrackerRole[]{
  if(type==="bar")return ["none","hp"];
  if(type==="counter"||type==="readonly")return ["none","ac","tempHp"];
  return [];
}
export function normalizeTrackerRole(type:StatTrackerVisualType,role:unknown):StatTrackerRole{
  return allowedTrackerRoles(type).includes(role as StatTrackerRole)?role as StatTrackerRole:"none";
}
// A duplicate is ambiguous, never select based on ordering or names.
export function findRoleTracker(trackers:readonly StatTracker[],role:Exclude<StatTrackerRole,"none">):StatTracker|undefined{
  const matches=trackers.filter(t=>normalizeTrackerRole(t.visualType,t.semanticRole)===role);
  return matches.length===1?matches[0]:undefined;
}
