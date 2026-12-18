import {sampleSpatialFixture,spatialFixture,type SpatialQuality} from "./spatialSamplingModel";
import type {SpatialPreviewKind} from "./spatialFilterPreviewModel";
import {compareSpatialPixels,spatialGpuParameters,SPATIAL_GPU_VERTEX,SPATIAL_GPU_FRAGMENT} from "./spatialGpuModel";
type Comparison=NonNullable<ReturnType<typeof compareSpatialPixels>>;
export type SpatialGpuReport={status:"ok";cpuMs:number;setupMs:number;gpuMs:number;comparison:Comparison;hiddenComparison:Comparison;zeroComparison:Comparison;output:Uint8ClampedArray;width:number;height:number}|{status:"unavailable"|"error"};
type Session={status:"ok";setupMs:number;run:(kind:SpatialPreviewKind,intensity:number,quality:SpatialQuality)=>SpatialGpuReport;close:()=>void}|{status:"unavailable"|"error"};
// One context per explicit lab session, shared across the bounded matrix.
export function createSpatialGpuSession():Session{
 const a=spatialFixture(false,true),b=spatialFixture(true,true);
 const canvas=document.createElement("canvas");canvas.width=a.width;canvas.height=a.height;
 const start=performance.now();
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:false});
 if(!gl)return {status:"unavailable"};
 const shaders:WebGLShader[]=[],textures:WebGLTexture[]=[];
 let program:WebGLProgram|null=null,vao:WebGLVertexArrayObject|null=null,closed=false;
 const close=()=>{
  if(closed)return;closed=true;
  if(vao)gl.deleteVertexArray(vao);for(const texture of textures)gl.deleteTexture(texture);
  if(program)gl.deleteProgram(program);for(const shader of shaders)gl.deleteShader(shader);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
 };
 try{
  const compile=(type:number,source:string)=>{
   const shader=gl.createShader(type);if(!shader)throw Error("shader");shaders.push(shader);
   gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error("compile");
   return shader;
  };
  program=gl.createProgram();if(!program)throw Error("program");
  gl.attachShader(program,compile(gl.VERTEX_SHADER,SPATIAL_GPU_VERTEX));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,SPATIAL_GPU_FRAGMENT));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("link");
  gl.useProgram(program);vao=gl.createVertexArray();if(!vao)throw Error("vao");gl.bindVertexArray(vao);
  gl.disable(gl.DITHER);gl.disable(gl.BLEND);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.viewport(0,0,a.width,a.height);
  const texture=(unit:number,format:number,internal:number,bytes:Uint8Array|Uint8ClampedArray)=>{
   const tex=gl.createTexture();if(!tex)throw Error("texture");textures.push(tex);
   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,internal,a.width,a.height,0,format,gl.UNSIGNED_BYTE,bytes);
   return tex;
  };
  texture(1,gl.RED,gl.R8,Uint8Array.from(a.mask,v=>v===1?255:0));
  const source=texture(0,gl.RGBA,gl.RGBA8,a.source);
  const loc=(name:string)=>gl.getUniformLocation(program!,name);
  gl.uniform1i(loc("sourceTex"),0);gl.uniform1i(loc("maskTex"),1);
  const setupMs=performance.now()-start;
  const upload=(bytes:Uint8ClampedArray)=>{
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,source);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,a.width,a.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  };
  const draw=()=>{
   const bytes=new Uint8Array(a.width*a.height*4);
   gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,a.width,a.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("draw");
   return new Uint8ClampedArray(bytes);
  };
  return {status:"ok",setupMs,close,run(kind,intensity,quality){
   if(closed||gl.isContextLost())return {status:"error"};
   try{
    const p=spatialGpuParameters(kind,intensity,quality),start=performance.now();
    const cpu=sampleSpatialFixture(a.source,a.mask,a.width,a.height,kind,intensity,quality),cpuMs=performance.now()-start;
    const zero=sampleSpatialFixture(a.source,a.mask,a.width,a.height,kind,0,quality);
    if(!cpu||!zero)return {status:"error"};
    gl.uniform1i(loc("mode"),p.mode);gl.uniform1i(loc("budget"),p.budget);
    gl.uniform1f(loc("strength"),p.strength);gl.uniform1f(loc("radius"),p.radius);gl.uniform1f(loc("blurRadius"),p.blur);gl.uniform1f(loc("chromatic"),p.chromatic);
    upload(a.source);
    const gpuStart=performance.now(),output=draw(),gpuMs=performance.now()-gpuStart;
    upload(b.source);const other=draw();
    // Independent identity check, including the constant concealed pixels.
    upload(a.source);gl.uniform1f(loc("strength"),0);const identity=draw();
    const comparison=compareSpatialPixels(cpu.output,output),hiddenComparison=compareSpatialPixels(output,other),zeroComparison=compareSpatialPixels(zero.output,identity);
    if(!comparison||!hiddenComparison||!zeroComparison)return {status:"error"};
    return {status:"ok",cpuMs,setupMs,gpuMs,comparison,hiddenComparison,zeroComparison,output,width:a.width,height:a.height};
   }catch{return {status:"error"};}
  }};
 }catch{close();return {status:"error"};}
}
export function runSpatialGpuLab(kind:SpatialPreviewKind,intensity:number,quality:SpatialQuality):SpatialGpuReport{
 const session=createSpatialGpuSession();
 if(session.status!=="ok")return {status:session.status};
 try{return session.run(kind,intensity,quality);}finally{session.close();}
}
