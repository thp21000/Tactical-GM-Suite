import { MODULE_IDS } from "../constants/ids.ts";
import { moduleRegistry } from "./moduleRegistry.ts";
import type { AppRoute } from "../types/coreTypes";
export type ModuleStateMap = Record<string, boolean>;
export function createDefaultModuleStates(): ModuleStateMap {return normalizeModuleStates();}
function moduleEnabled(module:typeof moduleRegistry[number],states?:Partial<ModuleStateMap>){
  const stored=states?.[module.id]??(module.id===MODULE_IDS.VISION?states?.[MODULE_IDS.ENVIRONMENT]:undefined);
  return !module.route?false:!module.canDisable?true:typeof stored==="boolean"?stored:module.enabledByDefault;
}
export function normalizeModuleStates(states?: Partial<ModuleStateMap>): ModuleStateMap {
  return Object.fromEntries(moduleRegistry.map(module=>[module.id,moduleEnabled(module,states)]));
}
export function countEnabledModules(states: ModuleStateMap): number {
  let count=0;for(const module of moduleRegistry)if(moduleEnabled(module,states))count++;return count;
}
export function canOpenAppRoute(route: AppRoute, states: ModuleStateMap): boolean {
  const module=moduleRegistry.find(entry=>entry.route===route);
  return !module || moduleEnabled(module,states);
}
export function resolveAppRoute(route: AppRoute,states:ModuleStateMap):AppRoute {
  return canOpenAppRoute(route,states)?route:"dashboard";
}
