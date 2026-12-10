import {useEffect,useMemo,useState} from "react";
import {Beer} from "lucide-react";
import {useI18n} from "../../i18n";
import type {Tavern} from "./tavernModel";
import type {TavernLifeEntry} from "./tavernLifeModel";
import type {TavernOrder} from "./tavernTransport";
import {bookingStorageKey,type BookingRegister} from "./tavernBookingModel";
import {readBookings,readCampaignClock,campaignDayLabel,calendarStorageKey,BOOKING_EVENT,type CampaignClock} from "./tavernBookingStorage";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {TavernCommercialStats} from "./TavernCommercialStats";
import {dashboardStats} from "./tavernDashboardModel";
type Destination="overview"|"menu"|"people"|"intrigue"|"orders"|"stays"|"activities"|"immersion";
export function TavernDashboard({roomId,tavern,entry,orders,ordersInvalid,published,onNavigate}:{roomId:string;tavern:Tavern;entry:TavernLifeEntry;orders:readonly TavernOrder[];ordersInvalid:boolean;published:boolean;onNavigate:(view:Destination)=>void}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [reg,setReg]=useState<BookingRegister|null>(null),[clock,setClock]=useState<CampaignClock|null>(null);
 useEffect(()=>{
  const refreshBookings=()=>{try{setReg(readBookings(roomId));}catch{setReg(null);}};
  const refreshClock=()=>setClock(readCampaignClock(roomId));
  refreshBookings();refreshClock();
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key===bookingStorageKey(roomId))refreshBookings();if(e.key===null||e.key===calendarStorageKey(roomId))refreshClock();};
  const off=subscribeCalendarProjectUpdates(m=>{if(m.storageKey===calendarStorageKey(roomId))refreshClock();});
  window.addEventListener("storage",storage);window.addEventListener(BOOKING_EVENT,refreshBookings);
  return()=>{off();window.removeEventListener("storage",storage);window.removeEventListener(BOOKING_EVENT,refreshBookings);};
 },[roomId]);
 const day=clock?.day,signature=clock?.signature;
 const stats=useMemo(()=>dashboardStats(tavern,entry,ordersInvalid?null:orders,reg,day===undefined||signature===undefined?null:{day,signature}),[tavern,entry,orders,ordersInvalid,reg,day,signature]);
 const tiles:{label:string;value:string|number;view:Destination}[]=[
 {label:"dashboardPresent",value:stats.present+" / "+stats.people,view:"people"},
 {label:"dashboardStaff",value:stats.staff,view:"people"},
 {label:"dashboardWaiting",value:stats.waiting??"—",view:"orders"},
 {label:"dashboardOpenOrders",value:stats.open??"—",view:"orders"},
 {label:"dashboardQuests",value:stats.quests,view:"intrigue"},
 {label:"rumors",value:stats.rumors,view:"intrigue"},
 {label:"dashboardOccupied",value:stats.occupied??"—",view:"stays"},
 {label:"dashboardArticles",value:stats.articles,view:"menu"}];
 return <section className="core-ws-surface"><div className="tavern-dashboard-hero">{tavern.appearance?.imageUrl?<img key={tavern.appearance.imageUrl} src={tavern.appearance.imageUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true;}}/>:<Beer size={30}/>}<div><h2>{tr("dashboard")}</h2><strong>{tavern.name}</strong><p>{tr("kind."+tavern.kind)} · {tr("standing."+tavern.standing)} · {tr("theme."+(tavern.appearance?.theme??"rustic"))}</p></div></div>
 <p>{tr("today")} : {clock?campaignDayLabel(clock,clock.day):tr("calendarMissing")}</p>
 <p>{tr("crowd")} : {tr("crowd."+entry.crowd)} · {tr(published?"dashboardPublished":"dashboardUnpublished")}</p>
 {ordersInvalid||!reg?<p role="alert" className="core-ws-error">{tr("dashboardPartial")}</p>:null}
 <div className="tavern-dashboard-grid">{tiles.map(tile=><button type="button" key={tile.label} onClick={()=>onNavigate(tile.view)}><small>{tr(tile.label)}</small><strong>{tile.value}</strong></button>)}</div>
 {stats.lodging.length?<div className="tavern-booking-summary"><strong>{tr("dashboardAvailability")}</strong>{stats.lodging.map(room=><div key={room.id} className="core-ws-line"><span>{room.name} · {tr(room.billing==="room"?"billingRoom":room.billing==="guest"?"billingGuest":"billingLegacy")}</span><strong>{room.free??"—"} / {room.total}</strong></div>)}</div>:null}
 <TavernCommercialStats tavern={tavern} orders={ordersInvalid?null:orders} bookings={reg}/>
 <div className="tavern-dashboard-actions"><button type="button" onClick={()=>onNavigate("menu")}>{tr("dashboardEditMenu")}</button><button type="button" onClick={()=>onNavigate("people")}>{tr("dashboardManagePeople")}</button><button type="button" onClick={()=>onNavigate("activities")}>{tr("activities")}</button><button type="button" onClick={()=>onNavigate("immersion")}>{tr("immersion")}</button></div>
 </section>;
}
