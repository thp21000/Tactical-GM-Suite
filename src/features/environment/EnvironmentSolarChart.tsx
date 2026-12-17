import {useMemo} from "react";
import {useI18n} from "../../i18n";
import {solarDailyPreview,solarPreviewBands} from "./solarPreviewModel";
import type {SolarScene} from "./solarModel";
import type {CalendarClimate} from "./environmentModel";
const phaseColors={night:"#34445d",dawn:"#d99570",day:"#e3ca79",dusk:"#9d7497",indoor:"#73757e"};
export function EnvironmentSolarChart({state,climate,label}:{state:SolarScene;climate?:CalendarClimate;label:string}){
 const {t}=useI18n(),tr=(key:string)=>t("environment.cycle."+key);
 const samples=useMemo(()=>solarDailyPreview(state,climate),[state,climate]);
 if(!samples)return <small>{tr("previewUnavailable")}</small>;
 const x=(m:number)=>27+m/1440*278,y=(b:number)=>104-b*87;
 const line=(key:"brightness"|"withoutMoons")=>samples.map((s,i)=>(i?"L":"M")+x(s.minute).toFixed(2)+" "+y(s[key]).toFixed(2)).join(" ");
 const lunar=samples.some(s=>s.brightness!==s.withoutMoons),bands=solarPreviewBands(samples);
 const current=state.mode==="auto"&&climate?climate.hour*60+climate.minute:state.minute;
 return <div className="env-solar-chart">
  <strong>{label}</strong>
  <svg viewBox="0 0 320 146" role="img" aria-label={label}>
   {[0,.5,1].map(n=><g key={n}><line x1="27" x2="305" y1={y(n)} y2={y(n)} stroke="currentColor" opacity=".18"/><text x="23" y={y(n)+3} textAnchor="end" fill="currentColor" fontSize="9">{Math.round(n*100)}%</text></g>)}
   {bands.map(b=><rect key={b.start} x={x(b.start)} y="109" width={x(b.end)-x(b.start)} height="10" fill={phaseColors[b.phase]}><title>{t("environment.phase."+b.phase)} · {t("environment.light."+b.light)}</title></rect>)}
   {lunar&&<path d={line("withoutMoons")} fill="none" stroke="currentColor" strokeDasharray="4 3" strokeWidth="1.5" opacity=".65"/>}
   <path d={line("brightness")} fill="none" stroke="var(--tgm-obr-accent)" strokeWidth="2"/>
   <line x1={x(current)} x2={x(current)} y1="15" y2="119" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2"/>
   {[0,6,12,18,24].map(h=><text key={h} x={x(h*60)} y="135" textAnchor="middle" fill="currentColor" fontSize="9">{h}h</text>)}
  </svg>
  <div className="env-solar-legend"><span>{tr("curveBrightness")}</span>{lunar&&<span>{tr("curveWithoutMoons")}</span>}</div>
  <div className="env-solar-legend">{Array.from(new Set(bands.map(b=>b.phase))).map(p=><span key={p}><i style={{background:phaseColors[p]}}/>{t("environment.phase."+p)} · {t("environment.light."+bands.find(b=>b.phase===p)!.light)}</span>)}</div>
  <small>{tr("previewNote")}</small>
 </div>;
}
