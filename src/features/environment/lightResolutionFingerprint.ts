import type {Item} from "@owlbear-rodeo/sdk";
import type {LightScene,NativeWall} from "./lightModel.ts";
import {shapeEmitter} from "./lightCarrierGeometry.ts";
// Geometry-only projection for cache keys and shared item events. Wall
// order is preserved because the resolver has a bounded near-wall budget.
export function lightingItemSignature(items:Item[],state:LightScene){
 const enabled=state.lights.filter(l=>l.enabled&&l.intensity>0),walls=enabled.some(l=>l.walls);
 const ids=new Set(enabled.flatMap(l=>l.anchor.kind!=="fixed"?[l.anchor.itemId]:[]));
 if(!walls&&!ids.size)return "[]";
 return JSON.stringify(items.flatMap<unknown[]>(i=>{
  if(i.type==="WALL"){const w=i as Item&NativeWall;return walls?[[w.id,w.visible,w.position,w.scale,w.rotation,w.doubleSided,w.points,w.zIndex]]:[];}
  return ids.has(i.id)?[[i.id,i.visible,i.position,i.rotation,i.type,i.layer,i.type==="SHAPE"?shapeEmitter(i):null]]:[];
 }));
}
