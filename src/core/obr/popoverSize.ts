import type {AppRoute} from "../types/coreTypes";
export type PopoverSize={width:number;height:number};
export const COMPACT_POPOVER_SIZE:PopoverSize={width:560,height:720};
export const LOOT_POPOVER_SIZE:PopoverSize={width:1150,height:950};
export function getActionPopoverSize(route:AppRoute):PopoverSize{
 return route==="loot"?LOOT_POPOVER_SIZE:COMPACT_POPOVER_SIZE;
}
// Serialize requests so that rapid navigation cannot leave an obsolete size.
export function createActionPopoverSizer(action:{setWidth:(width:number)=>Promise<void>;setHeight:(height:number)=>Promise<void>}){
 let desired:PopoverSize|undefined,applied:PopoverSize|undefined,pending:Promise<void>|undefined;
 const same=(a:PopoverSize|undefined,b:PopoverSize|undefined)=>!!a&&!!b&&a.width===b.width&&a.height===b.height;
 async function drain(){
   while(desired&&!same(desired,applied)){
     const target=desired;
     try{
       await action.setWidth(target.width);
       await action.setHeight(target.height);
       applied=target;
     }catch(error){applied=undefined;throw error;}
   }
 }
 return (route:AppRoute):Promise<void>=>{
   desired=getActionPopoverSize(route);
   if(pending)return pending;
   if(same(desired,applied))return Promise.resolve();
   pending=drain().finally(()=>{pending=undefined;});
   return pending;
 };
}
