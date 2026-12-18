// Compact, bounded visual features in scene/world coordinates.
export const MAX_FLUID_FEATURES=4;
export type FluidFeature={kind:"source"|"rock"|"mask";x:number;y:number;r:number;strength:number};
const finite=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const round=(x:number)=>Math.round(x*10)/10;
export function parseFluidFeatures(raw:unknown):FluidFeature[]|null{
 if(!Array.isArray(raw)||raw.length>MAX_FLUID_FEATURES)return null;
 const result:FluidFeature[]=[];
 for(const value of raw){
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const {kind,x,y,r,strength}=value;
  if((kind!=="source"&&kind!=="rock"&&kind!=="mask")||!finite(x,-1000000,1000000)||!finite(y,-1000000,1000000)||!finite(r,1,10000)||Math.abs(x)+r>1000000||Math.abs(y)+r>1000000||!finite(strength,0,100)||!Number.isInteger(strength))return null;
  result.push({kind,x:round(x),y:round(y),r:round(r),strength:kind==="mask"?0:strength});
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
   mask*=smooth(.92,1,d);
   if(f.kind==="rock")foam=Math.max(foam,(1-smooth(1,1.35,d))*smooth(.92,1,d)*f.strength/100);
  }
 }
 return {mask,foam,ripple};
}
