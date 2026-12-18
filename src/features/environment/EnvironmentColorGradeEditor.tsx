import {useId,useState} from "react";
import {RotateCcw} from "lucide-react";
import {useI18n} from "../../i18n";
import {COLOR_GRADE_PRESETS,defaultColorGrade,type ColorGrade} from "./colorGradeModel";
import {GRADE_CONTROLS,gradeValue,gradeForScope,previewGradeHex,type GradeControl} from "./colorGradePreviewModel";
import {EnvironmentDisclosure} from "./EnvironmentDisclosure";
function Sample({grade}:{grade:ColorGrade}){
 const id=useId(),col=(hex:string)=>previewGradeHex(hex,grade);
 return <svg viewBox="0 0 160 104" aria-hidden="true">
  <rect width="160" height="104" fill={col("#637c4e")}/>
  <path d="M66 0 C19 35 122 67 70 104 H126 C166 59 71 24 118 0Z" fill={col("#347c9c")}/>
  <path d="M0 65 Q45 44 82 66 T160 64" stroke={col("#b7a688")} strokeWidth="9" fill="none"/>
  <rect x="71" y="58" width="48" height="11" rx="1" fill={col("#896046")}/>
  {[[19,19],[36,25],[18,87],[53,88],[138,17],[145,87],[127,39]].map(([x,y],i)=><g key={i}><circle cx={x+2} cy={y+3} r="10" fill={col("#293c2d")}/><circle cx={x} cy={y} r="9" fill={col("#486c43")}/><circle cx={x-2} cy={y-3} r="5" fill={col("#81985c")}/></g>)}
  <path d="M83 11h20 M77 35h16 M99 85h21" stroke={col("#bce3e4")} strokeWidth="1.5" opacity=".8"/>
  {Array.from({length:6},(_,i)=><rect key={i} x={i*26.67} y="96" width="27" height="8" fill={col("#"+Math.round(i*51).toString(16).padStart(2,"0").repeat(3))}/>)}
  {!!grade.vignette&&<><defs><radialGradient id={id}><stop offset="35%" stopColor="#000" stopOpacity="0"/><stop offset="100%" stopColor="#000" stopOpacity={grade.vignette/100}/></radialGradient></defs><rect width="160" height="104" fill={"url(#"+id+")"}/></>}
 </svg>;
}
export function EnvironmentColorGradeEditor({grade,scope,onChange,disabled}:{grade:ColorGrade;scope:"global"|"zone";onChange:(grade:ColorGrade)=>void;disabled:boolean}){
 const {t}=useI18n(),tr=(k:string)=>t("environment.grade."+k);
 const [group,setGroup]=useState<"basic"|"color"|"detail">("basic");
 const controls=GRADE_CONTROLS.filter(c=>c.group===group&&(scope==="global"||c.key!=="vignette"&&c.key!=="transitionMs"));
 const patch=(change:Partial<ColorGrade>)=>onChange(gradeForScope({...grade,...change},scope));
 const display=(c:GradeControl)=>c.key==="transitionMs"?(gradeValue(grade,c)/1000).toFixed(1)+" s":gradeValue(grade,c)+(c.key==="hue"?"°":"%");
 return <div className="env-grade-editor">
  <div className="env-grade-comparison"><div><small>{tr("before")}</small><Sample grade={defaultColorGrade()}/></div><div><small>{tr("after")}</small><Sample grade={grade}/></div></div>
  <small>{tr("previewHelp")}</small>
  <EnvironmentDisclosure label={tr("preset")}>
   <div className="env-preset-grid env-grade-presets">{COLOR_GRADE_PRESETS.map(p=><button type="button" key={p.id} disabled={disabled} onClick={()=>onChange(gradeForScope(p.grade,scope))}><Sample grade={p.grade}/><span>{tr("preset."+p.id)}</span></button>)}</div>
  </EnvironmentDisclosure>
  <div className="env-grade-tabs" role="group" aria-label={tr("groups")}>{(["basic","color","detail"] as const).map(g=><button type="button" key={g} aria-pressed={group===g} onClick={()=>setGroup(g)}>{tr("group."+g)}</button>)}</div>
  {controls.map(c=><div className="env-grade-control" key={c.key}><label><span>{tr(c.key)} · {display(c)}</span><input type="range" min={c.min} max={c.max} step={c.step} value={gradeValue(grade,c)} disabled={disabled} onChange={e=>patch({[c.key]:e.target.valueAsNumber})}/></label><button type="button" disabled={disabled||gradeValue(grade,c)===c.neutral} aria-label={tr("resetControl")+" "+tr(c.key)} title={tr("resetControl")+" "+tr(c.key)} onClick={()=>patch({[c.key]:c.neutral})}><RotateCcw size={14}/></button></div>)}
  {group==="color"&&<label>{tr("tint")} <input type="color" value={grade.tint} disabled={disabled} onChange={e=>patch({tint:e.target.value})}/></label>}
  {group!=="basic"&&<small>{tr("advancedHelp")}</small>}
  <button type="button" disabled={disabled} onClick={()=>onChange(defaultColorGrade())}><RotateCcw size={14}/>{tr("resetAll")}</button>
 </div>;
}
