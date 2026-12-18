import {useEnvironmentDraft} from "./EnvironmentDraftGuard";
import {useEffect,useState} from "react";
import {useI18n} from "../../i18n";
import {EnvironmentSolarChart} from "./EnvironmentSolarChart";
import {SOLAR_CYCLE_PRESETS,solarPreset} from "./solarPresets";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
import {solarHours,type SolarScene} from "./solarModel";
import type {ClimatePreview} from "./calendarBridge";
import {defaultSolarCycle,parseSolarCycle,selectSolarCycle,updateSolarCycles,cycleScopeKey,SOLAR_LOOK_PHASES,MAX_SOLAR_CYCLES,type SolarCycle,type SolarCycleProfile} from "./solarCycleModel";
export function EnvironmentSolarCycleEditor({state,preview,busy,save}:{state:SolarScene;preview:ClimatePreview|null;busy:boolean;save:(change:(old:SolarScene)=>SolarScene|null)=>Promise<void>}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.cycle."+key);
 const [scopeMode,setScopeMode]=useState("default");
 const [phase,setPhase]=useState<typeof SOLAR_LOOK_PHASES[number]>("dawn");
 const season=preview?.climate.seasonId,biome=preview?.climate.biomeId;
 const scope:Pick<SolarCycleProfile,"seasonId"|"biomeId">={...(season&&(scopeMode==="season"||scopeMode==="both")?{seasonId:season}:{}),...(biome&&(scopeMode==="biome"||scopeMode==="both")?{biomeId:biome}:{})};
 const scopeValid=(scopeMode!=="season"&&scopeMode!=="both"||!!season)&&(scopeMode!=="biome"&&scopeMode!=="both"||!!biome);
 const key=cycleScopeKey(scope),exact=state.cycles?.find(p=>cycleScopeKey(p)===key);
 const inherited=selectSolarCycle(state.cycles??[],scope.seasonId,scope.biomeId)??defaultSolarCycle(solarHours(state,scope.seasonId));
 const source=JSON.stringify(inherited),[draft,setDraft]=useState<SolarCycle>(()=>inherited);
 useEffect(()=>{setDraft(JSON.parse(source) as SolarCycle);},[key,source]);
 const valid=parseSolarCycle(draft);
 const update=(change:Partial<SolarCycle>)=>setDraft(old=>({...old,...change}));
 const store=()=>{if(!valid||!scopeValid)return;void save(old=>{const cycles=updateSolarCycles(old.cycles??[],scope,valid);return cycles?{...old,cycles}:null;});};
 const remove=(target:Pick<SolarCycleProfile,"seasonId"|"biomeId">)=>void save(old=>{const cycles=updateSolarCycles(old.cycles??[],target,null);return cycles?{...old,cycles:cycles.length?cycles:undefined}:null;});
 const label=(p:Pick<SolarCycleProfile,"seasonId"|"biomeId">)=>[p.seasonId?tr("season")+": "+(p.seasonId===season?preview?.season??p.seasonId:p.seasonId):"",p.biomeId?tr("biome")+": "+(p.biomeId===biome?preview?.biome??p.biomeId:p.biomeId):""].filter(Boolean).join(" · ")||tr("default");
 const dirty=JSON.stringify(draft)!==source;
 useEnvironmentDraft(dirty,busy);
 return <EnvironmentDisclosure label={tr("title")}>
  <p>{tr("help")}</p>
  <label>{tr("scope")} <select value={scopeMode} disabled={busy} onChange={e=>{if(!dirty||window.confirm(t("environment.ui.discardNavigation")))setScopeMode(e.target.value);}}>
   <option value="default">{tr("default")}</option><option value="season" disabled={!season}>{tr("season")} — {preview?.season??"—"}</option><option value="biome" disabled={!biome}>{tr("biome")} — {preview?.biome??"—"}</option><option value="both" disabled={!season||!biome}>{tr("both")}</option>
  </select></label>
  <small>{tr(exact?"custom":"inherited")}</small>
  <label>{tr("preset")} <select value="" onChange={e=>{const p=solarPreset(e.target.value);if(p)setDraft(p);}}><option value="">{tr("choosePreset")}</option>{SOLAR_CYCLE_PRESETS.map(p=><option key={p.id} value={p.id}>{tr("preset."+p.id)}</option>)}</select></label>
  {(["sunrise","sunset","dawnMinutes","duskMinutes"] as const).map(k=><label key={k}>{tr(k)} <input type="number" min={k==="sunrise"?1:k==="sunset"?13:15} max={k==="sunrise"?11:k==="sunset"?23:180} step={(k==="sunrise"||k==="sunset") ? 0.25 : 15} value={Number.isFinite(draft[k])?draft[k]:""} onChange={e=>update({[k]:e.target.valueAsNumber})}/></label>)}
  <label>{tr("phase")} <select value={phase} onChange={e=>setPhase(e.target.value as typeof phase)}>{SOLAR_LOOK_PHASES.map(p=><option key={p} value={p}>{t("environment.phase."+p)}</option>)}</select></label>
  {(["brightness","saturation"] as const).map(k=><label key={k}>{tr(k)} <input type="range" min={0} max={100} step={1} value={draft.looks[phase][k]} onChange={e=>{const n=e.target.valueAsNumber;setDraft(old=>({...old,looks:{...old.looks,[phase]:{...old.looks[phase],[k]:n}}}));}}/> {draft.looks[phase][k]}%</label>)}
  <label>{tr("tint")} <input type="color" value={draft.looks[phase].tint} onChange={e=>{const tint=e.target.value;setDraft(old=>({...old,looks:{...old.looks,[phase]:{...old.looks[phase],tint}}}));}}/></label>
  {valid?<EnvironmentSolarChart state={{...state,mode:preview?"auto":"manual",cycles:[{cycle:valid}]}} climate={preview?.climate} label={tr("draftPreview")}/>:<p role="status">{tr("invalid")}</p>}
  <div className="core-ws-actions"><button type="button" className="env-primary" disabled={busy||!valid||!scopeValid||!exact&&(state.cycles?.length??0)>=MAX_SOLAR_CYCLES} onClick={store}>{tr("save")}</button><button type="button" disabled={busy||!exact||!scopeValid} onClick={()=>remove(scope)}>{tr("remove")}</button></div>
  <small>{tr("saved")} : {state.cycles?.length??0}/{MAX_SOLAR_CYCLES}</small>
  {state.cycles?.map(p=><div key={cycleScopeKey(p)} className="core-ws-actions"><small>{label(p)}</small><button type="button" disabled={busy} onClick={()=>{if(window.confirm(tr("confirm")))remove(p);}}>{tr("remove")}</button></div>)}
  <small>{tr("priority")}</small>
 </EnvironmentDisclosure>;
}
