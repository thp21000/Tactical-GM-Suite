import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {defaultAppearance} from "./tavernMediaModel";
import {useMemo,useRef,useState,type ReactNode,type Dispatch,type SetStateAction} from "react";
import {SectionTabs} from "../../shared/components/SectionTabs";
import "./tavernImmersion.css";
import {Beer,BedDouble,Utensils,Coffee,Plus,Minus,Receipt,ConciergeBell} from "lucide-react";
import {useI18n} from "../../i18n";
import {categories,formulaCourses,formulaAvailable,roomQuote,type Tavern,type TavernCategory} from "./tavernModel";
import type {CheckCartAvailability} from "./tavernCartAvailability";
import type {OrderLine} from "./tavernTransport";
const categoryIcons={meal:Utensils,drink:Coffee,room:BedDouble,service:ConciergeBell,formula:Receipt};
export function TavernPreview({tavern,category,price,onOrder,busy=false,onCategoryChange,toolbar,status,allowedCategories=categories,sharedCart,onCartChange,sharedNights,onNightsChange,checkAvailability}:{tavern:Tavern;category:TavernCategory;price:(n:number)=>string;onOrder?:(lines:OrderLine[])=>Promise<boolean>;busy?:boolean;onCategoryChange?:(category:TavernCategory)=>void;toolbar?:ReactNode;status?:ReactNode;allowedCategories?:readonly TavernCategory[];sharedCart?:Record<string,number>;onCartChange?:Dispatch<SetStateAction<Record<string,number>>>;sharedNights?:Record<string,number>;onNightsChange?:Dispatch<SetStateAction<Record<string,number>>>;checkAvailability?:CheckCartAvailability}){
 const {t}=useI18n(),tr=(k:string)=>t("tavern."+k),[localCart,setLocalCart]=useState<Record<string,number>>({}),[localNights,setLocalNights]=useState<Record<string,number>>({}),[pages,setPages]=useState<Partial<Record<TavernCategory,number>>>({});
 const {gameSystem}=useAppPreferences();
 const [checking,setChecking]=useState(false),[availabilityMessage,setAvailabilityMessage]=useState(""),[limits,setLimits]=useState<Record<string,number>>({});const checkLock=useRef(false),blocked=busy||checking;
 const cart=sharedCart??localCart,setCart=onCartChange??setLocalCart,nights=sharedNights??localNights,setNights=onNightsChange??setLocalNights;
 const clearCart=()=>{setCart({});setNights({});setAvailabilityMessage("");setLimits({});};
 const visibleItems=useMemo(()=>tavern.items.map(i=>({...i,available:formulaAvailable(i,tavern.items)})),[tavern.items]);
 const Icon=categoryIcons[category],items=useMemo(()=>visibleItems.filter(i=>allowedCategories.includes(i.category)&&i.category===category),[visibleItems,allowedCategories,category]);
 const billItems=sharedCart?visibleItems:visibleItems.filter(i=>allowedCategories.includes(i.category)),lines=billItems.filter(i=>i.available&&(cart[i.id]??0)>0);
 const invalid=Object.keys(cart).some(id=>cart[id]>0&&!billItems.some(i=>i.id===id&&i.available))||lines.some(i=>i.category==="room"&&(!Number.isInteger(nights[i.id]??1)||(nights[i.id]??1)<1||(nights[i.id]??1)>365));
 const cost=(i:typeof lines[number])=>i.category==="room"?roomQuote(i,cart[i.id],Number.isInteger(nights[i.id]??1)&& (nights[i.id]??1)>=1&&(nights[i.id]??1)<=365?nights[i.id]??1:1):i.price*cart[i.id];
 const pageCount=Math.max(1,Math.ceil(items.length/10)),page=Math.min(pages[category]??0,pageCount-1),pageItems=items.slice(page*10,(page+1)*10);
 const toLines=(quantities:Record<string,number>,durations:Record<string,number>)=>Object.entries(quantities).filter(([,n])=>n>0).map(([id,quantity])=>({id,quantity,...(billItems.find(i=>i.id===id)?.category==="room"?{nights:durations[id]??1}:{})}));
 const verify=async(id:string,quantities:Record<string,number>,durations:Record<string,number>)=>{
  if(!checkAvailability)return true;
  if(checkLock.current)return false;checkLock.current=true;setChecking(true);setAvailabilityMessage("");
  try{
   const result=await checkAvailability(id,toLines(quantities,durations));
   setLimits({[id]:result.maximum});
   if(!result.valid){setAvailabilityMessage(result.calendarMissing?tr("calendarMissing"):!result.othersValid?tr("cartAvailabilityReview"):t("tavern.cartMaximum",{name:billItems.find(i=>i.id===id)?.name??id,count:result.maximum}));return false;}
   return true;
  }catch{setAvailabilityMessage(tr("cartCheckError"));return false;}
  finally{checkLock.current=false;setChecking(false);}
 };
 const adjust=async(id:string,n:number)=>{
  if(blocked||checkLock.current)return;
  const quantity=Math.max(0,Math.min(99,(cart[id]??0)+n)),next={...cart,[id]:quantity};
  if(n<0){setCart(next);setAvailabilityMessage("");setLimits({});return;}
  if(await verify(id,next,nights))setCart(next);
 };
 const submit=async()=>{if(!onOrder||blocked||invalid||!lines.length)return;const request=toLines(cart,nights);if(!await verify(request[0].id,cart,nights))return;if(await onOrder(request))clearCart();};
 const appearance=tavern.appearance??defaultAppearance();
 return <section className="tavern-preview" data-tavern-theme={appearance.theme} data-tavern-standing={tavern.standing}>
  {toolbar?<div className="tavern-menu-toolbar">{toolbar}</div>:null}
  <header className="tavern-hero">{appearance.imageUrl?<img className="tavern-hero-image" key={appearance.imageUrl} src={appearance.imageUrl} alt="" referrerPolicy="no-referrer" loading="lazy" decoding="async" onError={e=>{e.currentTarget.hidden=true;}}/>:<Beer size={32}/>}<small>{tr("kind."+tavern.kind)} · {tr("standing."+tavern.standing)}</small><h2>{tavern.name}</h2>{tavern.subtitle?<p>{tavern.subtitle}</p>:null}{tavern.owner?<small>{tavern.owner}</small>:null}</header>
  {tavern.description?<p className="tavern-description">{tavern.description}</p>:null}
  {onCategoryChange&&allowedCategories.length>1?<SectionTabs<TavernCategory> className="tavern-menu-tabs" label={tr("tab.menu")} value={category} onChange={onCategoryChange} items={allowedCategories.map(id=>{const CategoryIcon=categoryIcons[id];return {id,label:tr("category."+id),icon:<CategoryIcon size={16}/>};})}/>:null}
  {status?<div className="tavern-menu-status">{status}</div>:null}
  <div className="tavern-menu"><h3>{tr("category."+category)}</h3>{category==="room"?<p>{tr(onOrder?"checkoutBookingHint":"bookingRequest")}</p>:null}{items.length?pageItems.map(i=><div className="tavern-item" key={i.id}><span className="tavern-item-icon"><Icon size={20}/></span><div className="tavern-item-copy"><strong>{i.name}</strong><p>{i.description}</p>{i.result?.[gameSystem]?<p><strong>{tr("itemResult")} :</strong> {i.result[gameSystem]}</p>:null}{i.formula?formulaCourses.map(course=><p key={course}><strong>{tr("course."+course)}</strong> : {i.formula?.[course]}</p>):null}{i.category==="room"&&i.mealsIncluded?<p>{t("tavern.mealNight",{count:i.mealsIncluded})}</p>:null}<small>{i.available?price(i.price):tr("unavailable")}{i.category==="room"?" · "+tr(i.roomBilling==="room"?"nightRoomPrice":i.roomBilling==="guest"?"nightGuestPrice":"nightPrice"):""}</small>{limits[i.id]!==undefined?<small>{t("tavern.cartMaxLabel",{count:limits[i.id]})}</small>:null}</div><button type="button" disabled={blocked||!i.available||(cart[i.id]??0)>=99} aria-label={tr("add")+" "+i.name} onClick={()=>void adjust(i.id,1)}><Plus size={17}/></button></div>):<p>{tr("noItems")}</p>}{pageCount>1?<nav className="core-ws-line" aria-label={tr("menuPagination")}><button type="button" disabled={page===0} onClick={()=>setPages(p=>({...p,[category]:page-1}))}>{tr("previousPage")}</button><span>{page+1} / {pageCount}</span><button type="button" disabled={page>=pageCount-1} onClick={()=>setPages(p=>({...p,[category]:page+1}))}>{tr("nextPage")}</button></nav>:null}</div>
  <div className="tavern-bill"><div className="core-ws-line"><strong><Receipt size={16}/> {tr("cart")}</strong><strong>{price(lines.reduce((sum,i)=>sum+cost(i),0))}</strong></div>
   {lines.length?lines.map(i=><div className="tavern-cart-line" key={i.id}><span>{cart[i.id]} × {i.name}{i.category==="room"?" · "+tr(i.roomBilling?"guests":"units"):""}{i.category==="room"?<label className="tavern-stay-nights">{tr("nights")}<input type="number" min={1} max={365} step={1} disabled={blocked} value={Number.isFinite(nights[i.id]??1)?nights[i.id]??1:""} onChange={e=>{setNights(old=>({...old,[i.id]:e.target.value===""?NaN:Number(e.target.value)}));setLimits({});setAvailabilityMessage("");}} onBlur={()=>{const n=nights[i.id]??1;if(checkAvailability&&Number.isInteger(n)&&n>=1&&n<=365)void verify(i.id,cart,nights);}}/></label>:null}</span><strong>{price(cost(i))}</strong><button type="button" aria-label={tr("remove")+" "+i.name} disabled={blocked} onClick={()=>void adjust(i.id,-1)}><Minus size={14}/></button></div>):<p>{tr("cartEmpty")}</p>}
   {checking?<p role="status">{tr("cartChecking")}</p>:null}{availabilityMessage?<p role="alert" className="core-ws-error">{availabilityMessage}</p>:null}
   <button type="button" disabled={blocked||!Object.values(cart).some(n=>n>0)} onClick={clearCart}>{tr("clear")}</button>{onOrder?<><button type="button" className="tavern-order-submit" disabled={blocked||invalid||!lines.length||lines.length>20} onClick={()=>void submit()}>{tr("submitOrder")}</button>{invalid?<p role="alert">{tr("cartChanged")}</p>:null}{lines.length>20?<p>{tr("orderLimit")}</p>:null}<p>{tr("liveHelp")}</p></>:<p>{tr("demo")}</p>}
  </div>
 </section>;
}
