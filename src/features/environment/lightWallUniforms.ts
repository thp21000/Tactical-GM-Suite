import type {ResolvedLight} from "./lightModel.ts";
// Bounded native passes can update wall coordinates without rebuilding SkSL.
// Keep the added uniform count bounded. Dense emitters retain their original
// literal-wall shader; never truncate, omit or approximate a blocking segment.
export const WALL_UNIFORM_BUDGET=64;
export function planWallUniforms(lights:ResolvedLight[]):ResolvedLight[]{
 let remaining=WALL_UNIFORM_BUDGET;
 return lights.map(l=>{
  if(!l.walls||l.segments.length>64)return l;
  const slots=[8,16,32,64].find(n=>n>=l.segments.length&&n<=remaining);
  if(!slots)return l;
  remaining-=slots;return {...l,wallUniformSlots:slots};
 });
}
export function wallSlots(l:ResolvedLight){
 const n=l.wallUniformSlots;
 return n!==undefined&&[8,16,32,64].includes(n)&&n>=l.segments.length?n:0;
}
const scalar=(n:number)=>Math.round(n*10)/10;
const name=(prefix:string,i:number,j:number)=>prefix+i+"_"+j;
export function wallUniformDeclarations(l:ResolvedLight,i:number){
 return Array.from({length:wallSlots(l)},(_,j)=>" uniform vec3 "+name("lwA",i,j)+"; uniform vec3 "+name("lwB",i,j)+";").join("");
}
export function wallUniformValues(l:ResolvedLight,i:number){
 return Array.from({length:wallSlots(l)},(_,j)=>{
  const w=l.segments[j];
  return [{name:name("lwA",i,j),value:w?{x:scalar(w.a.x),y:scalar(w.a.y),z:1}:{x:0,y:0,z:0}},{name:name("lwB",i,j),value:w?{x:scalar(w.b.x),y:scalar(w.b.y),z:w.oneSided?1:0}:{x:0,y:0,z:0}}];
 }).flat();
}
export function wallShaderEntries(l:ResolvedLight,i:number){
 const slots=wallSlots(l);
 if(slots)return Array.from({length:slots},(_,j)=>{
  const a=name("lwA",i,j),b=name("lwB",i,j);
  return {args:a+".xy, "+b+".xy, "+b+".z",guard:a+".z>0.5"};
 });
 const f=(n:number)=>{const s=scalar(n).toString();return s.includes(".")?s:s+".0";};
 const vec=(p:{x:number;y:number})=>"vec2("+f(p.x)+","+f(p.y)+")";
 return l.segments.map(w=>({args:vec(w.a)+", "+vec(w.b)+", "+(w.oneSided?"1.0":"0.0"),guard:""}));
}
export function guardedWallCode(l:ResolvedLight,i:number,code:(args:string)=>string){
 return wallShaderEntries(l,i).map(w=>w.guard?"if("+w.guard+"){"+code(w.args)+"}":code(w.args)).join("\n");
}
