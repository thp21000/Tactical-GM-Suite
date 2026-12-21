// Explicitly approved raster illustrations only. No raw Item, target ID,
// label, attachment, SVG, video, token metadata or executable image source.
export type DetectionArt={url:string;mime:"image/png"|"image/jpeg"|"image/webp";width:number;height:number;dpi:number;offsetX:number;offsetY:number;scaleX:number;scaleY:number;rotation:number};
export function parseDetectionArt(raw:unknown):DetectionArt|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const x=raw as Record<string,unknown>,keys=["url","mime","width","height","dpi","offsetX","offsetY","scaleX","scaleY","rotation"];
 if(Object.keys(x).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(x,k)))return null;
 if(typeof x.url!=="string"||x.url.length>2048||!x.url.startsWith("https://")||/[\u0000-\u0020\u007f]/.test(x.url))return null;
 try{const u=new URL(x.url);if(u.protocol!=="https:"||u.username||u.password||u.hash||u.port||!/[a-z]\.[a-z]/i.test(u.hostname)||/^\d|\.(local|localhost|internal|test|invalid)$/i.test(u.hostname))return null;}catch{return null;}
 if(x.mime!=="image/png"&&x.mime!=="image/jpeg"&&x.mime!=="image/webp")return null;
 const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max;
 if(!bounded(x.width,1,8192)||!bounded(x.height,1,8192)||!bounded(x.dpi,1,8192)||!bounded(x.offsetX,-8192,8192)||!bounded(x.offsetY,-8192,8192)||!bounded(x.scaleX,-16,16)||!bounded(x.scaleY,-16,16)||Math.abs(x.scaleX)<.01||Math.abs(x.scaleY)<.01||!bounded(x.rotation,-3600,3600))return null;
 if(Math.max(x.width*Math.abs(x.scaleX),x.height*Math.abs(x.scaleY))/x.dpi>16)return null;
 return {url:x.url,mime:x.mime,width:x.width,height:x.height,dpi:x.dpi,offsetX:x.offsetX,offsetY:x.offsetY,scaleX:x.scaleX,scaleY:x.scaleY,rotation:x.rotation};
}
