// Pure validation of the transient notification transport and browser cache.
export type PopupNotificationType="event"|"eventReminder"|"dayNote"|"weather"|"moon";
export type PopupNotificationPayload={
 type:PopupNotificationType;audience:"gm"|"players";title:string;body:string;date:string;
 icon?:string;summary?:string;playerDescription?:string;gmDescription?:string;timeLabel?:string;link?:string;
};
export type PopupNotificationMessage={type:"popup-notification";version:2;roomId:string;id:string;createdAt:number;payload:PopupNotificationPayload};
export const POPUP_MAX_BYTES=12000;
export const POPUP_TTL=60_000;
export const POPUP_LOCAL_TTL=24*60*60*1000;
export const POPUP_LOCAL_LIMIT=64;
export const POPUP_SEEN_LIMIT=128;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const text=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
export const popupIdValid=(v:unknown):v is string=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,128}$/.test(v);
const types=new Set(["event","eventReminder","dayNote","weather","moon"]);
export function safePopupLink(value:unknown):string|undefined{
 if(!text(value,2048)||/[\u0000-\u001f\u007f]/.test(value))return;
 try{const u=new URL(value);if((u.protocol==="https:"||u.protocol==="http:")&&!u.username&&!u.password)return u.href;}catch{/* invalid */}
}
export function normalizePopupPayload(value:unknown):PopupNotificationPayload|undefined{
 if(!record(value)||typeof value.type!=="string"||!types.has(value.type)||!(value.audience==="gm"||value.audience==="players")||
 !text(value.title,512)||!text(value.body,32768)||!text(value.date,512))return;
 const result:PopupNotificationPayload={type:value.type as PopupNotificationType,audience:value.audience,title:value.title,body:value.body,date:value.date};
 for(const [key,max] of [["icon",128],["summary",32768],["playerDescription",32768],["gmDescription",32768],["timeLabel",128]] as const){
  if(value[key]===undefined)continue;
  if(!text(value[key],max))return;
  if(key!=="gmDescription"||value.audience==="gm")result[key]=value[key] as string;
 }
 const link=safePopupLink(value.link);if(link)result.link=link;
 return result;
}
const bytes=(v:unknown)=>new TextEncoder().encode(JSON.stringify(v)).byteLength;
export function parsePopupMessage(value:unknown,roomId:string,now:number):PopupNotificationMessage|undefined{
 if(!record(value)||value.type!=="popup-notification"||value.version!==2||value.roomId!==roomId||!text(roomId,256)||!roomId||
 !popupIdValid(value.id)||typeof value.createdAt!=="number"||!Number.isSafeInteger(value.createdAt)||
 value.createdAt>now+5000||now-value.createdAt>=POPUP_TTL)return;
 const payload=normalizePopupPayload(value.payload);
 if(!payload||payload.audience!=="players")return;
 // Bound the entire received object, including unrecognized fields.
 try{if(bytes(value)>POPUP_MAX_BYTES)return;}catch{return;}
 return {type:"popup-notification",version:2,roomId,id:value.id,createdAt:value.createdAt,payload};
}
export function createPopupMessage(payload:PopupNotificationPayload,roomId:string,id:string,now:number){
 const result=parsePopupMessage({type:"popup-notification",version:2,roomId,id,createdAt:now,payload:normalizePopupPayload(payload)},roomId,now);
 if(!result)throw Error("calendarPopupInvalidOrTooLarge");
 return result;
}
export function pruneSeen(value:unknown,now:number):Record<string,number>{
 if(!record(value))return {};
 return Object.fromEntries(Object.entries(value).filter(([id,time])=>popupIdValid(id)&&typeof time==="number"&&Number.isFinite(time)&&time<=now&&now-time<POPUP_TTL)
 .sort((a,b)=>Number(b[1])-Number(a[1])).slice(0,POPUP_SEEN_LIMIT)) as Record<string,number>;
}
export function rememberPopup(value:unknown,id:string,now:number){
 const seen=pruneSeen(value,now);
 if(!popupIdValid(id)||Object.prototype.hasOwnProperty.call(seen,id))return {accepted:false,seen};
 return {accepted:true,seen:pruneSeen({...seen,[id]:now},now)};
}
