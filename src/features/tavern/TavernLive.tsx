import type {CheckCartAvailability} from "./tavernCartAvailability";
import {TavernReceipt} from "./TavernReceipt";
import {TavernAudioSettings} from "./TavernAudioSettings";
import {PlayerContest} from "./PlayerContest";
import {useEffect,useRef,useState,type ReactNode,type Dispatch,type SetStateAction} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Radio,RefreshCw} from "lucide-react";
import {useI18n} from "../../i18n";
import {SectionTabs} from "../../shared/components/SectionTabs";
import {formatTavernPrice,type Tavern,type TavernCategory} from "./tavernModel";
import {TavernPreview} from "./TavernPreview";
import {publicCatalog} from "./tavernOrderAuthorization";
import {readMenu,readOrdersForDisplay,readResults,liveKey,LIVE_EVENT,publishMenu,closeMenu,sendTavern,submitOrder,readPendingOrder,savePendingOrder} from "./tavernLiveStorage";
import {commercialSignature,checkoutReceipt,priceOrder,terminalOrder,type PublicMenu,type OrderRequest,type OrderLine} from "./tavernTransport";
export function useTavernLive(roomId:string,audience:"gm"|"player"="gm"){
 const read=()=>({host:audience==="gm"?readMenu(roomId,"host"):null,menu:audience==="player"?readMenu(roomId,"menu"):null,...(audience==="gm"?readOrdersForDisplay(roomId):{orders:[],ordersInvalid:false}),results:audience==="player"?readResults(roomId):[]});
 const [state,setState]=useState(read);
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const refresh=()=>{
   if(timer!==undefined)clearTimeout(timer);
   const next=read();setState(next);
   const times=[next.host?.expiresAt,next.menu?.expiresAt].filter((n):n is number=>typeof n==="number");
   if(times.length)timer=setTimeout(refresh,Math.max(1,Math.min(...times)-Date.now()+10));
  };
  const storage=(e:StorageEvent)=>{if(e.key===null||e.key.startsWith(liveKey(roomId)))refresh();};
  refresh();window.addEventListener("storage",storage);window.addEventListener(LIVE_EVENT,refresh);
  return()=>{if(timer!==undefined)clearTimeout(timer);window.removeEventListener("storage",storage);window.removeEventListener(LIVE_EVENT,refresh);};
 },[roomId,audience]);
 return state;
}
export function TavernSharing({roomId,tavern,active}:{roomId:string;tavern?:Tavern;active:PublicMenu|null}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 const run=async(fn:()=>Promise<void>)=>{if(busy)return;setBusy(true);setError(false);try{await fn();}catch{setError(true);}finally{setBusy(false);}};
 return <section className="core-ws-surface"><div className="core-ws-line"><strong><Radio size={15}/> {tr("publish")}</strong>{active?<span>{t("tavern.publishedFor",{name:active.tavern.name})}</span>:null}</div>
 <div className="core-ws-actions"><button type="button" disabled={busy||!tavern} onClick={()=>{if(tavern)void run(()=>publishMenu(roomId,tavern));}}>{tr(active?.tavern.id===tavern?.id?"updateMenu":"publish")}</button>{active?<button type="button" disabled={busy} onClick={()=>void run(()=>closeMenu(roomId))}>{tr("closeMenu")}</button>:null}</div><p>{tr("publishKeep")}</p>{active&&tavern&&commercialSignature(active.tavern)!==commercialSignature(publicCatalog(tavern))?<p role="status">{tr("menuNeedsUpdate")}</p>:null}{error?<p role="alert" className="core-ws-error">{tr("publishError")}</p>:null}</section>;
}
const PUBLIC_CATEGORIES:readonly TavernCategory[]=["meal","drink","room","service"];
export function PlayerTavern({roomId,dialogueMenu,menuToolbar,allowedCategories,sharedCart,onCartChange,sharedNights,onNightsChange,checkAvailability}:{roomId:string;dialogueMenu?:PublicMenu;menuToolbar?:ReactNode;allowedCategories?:readonly TavernCategory[];sharedCart?:Record<string,number>;onCartChange?:Dispatch<SetStateAction<Record<string,number>>>;sharedNights?:Record<string,number>;onNightsChange?:Dispatch<SetStateAction<Record<string,number>>>;checkAvailability?:CheckCartAvailability}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k),{menu:sharedMenu,results}=useTavernLive(roomId,"player"),menu=dialogueMenu??sharedMenu;
 const [tab,setTab]=useState<"menu"|"news"|"games"|"sound">("menu"),[category,setCategory]=useState<TavernCategory>(allowedCategories?.[0]??"meal"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[request,setRequest]=useState<OrderRequest|null>(null),[connection,setConnection]=useState("");
 const lock=useRef(false);
 useEffect(()=>{let active=true;void OBR.player.getConnectionId().then(id=>{if(active){setConnection(id);setRequest(readPendingOrder(roomId,id));}}).catch(()=>undefined);return()=>{active=false;};},[roomId]);
 const refresh=async()=>{if(lock.current)return;lock.current=true;setBusy(true);setError("");try{await sendTavern({v:1,type:"request",room:roomId});}catch{setError("sendError");}finally{lock.current=false;setBusy(false);}};
 const send=async(next:OrderRequest)=>{if(lock.current)return false;lock.current=true;setBusy(true);setError("");try{savePendingOrder(roomId,connection,next);setRequest(next);await submitOrder(next);return true;}catch{setError("sendError");return false;}finally{lock.current=false;setBusy(false);}};
 const order=async(lines:OrderLine[])=>{if(!connection||!menu||menu.expiresAt<=Date.now()){setError("menuExpired");return false;}return send({v:1,type:"order",checkout:true,room:roomId,host:menu.host,session:menu.session,id:crypto.randomUUID(),at:Date.now(),lines});};
 const result=request?results.find(r=>r.id===request.id&&r.session===request.session&&r.host===request.host&&r.target===connection):undefined;
 const dismiss=()=>{try{savePendingOrder(roomId,connection,null);setRequest(null);setError("");onCartChange?.({});onNightsChange?.({});}catch{setError("sendError");}};
 const pendingPreview=request?.checkout&&menu?priceOrder(menu,request,connection,"",request.at):undefined;
 if(request?.checkout&&(dialogueMenu||tab==="menu"))return <TavernReceipt toolbar={menuToolbar} status={result?.status} receipt={result?.receipt??(pendingPreview?checkoutReceipt(pendingPreview):undefined)} error={error} actions={result&&terminalOrder(result.status)?<button type="button" disabled={busy} onClick={dismiss}>{tr("newOrder")}</button>:<button type="button" disabled={busy||!connection} onClick={()=>void send(request)}>{tr("orderRetry")}</button>}/>;
 const status=(!dialogueMenu||error||request)?(<>{!dialogueMenu?<><button type="button" disabled={busy} onClick={()=>void refresh()}><RefreshCw size={14}/> {tr("refreshMenu")}</button><p>{tr(menu?"refreshHint":"waitingMenu")}</p></>:null}
 {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
 {request?<><p role="status">{tr(result?.status??(error==="sendError"?"orderUncertain":"sent"))}</p><div className="core-ws-actions">{!result||result.status==="received"?<button type="button" disabled={busy} onClick={()=>void send(request)}>{tr("orderRetry")}</button>:null}<button type="button" disabled={busy} onClick={()=>{if((!result||result.status==="received")&&!window.confirm(tr("closePending")))return;try{savePendingOrder(roomId,connection,null);setRequest(null);setError("");}catch{setError("sendError");}}}>{tr("newOrder")}</button></div></>:null}</>):null;
 return <>{!dialogueMenu?<SectionTabs<"menu"|"news"|"games"|"sound"> label={tr("title")} value={tab} onChange={setTab} items={[{id:"menu",label:tr("playerMenu")},{id:"news",label:tr("publicNews")},{id:"games",label:tr("playerActivities")},{id:"sound",label:tr("playerSound")}]}/>:null}{tab==="sound"?<TavernAudioSettings roomId={roomId}/>:null}{tab==="games"?<PlayerContest roomId={roomId}/>:null}{status&&(!menu||tab!=="menu")?<section className="core-ws-surface">{status}</section>:null}
 {menu?<>
 {tab==="news"&&menu.rumors?.length?<section className="core-ws-surface tavern-public-rumors"><h2>{tr("lifePublicTitle")}</h2>{menu.rumors.map(r=><article key={r.id} className="tavern-life-card"><strong>{r.title}</strong><p>{r.text}</p>{r.source?<small>{r.source}</small>:null}</article>)}</section>:null}
 {tab==="news"&&menu.events?.length?<section className="core-ws-surface tavern-public-rumors"><h2>{tr("eventPublicTitle")}</h2>{menu.events.map(e=><article key={e.id} className="tavern-life-card"><strong>{e.title}</strong><p>{e.text}</p></article>)}</section>:null}
 {tab==="news"&&!menu.rumors?.length&&!menu.events?.length?<p>{tr("noNews")}</p>:null}
 <div hidden={tab!=="menu"}><TavernPreview key={menu.session} tavern={menu.tavern} allowedCategories={allowedCategories??PUBLIC_CATEGORIES} category={category} onCategoryChange={setCategory} toolbar={menuToolbar} sharedCart={sharedCart} onCartChange={onCartChange} sharedNights={sharedNights} onNightsChange={onNightsChange} checkAvailability={checkAvailability} status={tab==="menu"?status:null} price={n=>formatTavernPrice(n,menu.tavern.currency,language)} onOrder={order} busy={busy||!connection||!!request}/></div></>:null}</>;
}
