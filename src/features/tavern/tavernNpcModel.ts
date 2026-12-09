export const npcRoles=["staff","regular","visitor"] as const;
export type NpcRole=typeof npcRoles[number];
export const questStatuses=["open","active","done","failed"] as const;
export type QuestStatus=typeof questStatuses[number];
export type TavernQuest={id:string;title:string;objective:string;success?:string;reward:string;secret:string;status:QuestStatus;dialogue?:boolean};
export const MAX_QUESTS=10;
export type NpcToken={kind:"preset";role:NpcRole;variant:number}|{kind:"scene";itemId:string;url:string;width:number;height:number;mime:string};
const rec=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid");return v as Record<string,unknown>;};
const str=(v:unknown,n:number,required=false)=>{if(typeof v!=="string"||v.length>n||required&&!v.trim())throw Error("invalid");return v.trim();};
const id=(v:unknown)=>{const s=str(v,80,true);if(!/^[A-Za-z0-9_-]+$/.test(s)||["__proto__","constructor","prototype"].includes(s))throw Error("invalid");return s;};
const int=(v:unknown,min:number,max:number)=>{if(typeof v!=="number"||!Number.isSafeInteger(v)||v<min||v>max)throw Error("invalid");return v;};
export function normalizeNpcToken(raw:unknown):NpcToken{
 const r=rec(raw);
 if(r.kind==="preset"){if(!npcRoles.includes(r.role as NpcRole))throw Error("invalid");return {kind:"preset",role:r.role as NpcRole,variant:int(r.variant,1,3)};}
 if(r.kind!=="scene")throw Error("invalid");
 const url=new URL(str(r.url,3000,true));if(url.protocol!=="https:"||url.username||url.password)throw Error("invalid");
 const mime=str(r.mime,80,true);if(!/^image\/(png|jpeg|webp|gif|svg\+xml|avif|bmp)$/i.test(mime))throw Error("invalid");
 return {kind:"scene",itemId:id(r.itemId),url:url.href,width:int(r.width,1,20000),height:int(r.height,1,20000),mime};
}
export function normalizeQuests(raw:unknown):TavernQuest[]{
 if(!Array.isArray(raw)||raw.length>MAX_QUESTS)throw Error("invalid");
 const seen=new Set<string>();return raw.map(v=>{const r=rec(v),uid=id(r.id);if(seen.has(uid)||!questStatuses.includes(r.status as QuestStatus)||(r.dialogue!==undefined&&typeof r.dialogue!=="boolean"))throw Error("invalid");seen.add(uid);return {id:uid,title:str(r.title,120,true),objective:str(r.objective,1000,true),...(r.success===undefined?{}:{success:str(r.success,1000)}),reward:str(r.reward,300),secret:str(r.secret,600),status:r.status as QuestStatus,...(r.dialogue===undefined?{}:{dialogue:r.dialogue as boolean})};});
}
export const createQuest=(title:string,id:string=crypto.randomUUID()):TavernQuest=>({id,title,objective:"",reward:"",secret:"",status:"open"});
export function generateQuest(t:(k:string)=>string,rng=Math.random,uid:string=crypto.randomUUID()):TavernQuest{
 const titles=t("tavern.gen.quest.title").split("|"),objectives=t("tavern.gen.quest.objective").split("|"),n=Math.min(titles.length-1,Math.floor(rng()*titles.length));
 return {...createQuest(titles[n],uid),objective:objectives[n]??objectives[0],reward:t("tavern.gen.quest.reward"),secret:t("tavern.gen.quest.secret")};
}
export function presetTokenPath(token:Extract<NpcToken,{kind:"preset"}>){return "assets/tavern/"+token.role+"-"+token.variant+".svg";}
