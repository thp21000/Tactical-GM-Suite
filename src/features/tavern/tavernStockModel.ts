import {formulaAvailable,formulaCourses,type Tavern} from "./tavernModel.ts";
import type {TavernOrder} from "./tavernTransport.ts";
// All stock is private. A single acceptance consumes stock once, under the room lock.
// Formula quantities are added to separately ordered quantities of linked components.
export function consumeOrderStock(tavern:Tavern,order:TavernOrder):Tavern{
 const quantities=new Map<string,number>(),items=new Map(tavern.items.map(i=>[i.id,i]));
 const add=(id:string,n:number)=>quantities.set(id,(quantities.get(id)??0)+n);
 for(const line of order.lines){
  if(line.category==="room")continue;
  const item=items.get(line.id);
  if(!item){if(line.category!==undefined)throw Error("stockConflict");continue;}
  if(item.category==="room"){if(line.category!==undefined)throw Error("stockConflict");continue;}
  if(line.category!==undefined&&(line.category!==item.category||line.name!==item.name)||!formulaAvailable(item,tavern.items))throw Error("stockConflict");
  add(item.id,line.quantity);
  if(item.category==="formula")for(const course of formulaCourses){const ref=item.formulaRefs?.[course];if(ref)add(ref,line.quantity);}
 }
 let changed=false;
 const next=tavern.items.map(i=>{const n=quantities.get(i.id)??0;if(!n||i.stock===undefined)return i;if(i.stock<n)throw Error("stockConflict");changed=true;return {...i,stock:i.stock-n};});
 return changed?{...tavern,items:next}:tavern;
}
