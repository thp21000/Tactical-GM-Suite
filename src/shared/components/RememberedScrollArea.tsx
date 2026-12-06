import {useLayoutEffect,useRef,type ReactNode} from "react";
import {normalizeScrollTop,uiMemory,uiScrollKey} from "../../core/storage/uiMemory";
import type {AppRoute} from "../../core/types/coreTypes";

// A separate scroll element per route prevents the departing page's scroll
// events from overwriting the arriving page. Subviews advertise a stable key.
export function RememberedScrollArea({route,children}:{route:AppRoute;children:ReactNode}){
  const ref=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const el=ref.current;
    if(!el)return;
    const view=()=>el.querySelector<HTMLElement>("[data-ui-scroll-view]")?.dataset.uiScrollView??"main";
    let key=uiScrollKey(route,view());
    let goal:number|null=normalizeScrollTop(uiMemory.read(key));
    let queued:{key:string;top:number}|null=null;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const flush=()=>{
      if(timer!==undefined)clearTimeout(timer);
      timer=undefined;
      if(queued){uiMemory.write(queued.key,queued.top);queued=null;}
    };
    const restore=()=>{
      if(goal===null)return;
      el.scrollTop=goal;
      // If async scene data has not arrived yet, retain the original goal.
      // A clamped initial scroll must never overwrite the remembered value.
      if(Math.abs(el.scrollTop-goal)<=1)goal=null;
    };
    const changeView=()=>{
      const next=uiScrollKey(route,view());
      if(next!==key){flush();key=next;goal=normalizeScrollTop(uiMemory.read(key));restore();}
    };
    const scroll=()=>{
      if(uiScrollKey(route,view())!==key||goal!==null)return;
      queued={key,top:normalizeScrollTop(el.scrollTop)};
      if(timer===undefined)timer=setTimeout(flush,120);
    };
    const userIntent=(event:Event)=>{
      // Do not cancel the underlying module's vertical scroll restoration
      // when the user interacts with an independent scroll region.
      if(event.target instanceof Element&&event.target.closest('dialog,.loot-grid-scroll,.calendar-month-scroll'))return;
      changeView();goal=null;
    };
    const keyIntent=(event:KeyboardEvent)=>{
      if(["ArrowUp","ArrowDown","PageUp","PageDown","Home","End"," "].includes(event.key))userIntent(event);
    };
    const resize=typeof ResizeObserver==="undefined"?null:new ResizeObserver(()=>{changeView();restore();});
    resize?.observe(el);
    const observeChild=()=>{resize?.disconnect();resize?.observe(el);if(el.firstElementChild)resize?.observe(el.firstElementChild);};
    observeChild();
    const mutations=new MutationObserver(records=>{
      changeView();
      if(records.some(record=>record.target===el&&record.type==="childList"))observeChild();
      restore();
    });
    mutations.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:["data-ui-scroll-view"]});
    el.addEventListener("scroll",scroll,{passive:true});
    el.addEventListener("wheel",userIntent,{passive:true});
    el.addEventListener("touchstart",userIntent,{passive:true});
    el.addEventListener("pointerdown",userIntent,{passive:true});
    el.addEventListener("keydown",keyIntent);
    window.addEventListener("pagehide",flush);
    document.addEventListener("visibilitychange",flush);
    restore();
    return()=>{
      flush();resize?.disconnect();mutations.disconnect();
      el.removeEventListener("scroll",scroll);el.removeEventListener("wheel",userIntent);
      el.removeEventListener("touchstart",userIntent);el.removeEventListener("pointerdown",userIntent);
      el.removeEventListener("keydown",keyIntent);window.removeEventListener("pagehide",flush);
      document.removeEventListener("visibilitychange",flush);
    };
  },[route]);
  return <main ref={ref} className="content"><div className="content-measure">{children}</div></main>;
}
