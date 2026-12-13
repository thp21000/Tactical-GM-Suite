import {useEffect,useMemo,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {BedDouble,CalendarDays,Plus} from "lucide-react";
import {useI18n} from "../../i18n";
import {ModalDialog} from "../../shared/components/ModalDialog";
import {subscribeCalendarProjectUpdates} from "../calendar/vendor/storage/projectSync";
import {formatTavernPrice,roomInventory,roomUnits,roomQuote,freeRoomGuests,type Tavern} from "./tavernModel";
import {bookingMeals,availableUnits,bookingStatus,bookingStorageKey,emptyBookingRegister,MAX_BOOKINGS,MAX_STAY_NIGHTS,MAX_ARRIVAL_OFFSET,type BookingRegister} from "./tavernBookingModel";
import {readCampaignClock,readBookings,campaignDayLabel,reserveRoom,changeBooking,calendarStorageKey,BOOKING_EVENT,type CampaignClock} from "./tavernBookingStorage";
import {orderKey,type TavernOrder} from "./tavernTransport";
export function TavernReservations({roomId,available,tavern,orders=[]}:{roomId:string;available:boolean;tavern:Tavern;orders?:readonly TavernOrder[]}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [clock,setClock]=useState<CampaignClock|null>(null),[register,setRegister]=useState<BookingRegister>(emptyBookingRegister),[loaded,setLoaded]=useState(false);
 const [guest,setGuest]=useState(""),[selected,setSelected]=useState(""),[offset,setOffset]=useState(0),[nights,setNights]=useState(1),[units,setUnits]=useState(1),[source,setSource]=useState<{key:string;lineId:string}|undefined>();
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[saved,setSaved]=useState(false),[confirm,setConfirm]=useState<{id:string;action:"cancel"|"remove"|"pay"|"refund"}|null>(null);
 const live=useRef(true),lock=useRef(false);
 useEffect(()=>{
  live.current=true;
  const updateClock=()=>setClock(readCampaignClock(roomId));
  const refresh=()=>{try{setRegister(readBookings(roomId));setLoaded(true);}catch{setLoaded(false);setError("invalid");}};
  refresh();updateClock();
  const off=subscribeCalendarProjectUpdates(m=>{if(m.storageKey===calendarStorageKey(roomId))updateClock();});
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key===bookingStorageKey(roomId))refresh();if(e.key===null||e.key===calendarStorageKey(roomId))updateClock();};
  window.addEventListener("storage",storage);window.addEventListener(BOOKING_EVENT,refresh);
  return()=>{live.current=false;off();window.removeEventListener("storage",storage);window.removeEventListener(BOOKING_EVENT,refresh);};
 },[roomId]);
 const rooms=useMemo(()=>tavern.items.filter(i=>i.category==="room"),[tavern.items]),item=rooms.find(i=>i.id===selected)??rooms[0];
 const rows=useMemo(()=>register.bookings.filter(b=>b.tavernId===tavern.id),[register,tavern.id]),start=(clock?.day??0)+offset,end=start+nights;
 const validInput=Number.isInteger(offset)&&offset>=0&&offset<=MAX_ARRIVAL_OFFSET&&Number.isInteger(nights)&&nights>=1&&nights<=MAX_STAY_NIGHTS&&Number.isInteger(units)&&units>=1&&units<=99;
 const free=clock&&item&&validInput?availableUnits(rows,tavern.id,item,clock.signature,start,end):0;
 const required=item&&validInput?roomUnits(item,units):0;
 const requests=useMemo(()=>orders.filter(o=>!o.checkout&&o.tavernId===tavern.id&&["accepted","preparing","served"].includes(o.status)).flatMap(o=>o.lines.filter(l=>l.category==="room"&&!l.bookingId&&rooms.some(r=>r.id===l.id)).map(l=>({order:o,line:l}))),[orders,tavern.id,rooms]);
 const valid=async()=>live.current&&(!available||OBR.isReady&&OBR.room.id===roomId&&await OBR.player.getRole()==="GM"&&OBR.room.id===roomId);
 const run=async(fn:()=>Promise<BookingRegister>)=>{
  if(lock.current||!loaded)return false;
  lock.current=true;setBusy(true);setError("");setSaved(false);
  try{const next=await fn();if(live.current){setRegister(next);setSaved(true);}return true;}
  catch(e){if(live.current){const key=e instanceof Error?e.message:"";setError(key==="bookingLimit"||key==="bookingConflict"?key:"error");}return false;}
  finally{lock.current=false;if(live.current)setBusy(false);}
 };
 const price=(n:number,currency=tavern.currency)=>formatTavernPrice(n,currency,language);
 return <>
  <section className="core-ws-surface"><h2><CalendarDays size={15}/> {tr("today")}</h2><strong>{clock?campaignDayLabel(clock,clock.day):tr("calendarMissing")}</strong><p>{tr("bookingHistory")}</p></section>
  {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}{saved?<p role="status">{tr("bookingSaved")}</p>:null}
  {loaded?<><section className="core-ws-surface"><h2><BedDouble size={15}/> {tr("category.room")}</h2>
   {rooms.length?rooms.map(room=>{const capacity=roomInventory(room),count=clock?availableUnits(rows,tavern.id,room,clock.signature,clock.day,clock.day+1):null;return <article className="tavern-booking-room" key={room.id}><div className="core-ws-line"><strong>{room.name}</strong><strong>{price(room.price)}</strong></div><p>{room.description}</p><p>{tr(room.roomBilling==="room"?"nightRoomPrice":room.roomBilling==="guest"?"nightGuestPrice":"nightPrice")}{room.roomBilling?" · "+(room.roomCount??1)+" × "+(room.roomCapacity??1)+" "+tr("guestsPerRoom"):""}</p>{room.mealsIncluded?<p>{t("tavern.mealNight",{count:room.mealsIncluded})}</p>:null}{!room.available?<p>{tr("bookingUnavailable")}</p>:count!==null?<><progress max={capacity} value={count} aria-label={t("tavern.capacityNow",{free:count,total:capacity})}/><p>{t("tavern.capacityNow",{free:count,total:capacity})}</p></>:null}</article>;}):<p>{tr("roomMissing")}</p>}
   <p>{tr("bookingHelp")}</p>
  </section>
  {clock&&item?<form className="core-ws-surface" onSubmit={e=>{e.preventDefault();if(!validInput||!guest.trim()||required>free)return;void run(()=>reserveRoom(roomId,tavern.id,item.id,{guest,start,nights,units},clock,valid,source)).then(ok=>{if(ok){setGuest("");setSource(undefined);}});}}>
   <h2><Plus size={15}/> {tr("bookingCreate")}</h2>{requests.length?<div><strong>{tr("roomRequests")}</strong>{requests.map(({order,line})=><button type="button" key={orderKey(order)+line.id} disabled={busy} onClick={()=>{setSource({key:orderKey(order),lineId:line.id});setSelected(line.id);setGuest(order.playerName);setUnits(line.roomGuests??line.quantity);}}>{order.playerName} · {line.name} · {line.roomGuests??line.quantity}</button>)}</div>:null}{source?<p>{tr("bookingLinkedHint")} <button type="button" onClick={()=>setSource(undefined)}>{tr("unlinkRequest")}</button></p>:null}<label>{tr("guest")}<input required maxLength={100} value={guest} onChange={e=>setGuest(e.target.value)}/></label>
   <label>{tr("roomType")}<select disabled={!!source} value={item.id} onChange={e=>setSelected(e.target.value)}>{rooms.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
   <div className="tavern-fields"><label>{tr("arrivalOffset")}<input type="number" min={0} max={MAX_ARRIVAL_OFFSET} step={1} required value={Number.isFinite(offset)?offset:""} onChange={e=>setOffset(e.target.value===""?NaN:Number(e.target.value))}/></label><label>{tr("nights")}<input type="number" min={1} max={MAX_STAY_NIGHTS} step={1} required value={Number.isFinite(nights)?nights:""} onChange={e=>setNights(e.target.value===""?NaN:Number(e.target.value))}/></label></div>
   <label>{tr(item.roomBilling?"guests":"units")}<input disabled={!!source} type="number" min={1} max={99} step={1} required value={Number.isFinite(units)?units:""} onChange={e=>setUnits(e.target.value===""?NaN:Number(e.target.value))}/></label>
   {validInput?<div className="tavern-booking-summary"><div className="core-ws-line"><span>{tr("arrival")}</span><strong>{campaignDayLabel(clock,start)}</strong></div><div className="core-ws-line"><span>{tr("departure")}</span><strong>{campaignDayLabel(clock,end)}</strong></div><div className="core-ws-line"><span>{tr("stayTotal")}</span><strong>{price(roomQuote(item,units,nights))}</strong></div>{item.mealsIncluded?<p>{t("tavern.mealAllowance",{count:item.mealsIncluded*units*nights})}</p>:null}{item.roomBilling==="room"?<p>{tr("roomsRequired")}: {required}</p>:null}<p className={required>free?"core-ws-error":undefined}>{t(item.roomBilling?"tavern.availableGuests":"tavern.availableForStay",{count:freeRoomGuests(item,free)})}</p></div>:null}
   {register.bookings.length>=MAX_BOOKINGS?<p className="core-ws-error">{tr("bookingLimit")}</p>:null}
   <button type="submit" disabled={busy||!guest.trim()||!validInput||required>free||register.bookings.length>=MAX_BOOKINGS}>{tr("confirmBooking")}</button>
  </form>:null}
  <section className="core-ws-surface"><h2>{tr("bookingList")}</h2><div className="tavern-booking-list">{rows.length?[...rows].sort((a,b)=>b.start-a.start).map(b=>{const status=bookingStatus(b,clock),historical=status==="cancelled"||status==="ended";return <article className="tavern-stay" key={b.id} data-status={status}><div className="core-ws-line"><strong>{b.guest}</strong><span>{tr("booking."+status)}</span></div><p>{b.units} × {b.itemName} · {b.end-b.start} {tr("nights").toLowerCase()}{b.guests!==undefined?" · "+b.guests+" "+tr("guests"):""}</p>{b.orderRef?<p>{tr("bookingFromOrder")}</p>:null}<p>{tr("bookingPayment."+ (b.payment??"unpaid"))}</p><div className="core-ws-actions">{!b.integrated&&!b.cancelled&&!b.payment?<button type="button" disabled={busy} onClick={()=>setConfirm({id:b.id,action:"pay"})}>{tr("markPaid")}</button>:null}{!b.integrated&&b.payment==="paid"?<button type="button" disabled={busy} onClick={()=>setConfirm({id:b.id,action:"refund"})}>{tr("markRefunded")}</button>:null}</div><div className="core-ws-line"><span>{tr("arrival")}</span><strong>{clock&&b.signature===clock.signature?campaignDayLabel(clock,b.start):b.arrivalLabel}</strong></div><div className="core-ws-line"><span>{tr("departure")}</span><strong>{clock&&b.signature===clock.signature?campaignDayLabel(clock,b.end):b.departureLabel}</strong></div><div className="core-ws-line"><span>{tr("stayTotal")}</span><strong>{price(b.total,b.currency)}</strong></div>{bookingMeals(b)>0?<p>{t("tavern.mealAllowance",{count:bookingMeals(b)})}</p>:null}{b.integrated?<><p>{tr("checkoutLinkedStay")}</p>{!historical?<button type="button" className="core-ws-danger" disabled={busy} onClick={()=>setConfirm({id:b.id,action:"cancel"})}>{tr("cancelBooking")}</button>:null}</>:<button type="button" className="core-ws-danger" disabled={busy||historical&&b.payment==="paid"} onClick={()=>setConfirm({id:b.id,action:historical?"remove":"cancel"})}>{tr(historical?"removeBooking":"cancelBooking")}</button>}</article>;}):<p>{tr("noBookings")}</p>}</div></section>
  </>:null}
  {confirm?<ModalDialog label={tr(confirm.action==="pay"?"markPaid":confirm.action==="refund"?"markRefunded":confirm.action==="cancel"?"cancelBooking":"removeBooking")} onClose={()=>{if(!busy)setConfirm(null);}}><div className="tgm-dialog__body"><p>{tr(confirm.action==="pay"?"confirmPayment":confirm.action==="refund"?"confirmRefund":confirm.action==="cancel"?(rows.some(b=>b.id===confirm.id&&b.integrated)?"confirmCancelIntegratedStay":"confirmCancelBooking"):"confirmRemoveBooking")}</p></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm(null)}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>void run(()=>changeBooking(roomId,confirm.id,confirm.action,valid)).then(ok=>{if(ok)setConfirm(null);})}>{tr(confirm.action==="pay"?"markPaid":confirm.action==="refund"?"markRefunded":confirm.action==="cancel"?"cancelBooking":"removeBooking")}</button></footer></ModalDialog>:null}
 </>;
}
