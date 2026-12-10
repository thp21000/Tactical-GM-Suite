import {useMemo} from "react";
import {useI18n} from "../../i18n";
import {formatTavernPrice,type Tavern} from "./tavernModel";
import type {TavernOrder} from "./tavernTransport";
import type {BookingRegister} from "./tavernBookingModel";
import {commercialStats} from "./tavernCommercialStatsModel";
export function TavernCommercialStats({tavern,orders,bookings}:{tavern:Tavern;orders:readonly TavernOrder[]|null;bookings:BookingRegister|null}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const stats=useMemo(()=>orders&&bookings?commercialStats(tavern,orders,bookings):null,[tavern,orders,bookings]);
 return <details className="tavern-booking-summary"><summary>{tr("commercialStats")}</summary><p>{tr("commercialStatsHint")}</p><p>{tr("statsStock")}: {tavern.items.filter(i=>i.stock!==undefined).length} · {tr("statsOutOfStock")}: {tavern.items.filter(i=>i.stock===0).length}</p>
 {!stats?<p>{tr("statsUnavailable")}</p>:<>{stats.currencies.map(r=><article key={r.currency} className="tavern-life-card"><strong>{r.currency}</strong>{(["gross","refunds","net","outstanding"] as const).map((key,i)=><div className="core-ws-line" key={key}><span>{tr(["statsGross","statsRefunded","statsNet","statsOutstanding"][i])}</span><strong>{formatTavernPrice(r[key],r.currency,language)}</strong></div>)}<p>{tr("statsPaidOrders")}: {r.paidOrders} · {tr("statsPaidStays")}: {r.paidStays}</p></article>)}{stats.sold.length?<><strong>{tr("statsTopItems")}</strong>{stats.sold.map(i=><div className="core-ws-line" key={JSON.stringify([i.id,i.name])}><span>{i.name}</span><strong>{i.quantity}</strong></div>)}</>:null}</>}</details>;
}
