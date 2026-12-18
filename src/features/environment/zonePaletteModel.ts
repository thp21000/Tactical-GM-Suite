import type {EnvironmentZone} from "./zoneModel.ts";
import {zoneOperations} from "./zoneModel.ts";
import {canPlaceFluidFeature,editableFluidFeatures} from "./fluidMapToolModel.ts";
import {canDrawFlow,editableFlow,branchPointLimit,editableBranches} from "./flowMapToolModel.ts";
export const ZONE_TOOL_ID="fr.quentin.tactical-gm-suite/environment/zoneTool";
export const ZONE_PALETTE=[
 {id:"geometry",modes:["rect","circle","poly","brush","erase","vertices"]},
 {id:"fluids",modes:["fluid-source","fluid-rock","fluid-mask","fluid-rock-poly","fluid-mask-poly","fluid-edit"]},
 {id:"flow",modes:["flow-draw","flow-edit","branch-draw","branch-edit"]}
] as const;
export type ZonePaletteMode=typeof ZONE_PALETTE[number]["modes"][number];
export const zoneModeId=(mode:ZonePaletteMode)=>ZONE_TOOL_ID+"/"+mode;
export const zoneModeLabel=(mode:ZonePaletteMode)=>mode==="fluid-edit"?"fluidEdit":mode==="flow-draw"?"flowDraw":mode==="flow-edit"?"flowEdit":mode==="branch-draw"?"branchDraw":mode==="branch-edit"?"branchEdit":mode;
export function paletteModeOf(id:string|undefined):ZonePaletteMode|undefined{
 return ZONE_PALETTE.flatMap(g=>[...g.modes]).find(m=>zoneModeId(m)===id);
}
export function paletteModeAvailable(mode:ZonePaletteMode,target:string,zone:EnvironmentZone|undefined){
 if(target&&zone?.id!==target)return false;
 switch(mode){
  case "rect":case "circle":case "poly":case "brush":return true;
  case "erase":return !!zone;
  case "vertices":return !!zone&&zoneOperations(zone).some(op=>op.shape.k==="poly");
  case "fluid-source":case "fluid-rock":case "fluid-mask":case "fluid-rock-poly":case "fluid-mask-poly":return canPlaceFluidFeature(zone);
  case "fluid-edit":return editableFluidFeatures(zone).length>0;
  case "flow-draw":return canDrawFlow(zone);
  case "flow-edit":return !!editableFlow(zone);
  case "branch-draw":return branchPointLimit(zone)>0;
  case "branch-edit":return editableBranches(zone).length>0;
 }
}
export function paletteModeHelp(mode:ZonePaletteMode){
 switch(mode){
  case "poly":return "polygonHelp";
  case "vertices":return "vertexHelp";
  case "fluid-source":case "fluid-rock":case "fluid-mask":return "fluidDragHelp";
  case "fluid-rock-poly":case "fluid-mask-poly":return "fluidPolygonHelp";
  case "fluid-edit":return "fluidEditHelp";
  case "flow-draw":return "flowDrawHelp";
  case "flow-edit":return "flowEditHelp";
  case "branch-draw":return "branchDrawHelp";
  case "branch-edit":return "branchEditHelp";
  default:return "paletteDrag";
 }
}

export const ZONE_PLAY_MODE=ZONE_TOOL_ID+"/play";
export const ZONE_GUIDE_KEYS=[ZONE_TOOL_ID+"/outline",ZONE_TOOL_ID+"/vertexHandle",ZONE_TOOL_ID+"/fluid-edit/handle",ZONE_TOOL_ID+"/flow-edit/handle",ZONE_TOOL_ID+"/branch-edit/handle"] as const;
export function isZoneEditing(tool:string|undefined,mode:string|undefined){
 return tool===ZONE_TOOL_ID&&paletteModeOf(mode)!==undefined;
}
export function showZoneOutlines(enabled:boolean,gm:boolean,preference:boolean,tool:string|undefined,mode:string|undefined){
 return enabled&&gm&&preference&&isZoneEditing(tool,mode);
}
// Never delete actual effects, shared items or another extension's guides.
export function isZoneEditorGuide(item:{type:string;layer:string;metadata:Record<string,unknown>}){
 return item.layer==="CONTROL"&&(item.type==="SHAPE"||item.type==="CURVE")&&ZONE_GUIDE_KEYS.some(key=>item.metadata[key]===true);
}
