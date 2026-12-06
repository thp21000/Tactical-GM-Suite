import type {StatTrackedToken,StatTracker,StatTokenCondition} from "../statTypes";
import {canViewerEditTracker,canViewerSeeCondition,type StatPermissionViewer} from "./statPermissions.ts";
export type StatMutationKind="tracker"|"condition";
function canonical(v:unknown):unknown{
 if(Array.isArray(v))return v.map(canonical);
 if(v!==null&&typeof v==="object")return Object.fromEntries(Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,canonical(x)]));
 return v;
}
const equal=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const denied=()=>{throw Error("statsPermission");};
const core=(token:StatTrackedToken)=>{const {trackers,conditions,updatedAt,...rest}=token;return rest;};
const trackerConfig=(tracker:StatTracker)=>{const {current,max,value,enabled,updatedAt,...rest}=tracker;return rest;};
export function playerConditionView(token:StatTrackedToken,viewer:StatPermissionViewer):StatTrackedToken{
 if(viewer.role==="gm")return token;
 return {...token,notes:undefined,trackers:[],conditions:token.conditions.filter(c=>canViewerSeeCondition(token,c,viewer)).map(c=>({...c,note:undefined,source:undefined,privateTextRef:undefined,derivedFrom:undefined}))};
}
export function assertPlayerStatMutation(before:StatTrackedToken,after:StatTrackedToken,viewer:StatPermissionViewer,kind:StatMutationKind){
 if(viewer.role==="gm")return;
 if(!viewer.playerId||before.isHiddenFromPlayers||!equal(core(before),core(after)))denied();
 if(kind==="tracker"){
  if(!equal(before.conditions,after.conditions)||before.trackers.length!==after.trackers.length)denied();
  for(let i=0;i<before.trackers.length;i++){
   const previous=before.trackers[i],next=after.trackers[i];
   if(equal(previous,next))continue;
   if(!canViewerEditTracker(before,previous,viewer)||!equal(trackerConfig(previous),trackerConfig(next)))denied();
  }
  return;
 }
 if(!equal(before.trackers,after.trackers))denied();
 const nextById=new Map<string,StatTokenCondition>(after.conditions.map(c=>[c.id,c]));
 if(nextById.size!==after.conditions.length||new Set(after.conditions.map(c=>c.conditionId)).size!==after.conditions.length)denied();
 for(const previous of before.conditions){
  const next=nextById.get(previous.id);
  if(!canViewerSeeCondition(before,previous,viewer)){
   if(!next||!equal(previous,next))denied();
  }else if(next&&(!canViewerSeeCondition(before,next,viewer)||next.conditionId!==previous.conditionId||next.note!==previous.note||next.source!==previous.source||!equal(next.privateTextRef,previous.privateTextRef)))denied();
 }
 for(const next of after.conditions){
  if(before.conditions.some(c=>c.id===next.id))continue;
  if(!canViewerSeeCondition(before,next,viewer)||next.note!==undefined||next.source!==undefined||next.privateTextRef!==undefined)denied();
 }
}
