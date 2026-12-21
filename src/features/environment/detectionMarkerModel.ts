import type {DetectionBrief} from "./creatureDetectionModel.ts";
import {parseTransportBrief} from "./detectionTransportModel.ts";
// Coordinates are relative grid cells from a validated, decrypted brief only.
// No target IDs, map images, fog, token lookups or absolute scene positions.
export const DETECTION_DIAGRAM_SIZE=240;
export const DETECTION_DIAGRAM_CENTER=120;
const RADIUS=94;
export function layoutDetectionMarkers(raw:unknown){
 const brief=parseTransportBrief(raw);
 if(!brief)return null;
 const max=Math.max(2,...brief.markers.map(m=>Math.max(Math.abs(m.dx),Math.abs(m.dy))));
 // Stable, readable 1/2/5 scale, always large enough to contain every marker.
 const power=10**Math.floor(Math.log10(max));
 const extent=([1,2,5,10].find(n=>n*power>=max)??10)*power;
 const scale=RADIUS/extent;
 const markers=brief.markers.map((m,i)=>({...m,number:i+1,x:DETECTION_DIAGRAM_CENTER+m.dx*scale,y:DETECTION_DIAGRAM_CENTER+m.dy*scale}));
 const grid=[-1,-.5,.5,1].map(n=>DETECTION_DIAGRAM_CENTER+n*RADIUS);
 return {markers,extent,grid,presence:brief.presence};
}
export function detectionBriefForObserver<T extends {observer:string;expires:number;brief:DetectionBrief}>(received:T|null,selected:string,allowed:readonly {id:string}[],now=Date.now()):T|null{
 return received&&selected===received.observer&&allowed.some(c=>c.id===selected)&&Number.isFinite(now)&&Number.isFinite(received.expires)&&now<received.expires?received:null;
}
