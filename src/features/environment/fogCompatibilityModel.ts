export const FOG_COMPAT_KEY="fr.quentin.tactical-gm-suite/environment/fogCompatibility";
export type FogCompatibility="auto"|"external";
export type FogIndicators={walls:number;lights:number;fog:boolean;known:boolean};
export const parseFogCompatibility=(value:unknown):FogCompatibility=>value==null||value==="auto"?"auto":"external";
export const unknownFog=():FogIndicators=>({walls:0,lights:0,fog:false,known:false});
export function protectFog(mode:FogCompatibility,signals:FogIndicators){
 return mode==="external"||!signals.known||signals.fog||signals.walls>0||signals.lights>0;
}
export function mergeById<T extends {id:string}>(shared:readonly T[],local:readonly T[]):T[]{
 const byId=new Map(shared.map(item=>[item.id,item]));
 for(const item of local)byId.set(item.id,item);
 return [...byId.values()];
}

// Read-only indicators, never provider detection or proof of player sight.
export function visionCompatibilityStatus(mode:FogCompatibility,signals:FogIndicators,wallsKnown:boolean){
 return {mode,signalsKnown:signals.known,wallsKnown,protected:protectFog(mode,signals),walls:signals.known?signals.walls:null,lights:signals.known?signals.lights:null,fog:signals.known?signals.fog:null} as const;
}
