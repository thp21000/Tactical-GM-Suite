import {normalizeTavernLibrary,type Tavern} from "./tavernModel.ts";
import {normalizeLifeRegister,emptyLife,type TavernLifeEntry} from "./tavernLifeModel.ts";
export const MAX_TEMPLATE_BYTES=8*1024*1024;
const FORMAT="tactical-gm-suite.tavern-template";
export type TavernTemplate={format:typeof FORMAT;version:1;tavern:Tavern;life:TavernLifeEntry};
function cleanTemplate(tavern:unknown,life:unknown):TavernTemplate{
 const t=normalizeTavernLibrary({version:1,establishments:[tavern]}).establishments[0];
 const e=normalizeLifeRegister({version:1,establishments:[life]}).establishments[0];
 if(e.tavernId!==t.id)throw Error("invalid");
 const people=e.people.map(p=>{if(p.token?.kind!=="scene")return p;const {token,...rest}=p;void token;return rest;});
 return {format:FORMAT,version:1,tavern:t,life:{...emptyLife(t.id),people,rumors:e.rumors}};
}
export function createTavernTemplate(tavern:Tavern,life?:TavernLifeEntry):TavernTemplate{
 const e=life??emptyLife(tavern.id);
 return cleanTemplate(tavern,{...emptyLife(tavern.id),people:e.people,rumors:e.rumors});
}
export function instantiateTavernTemplate(raw:unknown,id:string=crypto.randomUUID()):TavernTemplate{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("invalid");
 const r=raw as Record<string,unknown>;if(r.format!==FORMAT||r.version!==1)throw Error("invalid");
 const result=cleanTemplate(r.tavern,r.life);
 return cleanTemplate({...result.tavern,id},{...result.life,tavernId:id});
}
