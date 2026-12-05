import type {ModuleStateMap} from "../../core/modules/moduleState";
import {SettingsModulesSection} from "../settings/components/SettingsModulesSection";
export function ModulesPage({moduleStates,onToggleModule}:{moduleStates:ModuleStateMap;onToggleModule:(id:string,enabled:boolean)=>void}){
 return <div className="core-ws"><SettingsModulesSection moduleStates={moduleStates} onToggleModule={onToggleModule}/></div>;
}
