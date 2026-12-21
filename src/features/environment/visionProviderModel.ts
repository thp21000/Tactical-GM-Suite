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
 return JSON.stringify(items.flatMap(i=>{const tags=providerFingerprint(i.metadata);return tags==="[]"&&i.type!=="LIGHT"&&i.type!=="WALL"&&i.layer!=="FOG"?[]:[[i.id,i.type,i.layer,tags]];}).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
}
export function inspectVisionProviders(meta:Record<string,unknown>,shared:readonly ProviderItem[],local:readonly ProviderItem[]|null){
 const smokeConfigured=hasSmokeConfiguration(meta,shared),spectreConfigured=hasNamespace(meta,SPECTRE_PREFIX)||shared.some(i=>hasNamespace(i.metadata,SPECTRE_PREFIX));
 const seen=new Map(shared.map(i=>[i.id,i]));for(const item of local??[])seen.set(item.id,item);
 const all=[...seen.values()],smokeItems=all.filter(i=>hasNamespace(i.metadata,SMOKE_PREFIX));
 const smokeLights=smokeItems.filter(i=>i.type==="LIGHT").length,smokeWalls=smokeItems.filter(i=>i.type==="WALL").length,smokeEffects=smokeItems.filter(i=>i.type==="EFFECT").length;
 const otherLights=all.filter(i=>i.type==="LIGHT"&&!hasNamespace(i.metadata,SMOKE_PREFIX)&&typeof i.metadata["fr.quentin.tactical-gm-suite/environment/localNativePilot"]!=="string"&&typeof i.metadata["fr.quentin.tactical-gm-suite/environment/localNativePlayer"]!=="string"&&typeof i.metadata["fr.quentin.tactical-gm-suite/environment/localNativeEmitter"]!=="string").length;
 const spectreItems=all.filter(i=>hasNamespace(i.metadata,SPECTRE_PREFIX)).length;
 const status=local===null?"unknown":smokeLights+smokeWalls+smokeEffects>0?"smokeRendered":smokeConfigured||smokeItems.length>0?"smokeConfigured":otherLights>0?"otherLights":"noEvidence";
 return {status,smokeConfigured,smokeLights,smokeWalls,smokeEffects,otherLights,spectreConfigured,spectreItems,known:local!==null} as const;
}

// Configuration keys on scene metadata or shared character images alone do
// not establish that an external renderer is running. Local provider items
// and actual shared geometry/effects are evidence and remain blocking.
export function hasRenderedVisionProvider(prefix:string,shared:readonly ProviderItem[],local:readonly ProviderItem[]){
 return local.some(i=>hasNamespace(i.metadata,prefix))||shared.some(i=>hasNamespace(i.metadata,prefix)&&(i.layer==="FOG"||["WALL","LIGHT","EFFECT","CURVE","PATH","SHAPE"].includes(i.type)));
}
