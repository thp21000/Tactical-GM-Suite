import type {Tavern} from "./tavernModel.ts";
import {orderPayable,orderLineTotal,type TavernOrder} from "./tavernTransport.ts";
import type {BookingRegister} from "./tavernBookingModel.ts";
export function commercialStats(place:Tavern,orders:readonly TavernOrder[],register:BookingRegister){
 const currencies=new Map<string,{currency:string;gross:number;refunds:number;outstanding:number;net:number;paidOrders:number;paidStays:number}>(),sold=new Map<string,{id:string;name:string;quantity:number}>();
 const row=(currency:string)=>{let r=currencies.get(currency);if(!r){r={currency,gross:0,refunds:0,outstanding:0,net:0,paidOrders:0,paidStays:0};currencies.set(currency,r);}return r;};
 for(const o of orders){if(o.tavernId?o.tavernId!==place.id:o.tavernName!==place.name)continue;const r=row(o.currency),n=orderPayable(o)-(o.checkout?o.lines.filter(l=>l.category==="room").reduce((sum,l)=>sum+orderLineTotal(l),0):0);
  if(o.status==="paid"||o.status==="refunded"){r.gross+=n;if(o.status==="refunded")r.refunds+=n;else{r.paidOrders++;for(const l of o.lines){if(l.category==="room")continue;const key=JSON.stringify([l.id,l.name]),item=sold.get(key)??{id:l.id,name:l.name,quantity:0};item.quantity+=l.quantity;sold.set(key,item);}}}
  else if(["accepted","preparing","served"].includes(o.status))r.outstanding+=n;
 }
 for(const b of register.bookings){if(b.tavernId!==place.id)continue;const r=row(b.currency);if(b.payment==="paid"||b.payment==="refunded"){r.gross+=b.total;if(b.payment==="refunded")r.refunds+=b.total;else r.paidStays++;}else if(!b.cancelled)r.outstanding+=b.total;}
 for(const r of currencies.values())r.net=r.gross-r.refunds;
 return {currencies:[...currencies.values()].sort((a,b)=>a.currency.localeCompare(b.currency)),sold:[...sold.values()].sort((a,b)=>b.quantity-a.quantity||a.name.localeCompare(b.name)).slice(0,5),tracked:place.items.filter(i=>i.stock!==undefined).length,empty:place.items.filter(i=>i.stock===0).length};
}
