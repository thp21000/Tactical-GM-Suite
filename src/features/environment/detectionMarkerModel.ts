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

// Local game-map markers intentionally omit observed creatures and presence-only
// information. They are snapshots, never attached to actual target tokens.
export const DETECTION_MAP_OWNER="fr.quentin.tactical-gm-suite/environment/detectionMapMarker";
export const MAX_DETECTION_MAP_MARKERS=32;
export function planDetectionMapMarkers(raw:unknown,origin:{x:number;y:number},dpi:number){
 const brief=parseTransportBrief(raw);
 if(!brief||![origin.x,origin.y,dpi].every(Number.isFinite)||dpi<=0||dpi>10000)return null;
 const hidden=brief.markers.filter(m=>m.kind==="hidden");
 if(hidden.length>MAX_DETECTION_MAP_MARKERS)return null;
 const points=hidden.map(m=>({x:origin.x+m.dx*dpi,y:origin.y+m.dy*dpi}));
 if(points.some(p=>![p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e9)))return null;
 return {points,radius:Math.min(100,Math.max(4,dpi*.16))};
}
export function detectionMapOwned(item:{type:string;metadata:Record<string,unknown>}){
 return (item.type==="PATH"||item.type==="IMAGE")&&Object.prototype.hasOwnProperty.call(item.metadata,DETECTION_MAP_OWNER);
}
export function validDetectionMapLease(raw:unknown,room:string,connection:string,now=Date.now()){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return false;
 const x=raw as Record<string,unknown>;
 return x.v===1&&x.room===room&&x.connection===connection&&typeof x.session==="string"&&x.session.length===36&&typeof x.expires==="number"&&Number.isSafeInteger(x.expires)&&x.expires>now&&x.expires<=now+65_000;
}

// Optional identified symbols use only confirmed relative positions. Names
// stay in the private panel; no target image or identity is embedded in paths.
export function planIdentifiedDetectionMarkers(raw:unknown,origin:{x:number;y:number},dpi:number){
 const brief=parseTransportBrief(raw);
 if(!brief)return null;
 return planDetectionMapMarkers({markers:brief.markers.filter(m=>m.kind==="observed").map(m=>({kind:"hidden",dx:m.dx,dy:m.dy})),presence:false},origin,dpi);
}

export function planDetectionArtMarkers(raw:unknown,origin:{x:number;y:number},dpi:number){
 const brief=parseTransportBrief(raw);
 if(!brief||![origin.x,origin.y,dpi].every(Number.isFinite)||dpi<=0||dpi>10000)return null;
 const entries=brief.markers.flatMap(m=>m.kind==="observed"&&m.art?[{art:m.art,position:{x:origin.x+m.dx*dpi,y:origin.y+m.dy*dpi}}]:[]);
 if(entries.length>MAX_DETECTION_MAP_MARKERS||entries.some(e=>![e.position.x,e.position.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=1e9)))return null;
 return entries;
}

// A heartbeat contains no perception data, only ephemeral projection ownership.
// An expired/missing heartbeat is a fail-closed signal for the independent sweeper.
export const DETECTION_MAP_HEARTBEAT_PREFIX="fr.quentin.tactical-gm-suite/environment/detectionMapHeartbeat/";
export const DETECTION_MAP_HEARTBEAT_MS=7000;
export function detectionMapHeartbeatKey(room:string,connection:string){return DETECTION_MAP_HEARTBEAT_PREFIX+encodeURIComponent(room)+"/"+encodeURIComponent(connection);}
export function detectionMapHeartbeatValid(raw:unknown,tag:unknown,room:string,connection:string,now=Date.now()){
 if(!validDetectionMapLease(tag,room,connection,now)||!raw||typeof raw!=="object"||Array.isArray(raw))return false;
 const t=tag as Record<string,unknown>,h=raw as Record<string,unknown>;
 return Object.keys(h).length===3&&h.session===t.session&&h.expires===t.expires&&typeof h.until==="number"&&Number.isSafeInteger(h.until)&&h.until>now&&h.until<=now+DETECTION_MAP_HEARTBEAT_MS&&h.until<=Number(t.expires);
}
export function detectionMapCleanupIds(items:readonly {id:string;type:string;metadata:Record<string,unknown>}[],scope:{room:string;connection:string;role:string;enabled:boolean;force:boolean},heartbeat:unknown,now=Date.now()){
 return items.filter(i=>detectionMapOwned(i)&&(scope.force||scope.role!=="PLAYER"||!scope.enabled||!detectionMapHeartbeatValid(heartbeat,i.metadata[DETECTION_MAP_OWNER],scope.room,scope.connection,now))).map(i=>i.id);
}
