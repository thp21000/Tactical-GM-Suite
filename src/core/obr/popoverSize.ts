import type {AppRoute} from "../types/coreTypes";
export type PopoverSize={width:number;height:number};
export const COMPACT_POPOVER_SIZE:PopoverSize={width:560,height:720};
export const LOOT_POPOVER_SIZE:PopoverSize={width:1150,height:950};
export const MIN_POPOVER_HEIGHT=180;
// Width and maximum height remain route-specific; an intrinsic measurement
// can shrink the height but cannot make the action larger than its limit.
export function getActionPopoverSize(route:AppRoute,contentHeight?:number):PopoverSize{
 const limit=route==="loot"?LOOT_POPOVER_SIZE:COMPACT_POPOVER_SIZE;
 const height=typeof contentHeight==="number"&&Number.isFinite(contentHeight)?Math.max(MIN_POPOVER_HEIGHT,Math.min(limit.height,Math.ceil(contentHeight))):limit.height;
 return {width:limit.width,height};
}
export function measurePopoverHeight(content:number,footer:number,sidebar:number):number{
 return Math.ceil(Math.max(content+footer,sidebar)+2);
}
// Serialize requests so that rapid navigation cannot leave an obsolete size.
export function createActionPopoverSizer(action:{setWidth:(width:number)=>Promise<void>;setHeight:(height:number)=>Promise<void>}){
 let desired:PopoverSize|undefined,applied:PopoverSize|undefined,pending:Promise<void>|undefined;
 const same=(a:PopoverSize|undefined,b:PopoverSize|undefined)=>!!a&&!!b&&a.width===b.width&&a.height===b.height;
 async function drain(){
   while(desired&&!same(desired,applied)){
     const target=desired;
     try{
       if(applied?.width!==target.width)await action.setWidth(target.width);
       if(applied?.height!==target.height)await action.setHeight(target.height);
       applied=target;
     }catch(error){applied=undefined;throw error;}
   }
 }
 return (route:AppRoute,contentHeight?:number):Promise<void>=>{
   desired=getActionPopoverSize(route,contentHeight);
   if(pending)return pending;
   if(same(desired,applied))return Promise.resolve();
   pending=drain().finally(()=>{pending=undefined;});
   return pending;
 };
}
