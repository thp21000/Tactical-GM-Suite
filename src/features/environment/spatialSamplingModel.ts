import {spatialPreviewParameters,type SpatialPreviewKind} from "./spatialFilterPreviewModel.ts";
export const SPATIAL_QUALITIES=["low","medium","high"] as const;
export type SpatialQuality=typeof SPATIAL_QUALITIES[number];
export const SPATIAL_WIDTH=160,SPATIAL_HEIGHT=104;
type Pixel=readonly [number,number,number,number];
type Offset=readonly [number,number];
const hidden:Pixel=[24,28,37,255];
const blurOffsets:readonly Offset[]=[[0,0],[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
export function spatialTapBudget(kind:SpatialPreviewKind,quality:SpatialQuality){
 return kind==="blur"?quality==="low"?3:quality==="medium"?5:9:kind==="chromatic"?3:1;
}
// Fixture-only nearest-neighbor sampling. No reads at hidden or outside
// coordinates. A rejected tap uses the already-authorized center instead.
// This is NOT a provider authorization mask or a live renderer.
export function sampleSpatialFixture(source:Uint8ClampedArray,mask:Uint8Array,width:number,height:number,kind:SpatialPreviewKind,intensity:number,quality:SpatialQuality){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>320||height>240||source.length!==width*height*4||mask.length!==width*height)return null;
 const output=new Uint8ClampedArray(source.length),p=spatialPreviewParameters(kind,intensity);
 let rejected=0,accepted=0;
 const read=(x:number,y:number):Pixel=>{const i=(y*width+x)*4;return [source[i],source[i+1],source[i+2],source[i+3]];};
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const index=y*width+x;
  if(mask[index]!==1){output.set(hidden,index*4);continue;}
  const center=read(x,y);
  const tap=(dx:number,dy:number):Pixel=>{
   const sx=Math.round(x+dx),sy=Math.round(y+dy);
   if(sx<0||sy<0||sx>=width||sy>=height||mask[sy*width+sx]!==1){rejected++;return center;}
   accepted++;return read(sx,sy);
  };
  let result:Pixel=center;
  if(p.strength>0){
   if(kind==="blur"){
    const offsets=blurOffsets.slice(0,spatialTapBudget(kind,quality)),sum=[0,0,0,0];
    for(const [dx,dy] of offsets){const color=tap(dx*p.blur,dy*p.blur);for(let c=0;c<4;c++)sum[c]+=color[c];}
    result=[sum[0]/offsets.length,sum[1]/offsets.length,sum[2]/offsets.length,sum[3]/offsets.length];
   }else if(kind==="chromatic"){
    const r=tap(p.chromatic,0),b=tap(-p.chromatic,0);accepted++;result=[r[0],center[1],b[2],center[3]];
   }else{
    const d=p.displacement/2;
    const dx=kind==="thermal"?Math.sin(y*.19)*d:kind==="refraction"?Math.sin(y*.23+x*.08)*d:kind==="arcane"?Math.sin(y*.13+x*.16)*d:Math.sin(Math.floor(y/5)*2.1)*d;
    const dy=kind==="thermal"?Math.cos(x*.12)*d*.25:kind==="refraction"?Math.cos(x*.18-y*.06)*d:kind==="arcane"?Math.cos(x*.15-y*.13)*d:0;
    result=tap(dx,dy);
   }
  }
  output.set(result,index*4);
 }
 return {output,accepted,rejected};
}
// Synthetic high-contrast hidden marker, intentionally not a real map.
export function spatialFixture(variant=false,covered=true){
 const width=SPATIAL_WIDTH,height=SPATIAL_HEIGHT,source=new Uint8ClampedArray(width*height*4),mask=new Uint8Array(width*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x,concealed=covered&&(x>=110||(x-71)**2+(y-51)**2<13**2);
  mask[i]=concealed?0:1;
  const river=Math.abs(x-(50+12*Math.sin(y*.065)))<15,road=Math.abs(y-67-4*Math.sin(x*.05))<5,grid=x%16===0||y%16===0;
  let rgb:readonly number[]=road?[205,184,139]:river?[48,119,164]:grid?[148,169,116]:[94,127,75];
  if(concealed)rgb=variant?[12,251,217]:[255,30,145];
  source.set([...rgb,255],i*4);
 }
 return {source,mask,width,height};
}
