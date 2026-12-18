// Compact durable reference. Geometry is stored once in scene coordinates.
export type MapPose={id:string;position:{x:number;y:number};rotation:number;scale:{x:number;y:number}};
export type ZoneMapAnchor={pose:MapPose;owner:string;auto:boolean};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const text=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=128;
const finite=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
export function parseMapPose(x:unknown):MapPose|null{
 if(!record(x)||!text(x.id)||!record(x.position)||!record(x.scale)||!finite(x.position.x,-1000000,1000000)||!finite(x.position.y,-1000000,1000000)||!finite(x.rotation,-1000000,1000000)||!finite(x.scale.x,.000001,1000000)||!finite(x.scale.y,.000001,1000000))return null;
 return {id:x.id,position:{x:x.position.x,y:x.position.y},rotation:x.rotation,scale:{x:x.scale.x,y:x.scale.y}};
}
export function parseZoneMapAnchor(x:unknown):ZoneMapAnchor|null{
 if(!record(x)||!text(x.owner)||typeof x.auto!=="boolean")return null;
 const pose=parseMapPose(x.pose);return pose?{pose,owner:x.owner,auto:x.auto}:null;
}
