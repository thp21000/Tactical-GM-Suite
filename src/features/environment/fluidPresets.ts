import {defaultZoneFx,parseZoneFx,isLiquid,supportsFlow,isWeatherWater,type ZoneFx,type FluidAppearance,type FluidSurface,type FluidShore} from "./environmentFxModel.ts";
const colors:Partial<Record<ZoneFx["fluid"],[string,string,string]>>={
 water:["#124d6e","#7ac7d6","#d4f0fa"],pool:["#195e78","#8cd4de","#d4f0fa"],waterfall:["#266184","#d9ebf2","#d4f0fa"],
 lava:["#570b05","#ff871f","#ffbd40"],ocean:["#06294d","#1f82a6","#d4f0fa"],magicFluid:["#360e61","#b34deb","#c7a6ff"]
};
export function defaultFluidAppearance(kind:ZoneFx["fluid"]):FluidAppearance{
 const [base,highlight,crest]=colors[kind]??colors.water!;
 return {base,highlight,crest,depth:0,opacity:100};
}
export function fluidColorUniform(hex:string,alpha:number){
 return {x:parseInt(hex.slice(1,3),16)/255,y:parseInt(hex.slice(3,5),16)/255,z:parseInt(hex.slice(5,7),16)/255,w:alpha};
}
type Spec={id:string;fluid:ZoneFx["fluid"];speed:number;surface:FluidSurface;appearance:FluidAppearance;shore?:FluidShore};
const look=(base:string,highlight:string,crest:string,depth:number,opacity:number):FluidAppearance=>({base,highlight,crest,depth,opacity});
export const FLUID_PRESETS:readonly Spec[]=[
 {id:"clearStream",fluid:"water",speed:85,surface:{scale:100,waves:45,foam:20},appearance:look("#225e6c","#91d7ce","#e6faff",10,65),shore:{width:20,foam:35,slow:25}},
 {id:"rapids",fluid:"water",speed:170,surface:{scale:75,waves:85,foam:85},appearance:look("#1a4c73","#7dc5e2","#f1fbff",20,90),shore:{width:35,foam:85,slow:45}},
 {id:"stillLake",fluid:"pool",speed:20,surface:{scale:160,waves:15,foam:5},appearance:look("#184658","#79adbd","#d4eff5",35,65)},
 {id:"swamp",fluid:"pool",speed:10,surface:{scale:150,waves:10,foam:5},appearance:look("#263b23","#7e9250","#bcc78a",65,85)},
 {id:"sea",fluid:"ocean",speed:100,surface:{scale:180,waves:80,foam:55},appearance:look("#06294d","#1f82a6","#d4f0fa",55,85),shore:{width:40,foam:75,slow:20}},
 {id:"falls",fluid:"waterfall",speed:180,surface:{scale:75,waves:75,foam:70},appearance:look("#266184","#d9ebf2","#f4fcff",5,90)},
 {id:"molten",fluid:"lava",speed:35,surface:{scale:160,waves:35,foam:25},appearance:look("#570b05","#ff871f","#ffbd40",50,100),shore:{width:20,foam:30,slow:35}},
 {id:"arcanePool",fluid:"magicFluid",speed:55,surface:{scale:100,waves:65,foam:35},appearance:look("#360e61","#b34deb","#c7a6ff",25,80)},
 {id:"toxicPool",fluid:"magicFluid",speed:25,surface:{scale:125,waves:30,foam:30},appearance:look("#183820","#60bd35","#d6ff79",40,85)}
];
// A surface preset changes material and visual controls, never map geometry,
// filter, shared intensity, or direction. Preserve compatible authored paths.
export function applyFluidPreset(fx:ZoneFx|undefined,id:string):ZoneFx|null{
 const spec=FLUID_PRESETS.find(p=>p.id===id);if(!spec||!isLiquid(spec.fluid))return null;
 const old=fx??defaultZoneFx();
 return parseZoneFx({...old,fluid:spec.fluid,speed:spec.speed,surface:spec.surface,appearance:spec.appearance,shore:spec.shore,
  flow:supportsFlow(spec.fluid)?old.flow:undefined,branches:supportsFlow(spec.fluid)?old.branches:undefined,weatherResponse:isWeatherWater(spec.fluid)?old.weatherResponse:undefined});
}
