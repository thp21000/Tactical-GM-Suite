export type Language="fr"|"en";
export type Localized={fr:string;en:string};
export type Gender="male"|"female"|"neutral"|"random";
export const pick=<A extends readonly unknown[]>(values:A,rng:()=>number):A[number]=>{if(!values.length)throw Error("emptyGeneratorPool");const roll=rng();if(!Number.isFinite(roll))throw Error("invalidGeneratorRandom");return values[Math.max(0,Math.min(values.length-1,Math.floor(roll*values.length)))];};
export const localized=(value:Localized,language:Language)=>value[language]??value.fr;

// A positive weight favours a record without excluding compatible alternatives.
export function weightedPick<T>(values:readonly T[],weight:(value:T)=>number,rng:()=>number):T{
 if(!values.length)throw Error("emptyGeneratorPool");const weights=values.map(weight);if(weights.some(w=>!Number.isFinite(w)||w<=0))throw Error("invalidGeneratorWeight");
 const total=weights.reduce((a,b)=>a+b,0);const random=rng();if(!Number.isFinite(random))throw Error("invalidGeneratorRandom");let roll=Math.max(0,Math.min(.999999999,random))*total;for(let i=0;i<values.length;i++){roll-=weights[i];if(roll<0)return values[i];}return values[values.length-1];
}
