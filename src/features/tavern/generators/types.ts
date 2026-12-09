export type Language="fr"|"en";
export type Localized={fr:string;en:string};
export type Gender="male"|"female"|"neutral"|"random";
export const pick=<A extends readonly unknown[]>(values:A,rng:()=>number):A[number]=>{if(!values.length)throw Error("emptyGeneratorPool");return values[Math.max(0,Math.min(values.length-1,Math.floor(rng()*values.length)))];};
export const localized=(value:Localized,language:Language)=>value[language]??value.fr;
