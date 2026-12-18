// OBR's public Uniform contract accepts number, Vector2, Vector3, Matrix,
// not Vector4. Preserve shader math but split each vec4 at the SDK boundary.
type Value=number|{x:number;y:number;z?:number;w?:number};
type SdkValue=number|{x:number;y:number;z?:number};
export function fxSdkUniforms(shader:string,uniforms:readonly {name:string;value:Value}[]){
 const packed:{name:string;value:SdkValue}[]=[],locals:string[]=[];
 let source=shader;
 for(const {name,value} of uniforms){
  if(typeof value==="number"||value.w===undefined){packed.push({name,value});continue;}
  if(!/^[A-Za-z_]\w*$/.test(name)||![value.x,value.y,value.z,value.w].every(Number.isFinite))throw Error("invalid FX uniform");
  const declaration="uniform vec4 "+name+";";
  if(!source.includes(declaration))throw Error("missing FX uniform declaration");
  source=source.replace(declaration,"uniform vec3 "+name+"_rgb;\nuniform float "+name+"_alpha;");
  locals.push("vec4 "+name+" = vec4("+name+"_rgb, "+name+"_alpha);");
  packed.push({name:name+"_rgb",value:{x:value.x,y:value.y,z:value.z!}},{name:name+"_alpha",value:value.w});
 }
 if(locals.length){
  const main="half4 main(float2 coord){";
  if(!source.includes(main))throw Error("missing FX main");
  source=source.replace(main,main+"\n "+locals.join("\n "));
 }
 if(/uniform\s+vec4\s/.test(source))throw Error("unsupported FX vec4 uniform");
 return {shader:source,uniforms:packed};
}
