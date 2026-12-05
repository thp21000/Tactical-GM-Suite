import type {StatTracker} from "../../stats/statTypes";
export function isZeroHitPoints(trackers:readonly StatTracker[]):boolean{
  const hp=trackers.filter(t=>t.visualType==="bar"&&/^(pv|hp|points? de vie|hit points?)$/i.test(t.name.trim().replace(/\s+/g," ")));
  return hp.length===1&&typeof hp[0].current==="number"&&Number.isFinite(hp[0].current)&&hp[0].current<=0&&typeof hp[0].max==="number"&&Number.isFinite(hp[0].max)&&hp[0].max>0;
}
