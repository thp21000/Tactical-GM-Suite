import {Dices,Image as ImageIcon} from "lucide-react";
import {useI18n} from "../../i18n";
import {GenerateField} from "./GenerateField";
import {personRoles,type TavernPerson,type PersonRole} from "./tavernLifeModel";
import {staffJobs,staffJobFor,type StaffJob} from "./tavernStaff";
import type {NpcToken} from "./tavernNpcModel";
import {npcTokenUrl,type SceneTokenOption} from "./tavernNpcScene";
import {contextualPerson} from "./generators/personGenerator";
import type {Gender} from "./generators/types";
import type {Tavern} from "./tavernModel";
export function TavernPersonFields({value,tavern,gender,setGender,onPatch,available,scene,loading,loadScene,error}:{value:TavernPerson;tavern:Tavern;gender:Gender;setGender:(g:Gender)=>void;onPatch:(p:Partial<TavernPerson>)=>void;available:boolean;scene:SceneTokenOption[]|null;loading:boolean;loadScene:()=>Promise<void>;error:string}){
 const {t,language}=useI18n(),tr=(k:string)=>t("tavern."+k);
 const generate=()=>contextualPerson(tavern,value.role,language,value.generatorGender??gender,Math.random,value.id,staffJobFor(value));
 return <>
 <label>{tr("personRole")}<select value={value.role} onChange={e=>{const role=e.target.value as PersonRole;if(role===value.role)return;onPatch({role,staffJob:role==="staff"?"innkeeper":undefined,profession:role==="staff"?tr("job.innkeeper"):"",...(value.token?.kind==="preset"?{token:undefined}:{})});}}>{personRoles.map(r=><option key={r} value={r}>{tr("role."+r)}</option>)}</select></label>
 <label>{tr("generatorGender")}<select value={value.generatorGender??gender} onChange={e=>{const g=e.target.value as Gender;setGender(g);onPatch({generatorGender:g});}}>{(["random","male","female","neutral"] as const).map(g=><option key={g} value={g}>{tr("gender."+g)}</option>)}</select></label><button type="button" onClick={()=>{const {name,profession,personality,mood,description,secret,staffJob,generatorGender}=generate();onPatch({name,profession,personality,mood,description,secret,staffJob,generatorGender});}}><Dices size={14}/>{tr("generateCompletePerson")}</button><GenerateField label={tr("name")} generate={()=>{const g=generate();onPatch({name:g.name,generatorGender:g.generatorGender});}}><input required maxLength={100} value={value.name} onChange={e=>onPatch({name:e.target.value})}/></GenerateField>
 {value.role==="staff"?<label>{tr("profession")}<select required value={staffJobFor(value)??""} onChange={e=>{const staffJob=e.target.value as StaffJob;onPatch({staffJob,profession:tr("job."+staffJob)});}}><option value="" disabled>{tr("chooseStaffJob")}</option>{staffJobs.map(job=><option key={job} value={job}>{tr("job."+job)}</option>)}</select></label>:<GenerateField label={tr("profession")} generate={()=>onPatch({profession:generate().profession})}><input maxLength={100} value={value.profession} onChange={e=>onPatch({profession:e.target.value})}/></GenerateField>}
 <GenerateField label={tr("personality")} generate={()=>onPatch({personality:generate().personality})}><input maxLength={160} value={value.personality} onChange={e=>onPatch({personality:e.target.value})}/></GenerateField>
 <GenerateField label={tr("mood")} generate={()=>onPatch({mood:generate().mood})}><input maxLength={100} value={value.mood} onChange={e=>onPatch({mood:e.target.value})}/></GenerateField>
 <GenerateField label={tr("personPublic")} generate={()=>onPatch({description:generate().description})}><textarea rows={4} maxLength={500} value={value.description} onChange={e=>onPatch({description:e.target.value})}/></GenerateField>
 <GenerateField label={tr("personSecret")} generate={()=>onPatch({secret:generate().secret})}><textarea rows={3} maxLength={600} value={value.secret} onChange={e=>onPatch({secret:e.target.value})}/></GenerateField>
 <strong>{tr("tokenChoices")}</strong><div className="tavern-token-picker">{[1,2,3].map(variant=>{const token:NpcToken={kind:"preset",role:value.role,variant};return <button type="button" key={variant} aria-pressed={JSON.stringify(value.token)===JSON.stringify(token)} onClick={()=>onPatch({token})}><img src={npcTokenUrl(token)} alt=""/><small>{tr("tokenVariant"+variant)}</small></button>;})}</div>
 {value.token?.kind==="scene"?<div className="tavern-npc-row"><img src={npcTokenUrl(value.token)} alt="" referrerPolicy="no-referrer"/><span>{tr("tokenSaved")}</span></div>:null}
 <div className="core-ws-actions"><button type="button" disabled={!available||loading} onClick={()=>void loadScene()}><ImageIcon size={14}/>{tr("tokenScene")}</button><button type="button" onClick={()=>onPatch({token:undefined})}>{tr("tokenNone")}</button></div>
 {scene?<><p>{tr("tokenSceneHint")}</p><div className="tavern-token-picker">{scene.length?scene.map(s=><button type="button" key={s.token.itemId} aria-pressed={value.token?.kind==="scene"&&value.token.itemId===s.token.itemId} onClick={()=>onPatch({token:s.token})}><img src={s.token.url} loading="lazy" alt="" referrerPolicy="no-referrer"/><small>{s.name}</small></button>):<p>{tr("tokenSceneEmpty")}</p>}</div></>:null}
 {error?<p role="alert" className="core-ws-error">{tr(error)}</p>:null}
 </>;
}
