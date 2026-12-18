// Compact, bounded visual features in scene/world coordinates.
export const MAX_FLUID_FEATURES=4;
import {parseFluidPolygon,fluidPolygonDistance} from "./fluidPolygonModel.ts";
import {cylinderTextureOffset} from "./fluidHydrodynamics.ts";
import {flowCoordinates,flowSegments,type FlowPath} from "./fluidFlowModel.ts";
export type FluidFeature={kind:"source"|"rock"|"mask";x:number;y:number;r:number;strength:number;bend?:number;wake?:number;rate?:number;polygon?:number[]};
const finite=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const round=(x:number)=>Math.round(x*10)/10;
export function parseFluidFeatures(raw:unknown):FluidFeature[]|null{
 if(!Array.isArray(raw)||raw.length>MAX_FLUID_FEATURES)return null;
 const result:FluidFeature[]=[];
 for(const value of raw){
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const {kind,x,y,r,strength,bend,wake,rate,polygon}=value;
  if((kind!=="source"&&kind!=="rock"&&kind!=="mask")||!finite(x,-1000000,1000000)||!finite(y,-1000000,1000000)||!finite(r,1,10000)||Math.abs(x)+r>1000000||Math.abs(y)+r>1000000||!finite(strength,0,100)||!Number.isInteger(strength))return null;
  const percent=(n:unknown)=>finite(n,0,100)&&Number.isInteger(n);
  if(bend!==undefined&&(kind!=="rock"||!percent(bend))||wake!==undefined&&(kind!=="rock"||!percent(wake))||rate!==undefined&&(kind!=="source"||!finite(rate,0,200)||!Number.isInteger(rate)))return null;
  const outline=polygon===undefined?undefined:kind==="source"?null:parseFluidPolygon(polygon,round(r));if(outline===null)return null;
  result.push({kind,...(outline?{polygon:outline}:{}),x:round(x),y:round(y),r:round(r),strength:kind==="mask"?0:strength,...(typeof bend==="number"&&bend>0?{bend}:{}),...(typeof wake==="number"&&wake>0?{wake}:{}),...(typeof rate==="number"&&rate!==100?{rate}:{})});
 }
 return result;
}
// Reference for the visual mask. Rock/mask exclude only liquid, never fog,
// weather, light, filters or the underlying zone. Sources create no new area.
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function fluidFeatureAt(features:readonly FluidFeature[],x:number,y:number){
 let mask=1,foam=0,ripple=0;
 for(const f of features){
  const d=Math.hypot(x-f.x,y-f.y)/f.r;
  if(f.kind==="source"){ripple=Math.max(ripple,(1-smooth(0,1,d))*f.strength/100);}
  else{
   const rim=f.polygon?1+fluidPolygonDistance(f.polygon,x-f.x,y-f.y,f.r)/f.r:d;
   mask*=smooth(.92,1,rim);
   if(f.kind==="rock")foam=Math.max(foam,(1-smooth(1,1.35,rim))*smooth(.92,1,rim)*f.strength/100);
  }
 }
 return {mask,foam,ripple};
}

export function rockTangent(feature:FluidFeature,path:FlowPath|undefined){
 if(!path)return null;
 const nearest=flowCoordinates(path,{x:feature.x,y:feature.y});
 if(!nearest)return null;
 const s=flowSegments(path)[nearest.index];
 return s&&s.length>0?{x:(s.b.x-s.a.x)/s.length,y:(s.b.y-s.a.y)/s.length}:null;
}
// CPU reference of the bounded visual warp and downstream wake.
// Coordinates are world pixels, direction is a unit tangent.
export function rockInteraction(feature:FluidFeature,point:{x:number;y:number},dir:{x:number;y:number}){
 const zero={x:0,y:0,foam:0,speed:1};
 if(feature.kind!=="rock"||feature.r<=0)return zero;
 const nx=-dir.y,ny=dir.x,dx=(point.x-feature.x)/feature.r,dy=(point.y-feature.y)/feature.r;
 const along=dx*dir.x+dy*dir.y,across=dx*nx+dy*ny,d=Math.hypot(dx,dy);
 const bend=(feature.bend??0)/100,wake=(feature.wake??0)/100;
 const warp=cylinderTextureOffset(along,across,feature.r,bend);
 const trail=smooth(0,1,along)*(1-smooth(1,4,along))*(1-smooth(.4,1.3,Math.abs(across)))*smooth(.92,1,d)*wake;
 return {x:dir.x*warp.along+nx*warp.across||0,y:dir.y*warp.along+ny*warp.across||0,foam:trail*feature.strength/100,speed:1-.45*trail};
}
