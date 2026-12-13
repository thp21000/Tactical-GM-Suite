import {Receipt,Hourglass,CheckCircle2} from "lucide-react";
import type {ReactNode} from "react";
import {useI18n} from "../../i18n";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {formatTavernPrice} from "./tavernModel";
import {orderLineTotal,terminalOrder,type OrderReceipt,type OrderStatus} from "./tavernTransport";
export function TavernReceipt({receipt,status,toolbar,actions,error}:{receipt?:OrderReceipt;status?:OrderStatus;toolbar?:ReactNode;actions?:ReactNode;error?:string}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k),{gameSystem}=useAppPreferences(),paid=status==="paid",waiting=!!status&&!terminalOrder(status);
 const price=(n:number)=>receipt?formatTavernPrice(n,receipt.currency,language):"";
 return <section className="tavern-receipt core-ws-surface" aria-live="polite">
 {toolbar?<div className="tavern-menu-toolbar">{toolbar}</div>:null}
 <header><span>{paid?<CheckCircle2 size={32}/>:waiting||!status?<Hourglass size={32}/>:<Receipt size={32}/>}</span><h2>{tr(paid?"checkoutPaid":waiting?"checkoutWaiting":status??"checkoutSending")}</h2>{status?<p>{tr(status)}</p>:null}<p>{tr(paid?"checkoutEffectsHint":waiting?"checkoutWaitingHint":status?"checkoutClosedHint":"checkoutSendingHint")}</p></header>
 {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
 {receipt?<><div className="tavern-receipt-lines">{receipt.lines.map(line=><article key={line.id}><div className="core-ws-line"><strong>{line.roomGuests??line.quantity} × {line.name}</strong><strong>{price(orderLineTotal(line))}</strong></div>{line.nights?<p>{line.nights} {tr("nights")} · {line.quantity} {tr("units")}{line.arrivalLabel?" · "+line.arrivalLabel+" → "+line.departureLabel:""}</p>:null}{paid&&line.result?.[gameSystem]?<p className="tavern-receipt-effect"><strong>{tr("itemResult")} :</strong> {line.result[gameSystem]}</p>:null}</article>)}</div>{receipt.tip?<div className="core-ws-line"><span>{tr("orderTip")}</span><strong>{price(receipt.tip)}</strong></div>:null}<div className="core-ws-line tavern-receipt-total"><strong>{tr("checkoutTotal")}</strong><strong>{price(receipt.total+(receipt.tip??0))}</strong></div></>:null}
 {actions?<div className="core-ws-actions">{actions}</div>:null}
 </section>;
}
