import {useEffect,useRef,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Receipt} from "lucide-react";
import {useI18n} from "../../i18n";
import {formatTavernPrice} from "./tavernModel";
import {orderKey,orderPayable,orderLineTotal,orderTransitions,terminalOrder,type TavernOrder,type OrderStatus} from "./tavernTransport";
import {decideOrder,editOrderBill} from "./tavernLiveStorage";
import {ModalDialog} from "../../shared/components/ModalDialog";
export function TavernOrders({roomId,orders,available,invalid=false}:{roomId:string;orders:TavernOrder[];available:boolean;invalid?:boolean}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k),[busy,setBusy]=useState(false),[error,setError]=useState(""),[connection,setConnection]=useState("");
 const [filter,setFilter]=useState("open"),[confirm,setConfirm]=useState<{order:TavernOrder;status:OrderStatus}|null>(null),[bill,setBill]=useState<{order:TavernOrder;table:string;tip:string}|null>(null);
 const lock=useRef(false);
 useEffect(()=>{let active=true;if(available)void OBR.player.getConnectionId().then(id=>{if(active)setConnection(id);}).catch(()=>undefined);return()=>{active=false;};},[available,roomId]);
 const run=async(fn:()=>Promise<void>)=>{if(lock.current)return false;lock.current=true;setBusy(true);setError("");try{await fn();return true;}catch(e){setError(e instanceof Error&&["stockConflict","bookingConflict","bookingLimit"].includes(e.message)?e.message:"statusError");return false;}finally{lock.current=false;setBusy(false);}};
 const money=(n:number,currency:string)=>formatTavernPrice(n,currency,language);
 const groups=new Map<string,{table:string;currency:string;total:number;count:number}>();
 for(const o of orders){if(!o.table||terminalOrder(o.status)||o.status==="received")continue;const key=JSON.stringify([o.table,o.currency]),g=groups.get(key)??{table:o.table,currency:o.currency,total:0,count:0};g.total+=orderPayable(o);g.count++;groups.set(key,g);}
 const shown=orders.filter(o=>filter==="all"||filter==="open"&&!terminalOrder(o.status)||filter==="history"&&terminalOrder(o.status));
 const labels:Partial<Record<OrderStatus,string>>={accepted:"accept",rejected:"reject",preparing:"startPreparing",served:"markServed",paid:"markPaid",cancelled:"cancelOrder",refunded:"markRefunded"};
 const enabled=available&&!!connection&&!invalid&&!busy;
 return <section className="core-ws-surface"><h2><Receipt size={16}/> {tr("orders")}</h2><p>{tr("orderHistory")}</p><p>{tr("manualMoneyHint")}</p>
 <label>{tr("orderFilter")}<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="open">{tr("openOrders")}</option><option value="history">{tr("closedOrders")}</option><option value="all">{tr("allOrders")}</option></select></label>
 {groups.size?<div className="tavern-booking-summary"><strong>{tr("groupBills")}</strong>{[...groups].map(([key,g])=><div key={key} className="core-ws-line"><span>{g.table} · {g.count}</span><strong>{money(g.total,g.currency)}</strong></div>)}</div>:null}
 {invalid?<p role="alert" className="core-ws-error">{tr("orderCorrupt")}</p>:null}{error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
 {!shown.length?<p>{tr("noOrders")}</p>:[...shown].reverse().map(order=><article className="tavern-order" key={orderKey(order)}><div className="core-ws-line"><strong>{order.playerName}</strong><span>{tr(order.status)}</span></div><p>{order.tavernName} · {new Date(order.at).toLocaleTimeString(language,{hour:"2-digit",minute:"2-digit"})}</p>
 {order.personName?<p>{tr("orderNpc")}: {order.personName}</p>:null}{order.table?<p>{tr("orderTable")}: {order.table}</p>:null}
 {order.lines.map(line=><div key={line.id} className="core-ws-line"><span>{line.roomGuests??line.quantity} × {line.name}{line.category==="room"?" · "+tr(line.bookingId?"roomBooked":"roomRequestPending")+(line.nights?" · "+line.nights+" "+tr("nights"):""):""}</span><strong>{line.category==="room"&&!order.checkout?tr("stayEstimate")+" "+money(orderLineTotal(line),order.currency):money(orderLineTotal(line),order.currency)}</strong></div>)}
 {!!order.tip?<div className="core-ws-line"><span>{tr("orderTip")}</span><strong>{money(order.tip,order.currency)}</strong></div>:null}
 <div className="core-ws-line"><strong>{tr(order.checkout?"checkoutTotal":"payableBill")}</strong><strong>{money(orderPayable(order),order.currency)}</strong></div>
 {order.host!==connection&&available?<p>{tr("orderRecovered")}</p>:null}
 {!terminalOrder(order.status)&&order.lines.some(l=>l.category==="room"&&!l.bookingId)?<p>{tr(order.checkout?"checkoutBookingHint":"roomRequestHint")}</p>:null}
 {available&&connection?<div className="core-ws-actions">{!terminalOrder(order.status)?<button type="button" disabled={!enabled} onClick={()=>setBill({order,table:order.table??"",tip:String((order.tip??0)/100)})}>{tr("editBill")}</button>:null}
 {orderTransitions(order).map(status=><button type="button" key={status} disabled={!enabled||status==="paid"&&!order.checkout&&order.lines.some(l=>l.category==="room"&&!l.bookingId)} onClick={()=>setConfirm({order,status})}>{tr(labels[status]??status)}</button>)}</div>:null}</article>)}
 {confirm?<ModalDialog label={tr(labels[confirm.status]??confirm.status)} onClose={()=>{if(!busy)setConfirm(null);}}><div className="tgm-dialog__body"><p>{tr(confirm.status==="paid"?"confirmPayment":confirm.status==="refunded"?"confirmRefund":"confirmOrderStatus")}</p><strong>{money(orderPayable(confirm.order),confirm.order.currency)}</strong></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setConfirm(null)}>{tr("cancel")}</button><button type="button" disabled={busy} onClick={()=>void run(()=>decideOrder(roomId,confirm.order,confirm.status)).then(ok=>{if(ok)setConfirm(null);})}>{tr(labels[confirm.status]??confirm.status)}</button></footer></ModalDialog>:null}
 {bill?<ModalDialog label={tr("editBill")} onClose={()=>{if(!busy)setBill(null);}}><form onSubmit={e=>{e.preventDefault();const n=Math.round(Number(bill.tip)*100);if(bill.tip.trim()&&Number.isSafeInteger(n)&&n>=0&&n<=100000000)void run(()=>editOrderBill(roomId,bill.order,bill.table,n)).then(ok=>{if(ok)setBill(null);});}}><div className="tgm-dialog__body"><label>{tr("orderTable")}<input maxLength={80} value={bill.table} onChange={e=>setBill({...bill,table:e.target.value})}/></label><label>{tr("orderTip")} ({bill.order.currency})<input type="number" min={0} max={1000000} step="0.01" required value={bill.tip} onChange={e=>setBill({...bill,tip:e.target.value})}/></label></div><footer className="tgm-dialog__footer"><button type="button" disabled={busy} onClick={()=>setBill(null)}>{tr("cancel")}</button><button type="submit" disabled={busy}>{tr("save")}</button></footer></form></ModalDialog>:null}
 </section>;
}
