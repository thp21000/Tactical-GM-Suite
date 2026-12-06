import type {StatTrackedToken,StatTracker} from "../statTypes";
// Replace only the tracker collection. Conditions, identity, assignment,
// grouping, private-note references and the token name remain independent.
export function replaceTokenTrackers(token:StatTrackedToken,trackers:StatTracker[]):StatTrackedToken{
 if(!token.trackers.length&&!trackers.length)return token;
 return {...token,trackers,updatedAt:new Date(Math.max(Date.now(),Date.parse(token.updatedAt)+1||0)).toISOString()};
}
