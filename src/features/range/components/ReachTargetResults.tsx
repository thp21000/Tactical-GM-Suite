import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {reachFactorLabel} from "../services/reachModel";
import {useI18n} from "../../../i18n";
import {formatDistance} from "../services/rangeUnits";
import {reachTargetRows} from "../services/reachTargetResults";
import type {ReachObject} from "../services/reachModel";
import type {RangeMeasurement,RangeGridInfo} from "../rangeTypes";
import "./reachTargetResults.css";

type Props={object:ReachObject;measurements:readonly RangeMeasurement[];grid:RangeGridInfo;pending:boolean};
export function ReachTargetResults({object,measurements,grid,pending}:Props){
 const {gameSystem:system}=useAppPreferences();
 const {language,t}=useI18n(),tr=(key:string)=>t("range."+key);
 return <div className="reach-target-results" aria-busy={pending}>
  {pending?<p role="status">{tr("calculating")}</p>:measurements.length?reachTargetRows(object,measurements,grid,system).map(({measurement:m,result})=><div className="reach-target-row" key={m.id}>
   <span className="reach-target-name">{m.target.name}</span>
   <span className="reach-target-distance">{formatDistance(m,system==="DND5E"?"feet":"meters",language)}</span>
   <span className="reach-target-factor" style={{color:result.status==="in-range"?result.color:result.status==="out-of-range"?"#ff9797":"#efd091"}}>{result.status==="in-range"?reachFactorLabel(result,system,language):tr("reachStatus."+result.status)}</span>
  </div>):<p>{tr("noVisibleTargets")}</p>}
 </div>;
}
