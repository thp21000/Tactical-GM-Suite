import {useLayoutEffect,useRef,type CSSProperties,type ReactNode} from "react";
import "./modalDialog.css";
export const DIALOG_LAYOUT_EVENT="tgm-dialog-layout";
type Props={label?:string;labelledBy?:string;children:ReactNode;onClose:()=>void;maxWidth?:number;className?:string;dismissOnBackdrop?:boolean;};
// Native top layer, with inherited feature theme and browser-managed focus.
export function ModalDialog({label,labelledBy,children,onClose,maxWidth=520,className="",dismissOnBackdrop=false}:Props){
 const ref=useRef<HTMLDialogElement>(null),content=useRef<HTMLDivElement>(null),startedOutside=useRef(false);
 useLayoutEffect(()=>{
  const dialog=ref.current,body=content.current;if(!dialog||!body)return;
  const notify=()=>window.dispatchEvent(new Event(DIALOG_LAYOUT_EVENT));
  if(!dialog.open)dialog.showModal();
  dialog.querySelector<HTMLElement>("[data-dialog-initial-focus]")?.focus({preventScroll:true});
  const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(notify);
  observer?.observe(body);notify();
  return()=>{observer?.disconnect();if(dialog.open)dialog.close();notify();};
 },[]);
 function outside(x:number,y:number){
  const r=ref.current?.getBoundingClientRect();return !!r&&(x<r.left||x>r.right||y<r.top||y>r.bottom);
 }
 return <dialog ref={ref} className={["tgm-dialog",className].filter(Boolean).join(" ")}
  aria-label={label} aria-labelledby={labelledBy} style={{"--tgm-dialog-width":maxWidth+"px"} as CSSProperties}
  onCancel={event=>{if(event.target!==event.currentTarget)return;event.preventDefault();event.stopPropagation();onClose();}}
  onPointerDown={event=>{startedOutside.current=event.target===event.currentTarget&&outside(event.clientX,event.clientY);}}
  onClick={event=>{
   event.stopPropagation();
   const dismiss=startedOutside.current&&event.target===event.currentTarget&&outside(event.clientX,event.clientY);
   startedOutside.current=false;if(dismissOnBackdrop&&dismiss)onClose();
  }}>
  <div ref={content} className="tgm-dialog__content">{children}</div>
 </dialog>;
}
