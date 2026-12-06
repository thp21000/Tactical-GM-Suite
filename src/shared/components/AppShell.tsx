import {DIALOG_LAYOUT_EVENT} from "./ModalDialog";
import {useLayoutEffect,useRef,type ReactNode,type CSSProperties} from "react";
import type {AppRoute} from "../../core/types/coreTypes";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {getActionPopoverSize,measurePopoverHeight} from "../../core/obr/popoverSize";
import {resizeActionPopover} from "../../core/obr/obrAction";
import {Sidebar} from "./Sidebar";
import {RememberedScrollArea} from "./RememberedScrollArea";
import {BackupPanel} from "./BackupPanel";
type Props={route:AppRoute;onRouteChange:(route:AppRoute)=>void;children:ReactNode;obr:ObrReadyState};
export function AppShell({route,onRouteChange,children,obr}:Props){
 const shellRef=useRef<HTMLDivElement>(null);
 const limit=getActionPopoverSize(route);
 useLayoutEffect(()=>{
   const shell=shellRef.current;if(!shell)return;
   const content=shell.querySelector<HTMLElement>(".content");
   const measure=shell.querySelector<HTMLElement>(".content-measure");
   const sidebar=shell.querySelector<HTMLElement>(".sidebar");
   const links=shell.querySelector<HTMLElement>(".sidebar__items");
   const footer=shell.querySelector<HTMLElement>(".app-footer");
   if(!content||!measure||!sidebar||!links)return;
   let disposed=false,timer:ReturnType<typeof setTimeout>|undefined,lastHeight:number|undefined;
   const padding=(element:HTMLElement)=>{const s=getComputedStyle(element);return (parseFloat(s.paddingTop)||0)+(parseFloat(s.paddingBottom)||0);};
   function update(){
     if(disposed||!shell||!content||!measure||!sidebar||!links)return;
     // Measure the natural content wrapper, never main.scrollHeight (which
     // includes the current viewport and would prevent shrinking).
     const contentHeight=measure.getBoundingClientRect().height+padding(content);
     const sidebarHeight=links.getBoundingClientRect().height+padding(sidebar);
     const footerHeight=footer?.getBoundingClientRect().height??0;
     const dialogHeight=Math.max(0,...Array.from(shell.querySelectorAll<HTMLElement>("dialog.tgm-dialog[open] .tgm-dialog__content")).map(element=>Math.ceil(element.getBoundingClientRect().height+26)));
     const height=getActionPopoverSize(route,Math.max(measurePopoverHeight(contentHeight,footerHeight,sidebarHeight),dialogHeight)).height;
     if(height===lastHeight)return;
     lastHeight=height;
     shell.style.setProperty("--tgm-shell-height",height+"px");
     if(obr.isAvailable&&obr.isReady)void resizeActionPopover(route,height).catch(error=>{console.error("Action popover resize failed",error);lastHeight=undefined;});
   }
   function schedule(){if(disposed)return;if(timer!==undefined)clearTimeout(timer);timer=setTimeout(update,100);}
   const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(schedule);
   // Observe intrinsic children and width changes from Owlbear, not the
   // viewport height as the source of the desired height.
   observer?.observe(measure);observer?.observe(links);if(footer)observer?.observe(footer);
   // A narrow host can reflow the intrinsic content without changing route.
   observer?.observe(content);
   window.addEventListener("resize",schedule);
   window.addEventListener(DIALOG_LAYOUT_EVENT,schedule);
   document.fonts?.ready.then(()=>{if(!disposed)schedule();});
   update();
   return()=>{disposed=true;if(timer!==undefined)clearTimeout(timer);observer?.disconnect();window.removeEventListener("resize",schedule);window.removeEventListener(DIALOG_LAYOUT_EVENT,schedule);};
 },[route,obr.isAvailable,obr.isReady]);
 return <div ref={shellRef} className={`app-shell${route==="loot"?" app-shell--loot":""}`} style={{"--tgm-shell-width":limit.width+"px","--tgm-shell-height":limit.height+"px"} as CSSProperties}>
  <div className="app-body">
    <Sidebar route={route} onRouteChange={onRouteChange}/>
    <RememberedScrollArea key={route} route={route}>{children}</RememberedScrollArea>
    <footer className="app-footer">{route==="initiative"||route==="range"?<BackupPanel key={route} scope={route} compact/>:null}</footer>
  </div>
 </div>;
}
