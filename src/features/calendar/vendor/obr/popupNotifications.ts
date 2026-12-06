import {normalizePopupPayload,parsePopupMessage,createPopupMessage,rememberPopup,popupIdValid,POPUP_LOCAL_TTL,POPUP_LOCAL_LIMIT,type PopupNotificationPayload,type PopupNotificationMessage} from "./popupNotificationPolicy";
export type {PopupNotificationPayload,PopupNotificationMessage,PopupNotificationType} from "./popupNotificationPolicy";
import {updateRoomMetadata} from "../../../../core/obr/roomGateway";
import {readPreferences} from "../../../../core/storage/preferences";
import {translate} from "../../../../i18n/translate";
import OBR from "@owlbear-rodeo/sdk";
import { absoluteDayToCalendarDate } from "../calendar/dateEngine";
import type { CalendarNotification } from "../calendar/notifications";
import type { CalendarProject, InternalTime } from "../domain/types";
import type { ViewerRole } from "./playerRole";
import { t } from "../i18n/messages";

export const POPUP_NOTIFICATION_STORAGE_PREFIX = "tgm-calendar.popupNotification.";
export const POPUP_NOTIFICATION_MODAL_ID_PREFIX = "tgm-calendar-notification-modal";
export const POPUP_NOTIFICATION_DEBUG_STORAGE_KEY = "tgm-calendar.popupNotification.debug";
export const POPUP_NOTIFICATION_CHANNEL="fr.quentin.tactical-gm-suite/calendar/popupNotification-v2";
export const PUBLIC_PLAYER_NOTIFICATION_KEY = "fr.quentin.tactical-gm-suite/calendar/publicPlayerNotificationLatest";
const SEEN_REMOTE_NOTIFICATION_STORAGE_PREFIX = "tgm-calendar.popupNotification.remoteSeen.";
const NOTIFICATION_MODAL_WIDTH = 460;
const MIN_NOTIFICATION_MODAL_HEIGHT = 220;
const SHORT_NOTIFICATION_MODAL_HEIGHT = 280;
const MEDIUM_NOTIFICATION_MODAL_HEIGHT = 340;
const MAX_NOTIFICATION_MODAL_HEIGHT = 460;
const seenByRoom=new Map<string,Record<string,number>>();
const scope=()=>OBR.isAvailable?OBR.room.id:"local-dev";
const localPrefix=()=>POPUP_NOTIFICATION_STORAGE_PREFIX+"v2."+encodeURIComponent(scope())+".";
const seenPrefix=SEEN_REMOTE_NOTIFICATION_STORAGE_PREFIX+"v2.";

const getStorage = (): Storage | undefined => {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

const isPopupNotificationDebugEnabled = (): boolean => {
  try {
    const storageEnabled = getStorage()?.getItem(POPUP_NOTIFICATION_DEBUG_STORAGE_KEY) === "1";
    const queryEnabled = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("debugPopupNotifications") === "1";
    return storageEnabled || queryEnabled;
  } catch {
    return false;
  }
};

const debugPopupNotification = (message: string, details?: unknown): void => {
  if (!isPopupNotificationDebugEnabled()) return;
  if (details === undefined) console.debug(`[Calendar OBR popup] ${message}`);
  else console.debug(`[Calendar OBR popup] ${message}`, details);
};

export const isPopupNotificationPayload = (value:unknown):value is PopupNotificationPayload=>!!normalizePopupPayload(value);

// The old markers were written once per notification and never expired.
// Only delete this module's obsolete marker namespace and expired modal entries.
function pruneLocal(storage:Storage,now:number){
 const entries:{key:string;time:number}[]=[];
 const expired:string[]=[];
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);if(!key)continue;
  if(key.startsWith(SEEN_REMOTE_NOTIFICATION_STORAGE_PREFIX)&&!key.startsWith(seenPrefix)){expired.push(key);continue;}
  if(!key.startsWith(POPUP_NOTIFICATION_STORAGE_PREFIX)||key===POPUP_NOTIFICATION_DEBUG_STORAGE_KEY||key.startsWith(SEEN_REMOTE_NOTIFICATION_STORAGE_PREFIX))continue;
  const match=key.match(/notification-(\d+)-[a-zA-Z0-9_-]+$/);
  if(!match)continue;
  const time=Number(match[1]);
  if(!Number.isFinite(time)||time>now+5000||now-time>=POPUP_LOCAL_TTL)expired.push(key);
  else entries.push({key,time});
 }
 entries.sort((a,b)=>b.time-a.time);
 expired.push(...entries.slice(POPUP_LOCAL_LIMIT-1).map(e=>e.key));
 for(const key of expired)storage.removeItem(key);
}
export const savePopupNotificationPayload=(payload:PopupNotificationPayload):string=>{
 const clean=normalizePopupPayload(payload),storage=getStorage();
 if(!clean||!storage)throw Error("calendarPopupStorage");
 const now=Date.now(),id="notification-"+now+"-"+crypto.randomUUID();
 pruneLocal(storage,now);
 storage.setItem(localPrefix()+id,JSON.stringify(clean));
 return id;
};
export const readPopupNotificationPayload=(id:string):PopupNotificationPayload|undefined=>{
 if(!popupIdValid(id))return;
 try{
  const time=Number(id.match(/^notification-(\d+)-/)?.[1]);
  if(!Number.isFinite(time)||Date.now()-time>=POPUP_LOCAL_TTL||time>Date.now()+5000)return;
  const raw=getStorage()?.getItem(localPrefix()+id);
  return raw?normalizePopupPayload(JSON.parse(raw)):undefined;
 }catch{return;}
};
export const clearPopupNotificationPayload=(id:string):void=>{
 if(!popupIdValid(id))return;
 try{getStorage()?.removeItem(localPrefix()+id);}catch{/* optional cleanup */}
};

const getNotificationModalUrl = (notificationId: string, modalId: string): string => {
  const base = typeof window !== "undefined" ? window.location.href : "https://thp21000.github.io/Tactical-GM-Suite/index.html";
  const url = new URL("index.html", base);
  url.searchParams.set("view", "calendar-notification");
  url.searchParams.set("notificationId", notificationId);
  url.searchParams.set("notificationModalId", modalId);
  return url.href;
};

export const estimateNotificationModalHeight = (payload: PopupNotificationPayload): number => {
  const textLength = [
    payload.title,
    payload.summary,
    payload.body,
    payload.playerDescription,
    payload.gmDescription,
    payload.link
  ].filter(Boolean).join(" ").length;

  if (textLength < 120) return MIN_NOTIFICATION_MODAL_HEIGHT;
  if (textLength < 300) return SHORT_NOTIFICATION_MODAL_HEIGHT;
  if (textLength < 600) return MEDIUM_NOTIFICATION_MODAL_HEIGHT;
  return MAX_NOTIFICATION_MODAL_HEIGHT;
};

export const openLocalPopupNotification = async (payload: PopupNotificationPayload): Promise<void> => {
  const notificationId = savePopupNotificationPayload(payload);
  const modalId = `${POPUP_NOTIFICATION_MODAL_ID_PREFIX}-${notificationId}`;

  if (!OBR.isAvailable) return;

  try{await OBR.modal.open({
    id: modalId,
    url: getNotificationModalUrl(notificationId, modalId),
    width: NOTIFICATION_MODAL_WIDTH,
    height: estimateNotificationModalHeight(payload)
  });}catch(error){clearPopupNotificationPayload(notificationId);throw error;}
};


export const sendPopupNotification = openLocalPopupNotification;

function acceptOnce(roomId:string,id:string){
 const key=seenPrefix+encodeURIComponent(roomId),now=Date.now();
 let previous:unknown=seenByRoom.get(roomId)??{};
 try{
  const storage=getStorage(),raw=storage?.getItem(key);
  if(raw)previous={...previous as object,...JSON.parse(raw)};
 }catch{/* use bounded memory fallback */}
 const result=rememberPopup(previous,id,now);
 seenByRoom.set(roomId,result.seen);
 while(seenByRoom.size>8){const first=seenByRoom.keys().next().value;if(first===undefined)break;seenByRoom.delete(first);}
 if(result.accepted)try{getStorage()?.setItem(key,JSON.stringify(result.seen));}catch{/* optional cache */}
 return result.accepted;
}
export const sendPopupNotificationToPlayers=async(payload:PopupNotificationPayload):Promise<void>=>{
 if(payload.audience!=="players")throw Error("Player audience required");
 if(!OBR.isAvailable)return;
 const roomId=OBR.room.id;
 if(await OBR.player.getRole()!=="GM"||OBR.room.id!==roomId)return;
 try{
  const message=createPopupMessage(payload,roomId,crypto.randomUUID(),Date.now());
  if(OBR.room.id!==roomId||await OBR.player.getRole()!=="GM"||OBR.room.id!==roomId)return;
  await OBR.broadcast.sendMessage(POPUP_NOTIFICATION_CHANNEL,message,{destination:"REMOTE"});
 }catch(error){
  if(error instanceof Error&&error.message==="calendarPopupInvalidOrTooLarge"){
   void OBR.notification.show(translate(readPreferences().language,"calendarAddon.integration.popupTooLarge"),"ERROR").catch(()=>undefined);
  }
  throw error;
 }
};
// Clear only the retired transient notification key, never calendar project data.
export async function clearLegacyPlayerPopup():Promise<void>{
 if(!OBR.isAvailable||!OBR.isReady||await OBR.player.getRole()!=="GM")return;
 await updateRoomMetadata(current=>current[PUBLIC_PLAYER_NOTIFICATION_KEY]!=null?{[PUBLIC_PLAYER_NOTIFICATION_KEY]:null}:{});
}
export const setupPopupNotificationListener=(viewerRole:ViewerRole,onNotification?:(payload:PopupNotificationPayload)=>void):(()=>void)=>{
 if(viewerRole==="gm"||!OBR.isAvailable)return()=>undefined;
 let active=true,off:(()=>void)|undefined;
 OBR.onReady(()=>{
  if(!active)return;
  const roomId=OBR.room.id;
  const alive=()=>active&&OBR.room.id===roomId&&readPreferences().moduleStates.calendar===true;
  let partySeen=false,gmIds=new Set<string>();
  const update=(players:Awaited<ReturnType<typeof OBR.party.getPlayers>>>)=>{
   if(alive())gmIds=new Set(players.filter(p=>p.role==="GM").map(p=>p.connectionId));
  };
  const offParty=OBR.party.onChange(players=>{partySeen=true;update(players);});
  void OBR.party.getPlayers().then(players=>{if(!partySeen)update(players);}).catch(()=>undefined);
  const offMessage=OBR.broadcast.onMessage(POPUP_NOTIFICATION_CHANNEL,event=>{
   if(!alive()||!gmIds.has(event.connectionId))return;
   const message=parsePopupMessage(event.data,roomId,Date.now());
   if(!message||!acceptOnce(roomId,message.id))return;
   onNotification?.(message.payload);
   void openLocalPopupNotification(message.payload).catch(error=>debugPopupNotification("remote modal failed",error));
  });
  off=()=>{offParty();offMessage();};
 });
 return()=>{active=false;off?.();};
};

const getCurrentDateLabel = (project: CalendarProject, time: InternalTime): string => {
  const date = absoluteDayToCalendarDate(time, project.calendarSystem);
  return `${date.weekdayName ?? ""} ${date.dayOfMonth} ${date.monthName} ${date.year}`.trim();
};

const getTimeLabel = (time: InternalTime): string => `${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}`;

export const notificationToPopupPayload = (project: CalendarProject, notification: CalendarNotification, time: InternalTime): PopupNotificationPayload => {
  const date = getCurrentDateLabel(project, time);
  const timeLabel = getTimeLabel(time);

  if (notification.type === "event" || notification.type === "eventReminder") {
    const event = project.events.find((item) => item.id === notification.sourceId);
    const type = notification.type === "eventReminder" ? "eventReminder" : "event";
    return {
      type,
      audience: "gm",
      title: event?.name ?? notification.title,
      body: notification.type === "eventReminder"
        ? t(project.locale, "notifications.eventReminder")
        : event?.summary || notification.summary || event?.name || notification.title,
      date,
      timeLabel,
      icon: event?.icon,
      summary: event?.summary || notification.summary,
      playerDescription: event?.playerDescription,
      gmDescription: event?.gmDescription,
      link: event?.link
    };
  }

  if (notification.type === "weather") {
    const event = project.weatherEvents.find((item) => item.id === notification.sourceId);
    return {
      type: "weather",
      audience: "gm",
      title: event?.name ?? notification.title,
      body: event?.summary || notification.summary || event?.name || notification.title,
      date,
      timeLabel,
      icon: event?.icon,
      summary: event?.summary || notification.summary,
      playerDescription: event?.playerDescription,
      gmDescription: event?.gmDescription,
      link: event?.link
    };
  }

  const event = (project.moonEvents ?? []).find((item) => item.id === notification.sourceId);
  return {
    type: "moon",
    audience: "gm",
    title: event?.name ?? notification.title,
    body: event?.summary || notification.summary || event?.name || notification.title,
    date,
    timeLabel,
    icon: event?.icon,
    summary: event?.summary || notification.summary,
    playerDescription: event?.playerDescription,
    gmDescription: event?.gmDescription
  };
};