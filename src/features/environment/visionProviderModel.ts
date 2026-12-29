// Read-only compatibility detection; namespace signals are not proof that an extension is installed.
export const SMOKE_PREFIX="com.battle-system.smoke/";
export const SPECTRE_PREFIX="com.battle-system.spectre/";
export type ProviderItem={id:string;type:string;layer:string;metadata:Record<string,unknown>};
const hasNamespace=(meta:Record<string,unknown>,prefix:string)=>Object.keys(meta).some(k=>k.startsWith(prefix));
export function hasSmokeConfiguration(meta:Record<string,unknown>,items:readonly ProviderItem[]){
 return hasNamespace(meta,SMOKE_PREFIX)||items.some(i=>hasNamespace(i.metadata,SMOKE_PREFIX));
}
export function providerFingerprint(meta:Record<string,unknown>){
 return JSON.stringify(Object.keys(meta).filter(k=>k.startsWith(SMOKE_PREFIX)||k.startsWith(SPECTRE_PREFIX)).sort());
}
export function providerItemFingerprint(items:readonly ProviderItem[]){
 return JSON.stringify(items.flatMap(i=>{const tags=Object.entries(i.metadata).filter(([k])=>k.startsWith(SMOKE_PREFIX)||k.startsWith(SPECTRE_PREFIX)).sort(([a],[b])=>a.localeCompare(b));return !tags.length&&i.type!=="LIGHT"&&i.type!=="WALL"&&i.layer!=="FOG"?[]:[[i.id,i.type,i.layer,tags]];}).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
}
export function inspectVisionProviders(meta:Record<string,unknown>,shared:readonly ProviderItem[],local:readonly ProviderItem[]|null){
 const smokeConfigured=hasSmokeConfiguration(meta,shared),spectreConfigured=hasNamespace(meta,SPECTRE_PREFIX)||shared.some(i=>hasNamespace(i.metadata,SPECTRE_PREFIX));
 const seen=new Map(shared.map(i=>[i.id,i]));for(const item of local??[])seen.set(item.id,item);
 const all=[...seen.values()],smokeItems=all.filter(i=>hasNamespace(i.metadata,SMOKE_PREFIX));
 const smokeLights=smokeItems.filter(i=>i.type==="LIGHT").length,smokeWalls=smokeItems.filter(i=>i.type==="WALL").length,smokeEffects=smokeItems.filter(i=>i.type==="EFFECT").length;
 const otherLights=all.filter(i=>i.type==="LIGHT"&&!hasNamespace(i.metadata,SMOKE_PREFIX)&&typeof i.metadata["fr.quentin.tactical-gm-suite/environment/localNativePilot"]!=="string"&&typeof i.metadata["fr.quentin.tactical-gm-suite/environment/localNativePlayer"]!=="string"&&typeof i.metadata["fr.quentin.tactical-gm-suite/environment/localNativeEmitter"]!=="string").length;
 const spectreItems=all.filter(i=>hasNamespace(i.metadata,SPECTRE_PREFIX)).length;
 const blockers=renderedVisionProviderItems(SMOKE_PREFIX,shared,local??[]);
 const smokeObstacles=blockers.filter(b=>b.scope==="shared"&&b.item.metadata[SMOKE_PREFIX+"isVisionLine"]===true).length;
 const smokeOther=blockers.filter(b=>!["LIGHT","WALL","EFFECT"].includes(b.item.type)).length;
 const status=local===null?"unknown":blockers.length>0?"smokeRendered":smokeConfigured||smokeItems.length>0?"smokeConfigured":otherLights>0?"otherLights":"noEvidence";
 return {status,smokeConfigured,smokeLights,smokeWalls,smokeEffects,smokeObstacles,smokeOther,smokeBlockers:blockers.map(b=>({id:b.item.id,type:b.item.type,layer:b.item.layer,scope:b.scope,keys:Object.keys(b.item.metadata).filter(k=>k.startsWith(SMOKE_PREFIX)).map(k=>k.slice(SMOKE_PREFIX.length))})),otherLights,spectreConfigured,spectreItems,known:local!==null} as const;
}

// Configuration keys on scene metadata or shared character images alone do
// not establish that an external renderer is running. Local provider items
// and actual shared geometry/effects are evidence and remain blocking.
// These are profile settings, not local rendering ownership. A copied
// ordinary token carrying only these keys must not block native vision.
const smokeProfileKeys=new Set(["visionRange","visionFallOff","visionInAngle","visionOutAngle","visionDark","visionSourceRange","visionBlind","visionFacing","unitDepth","isTorch","isAutoHidden","hiddenToken"]);
function smokeProfileOnly(i:ProviderItem,prefix:string){
 return prefix===SMOKE_PREFIX&&i.type==="IMAGE"&&["CHARACTER","MOUNT","MAP"].includes(i.layer)&&Object.keys(i.metadata).filter(k=>k.startsWith(prefix)).every(k=>smokeProfileKeys.has(k.slice(prefix.length)));
}
export function renderedVisionProviderItems(prefix:string,shared:readonly ProviderItem[],local:readonly ProviderItem[]){
 return [...shared.filter(i=>hasNamespace(i.metadata,prefix)&&(i.layer==="FOG"||i.metadata[prefix+"isVisionLine"]===true||["WALL","LIGHT","EFFECT","CURVE","PATH","SHAPE"].includes(i.type))).map(item=>({scope:"shared" as const,item})),
 ...local.filter(i=>hasNamespace(i.metadata,prefix)&&!smokeProfileOnly(i,prefix)).map(item=>({scope:"local" as const,item}))];
}
export function hasRenderedVisionProvider(prefix:string,shared:readonly ProviderItem[],local:readonly ProviderItem[]){
 return renderedVisionProviderItems(prefix,shared,local).length>0;
}
// Only explicit generated Smoke artifacts can be removed by the local
// recovery action. Never delete ordinary tokens or shared source objects.
export function smokeGeneratedLocal(i:ProviderItem){
 const m=i.metadata,k=(s:string)=>m[SMOKE_PREFIX+s]===true;
 return i.type==="WALL"&&k("isVisionWall")||i.type==="LIGHT"&&(k("isVisionLight")||k("isPersistentLight"))||
 i.type==="IMAGE"&&k("localDoor")||
 i.type==="EFFECT"&&(k("isFogEffect")||k("isDarkVision")||typeof m[SMOKE_PREFIX+"isTrailingFogLight"]==="string"||typeof m[SMOKE_PREFIX+"isTrailingFogger"]==="string");
}
