import { MODULE_IDS } from "../constants/ids.ts";
import { moduleRegistry } from "./moduleRegistry.ts";
import type { AppRoute } from "../types/coreTypes";
export type ModuleStateMap = Record<string, boolean>;
export function createDefaultModuleStates(): ModuleStateMap {return normalizeModuleStates();}
export function normalizeModuleStates(states?: Partial<ModuleStateMap>): ModuleStateMap {
  return Object.fromEntries(moduleRegistry.map(module=>{
    const stored=states?.[module.id]??(module.id===MODULE_IDS.VISION?states?.[MODULE_IDS.ENVIRONMENT]:undefined);
    const enabled=!module.route ? false : !module.canDisable ? true :
      typeof stored === "boolean" ? stored : module.enabledByDefault;
    return [module.id,enabled] as const;
  }));
}
export function countEnabledModules(states: ModuleStateMap): number {
  const normalized=normalizeModuleStates(states);
  return moduleRegistry.filter(module=>normalized[module.id]).length;
}
export function canOpenAppRoute(route: AppRoute, states: ModuleStateMap): boolean {
  const module=moduleRegistry.find(entry=>entry.route===route);
  return !module || normalizeModuleStates(states)[module.id] === true;
}
export function resolveAppRoute(route: AppRoute,states:ModuleStateMap):AppRoute {
  return canOpenAppRoute(route,states)?route:"dashboard";
}
