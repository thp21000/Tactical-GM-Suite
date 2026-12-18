import {useEffect,useMemo,useState} from "react";
import {Shield,CheckCircle2,AlertTriangle,Eye,EyeOff} from "lucide-react";
import {useI18n} from "../../i18n";
import type {VisionSystem} from "./environmentModel";
import type {RangeGridInfo} from "../range/rangeTypes";
import {smokeHandoff,smokeReviewTokens,type SmokeReviewToken} from "./smokeHandoffModel";
import {retainVisionChecks} from "./visionConditionSyncModel";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
const CHECKS=["owner","fog","range","test"] as const;
type Check=typeof CHECKS[number];
export function EnvironmentSmokeReview({tokens,system,grid,fog,protectedMode,selected,onSelect}:{tokens:readonly SmokeReviewToken[];system:VisionSystem;grid:RangeGridInfo;fog:boolean|null;protectedMode:boolean;selected:string;onSelect:(id:string)=>void}){
 const {t,language}=useI18n(),tr=(key:string)=>t("environment.smokeReview."+key);
 const [checked,setChecked]=useState<Record<string,{key:string;checks:Check[]}>>({}),[page,setPage]=useState(0);
 const rows=useMemo(()=>smokeReviewTokens(tokens).map(token=>({token,plan:smokeHandoff(token,system,grid)})),[tokens,system,grid]);
 const selectedToken=tokens.find(x=>x.id===selected&&x.visible);
 const selectedPlan=selectedToken?smokeHandoff(selectedToken,system,grid):null;
 const reviewKey=(plan:ReturnType<typeof smokeHandoff>)=>JSON.stringify([plan.key,fog,protectedMode]);
 const currentKeys=useMemo(()=>new Map([...rows.map(({token,plan})=>[token.id,JSON.stringify([plan.key,fog,protectedMode])] as const),...(selectedToken&&selectedPlan?[[selectedToken.id,JSON.stringify([selectedPlan.key,fog,protectedMode])] as const]:[])]),[rows,selectedToken,selectedPlan?.key,fog,protectedMode]);
 useEffect(()=>{setChecked(old=>retainVisionChecks(old,currentKeys));},[currentKeys]);
 const read=(id:string,plan:ReturnType<typeof smokeHandoff>)=>checked[id]?.key===reviewKey(plan)?checked[id].checks:[];
 const done=rows.filter(({token,plan})=>read(token.id,plan).length===CHECKS.length).length;
 const maxPage=Math.max(0,Math.ceil(rows.length/12)-1),index=Math.min(page,maxPage);
 const fmt=(n:number)=>new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(n);
 const distance=(d:NonNullable<ReturnType<typeof smokeHandoff>["cap"]>)=>fmt(d.value)+" "+t("environment.lights."+d.unit)+(d.cells!==null&&d.unit!=="grid"?" · "+fmt(d.cells)+" "+t("environment.lights.grid"):"")+(d.mapValue!==null&&d.mapUnit!==d.unit&&d.mapUnit!=="unknown"?" · "+fmt(d.mapValue)+" "+t("environment.lights."+d.mapUnit):"");
 return <section className="env-item env-smoke-review">
  <h3 className="env-subheading"><Shield size={17}/>{tr("title")}</h3>
  <p>{tr("help")}</p>
  <div className="env-summary-grid">
   <div><span>{tr("reviewed")}</span><strong>{done} / {rows.length}</strong></div>
   <div><span>{tr("fogStatus")}</span><strong>{tr(fog===null?"unknown":fog?"detected":"notDetected")}</strong><small>{tr(protectedMode?"protected":"standard")}</small></div>
  </div>
  <EnvironmentDisclosure label={tr("list")}>
   <small>{tr("listHelp")}</small>
   {!rows.length&&<p>{tr("empty")}</p>}
   {rows.slice(index*12,index*12+12).map(({token,plan})=><button type="button" className="env-smoke-token" key={token.id} aria-pressed={selected===token.id} onClick={()=>onSelect(token.id)}>{read(token.id,plan).length===CHECKS.length?<CheckCircle2 size={16}/>:plan.blind?<EyeOff size={16}/>:<Eye size={16}/>}<span><strong>{token.name}</strong><small>{plan.blind?tr("disable"):t("environment.sense."+plan.sense)} · {read(token.id,plan).length}/{CHECKS.length}</small></span></button>)}
   {maxPage>0&&<div className="core-ws-actions"><button type="button" disabled={index===0} onClick={()=>setPage(index-1)}>{tr("previous")}</button><span>{index+1}/{maxPage+1}</span><button type="button" disabled={index===maxPage} onClick={()=>setPage(index+1)}>{tr("next")}</button></div>}
  </EnvironmentDisclosure>
  {selectedToken&&selectedPlan?<div className="env-item">
   <strong>{selectedToken.name} — {t("environment.sense."+selectedPlan.sense)}</strong>
   <p role="status">{tr(selectedPlan.blind?"disableHelp":"enableCheck")}</p>
   <dl>
    <dt>{tr("assignment")}</dt><dd>{selectedPlan.assignment??tr(selectedPlan.assigned?"assigned":"unassigned")}</dd>
    <dt>{tr("darkvision")}</dt><dd>{selectedPlan.darkvision?distance(selectedPlan.darkvision):tr("noFixed")}</dd>
    <dt>{tr("fieldCap")}</dt><dd>{selectedPlan.cap?distance(selectedPlan.cap):tr("noFixed")}</dd>
    <dt>{tr("angle")}</dt><dd>{fmt(selectedPlan.angle)}°{selectedPlan.offset!==0?" · "+fmt(selectedPlan.offset)+"° "+tr("offsetLabel"):""}</dd>
   </dl>
   <small>{tr("distanceHelp")}</small>
   {selectedPlan.warnings.length>0&&<EnvironmentDisclosure label={tr("limitations")}>{selectedPlan.warnings.map(key=><p key={key}><AlertTriangle size={13} aria-hidden="true"/> {tr("warning."+key)}</p>)}</EnvironmentDisclosure>}
   <strong>{tr("checkTitle")}</strong>
   {CHECKS.map(check=><label key={check}><input type="checkbox" checked={read(selectedToken.id,selectedPlan).includes(check)} onChange={e=>{const value=e.target.checked;setChecked(old=>{const prev=old[selectedToken.id]?.key===reviewKey(selectedPlan)?old[selectedToken.id].checks:[];return {...old,[selectedToken.id]:{key:reviewKey(selectedPlan),checks:value?[...new Set([...prev,check])]:prev.filter(x=>x!==check)}};});}}/> {tr("check."+check)}</label>)}
   <small>{tr("checkHelp")}</small>
  </div>:<p>{tr("select")}</p>}
  <a href="https://extensions.owlbear.rodeo/smoke" target="_blank" rel="noreferrer">{t("environment.profiles.smokeDocs")}</a>
 </section>;
}
