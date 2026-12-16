export const zoneToolKey=(room:string)=>"fr.quentin.tactical-gm-suite/environment/zoneTool/"+room;
export type ZoneToolSettings={target:string;erase:boolean;radius:number};
export const defaultZoneTool=():ZoneToolSettings=>({target:"",erase:false,radius:.5});
export function parseZoneTool(raw:unknown):ZoneToolSettings{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return defaultZoneTool();
 const x=raw as Record<string,unknown>;
 return {target:typeof x.target==="string"&&x.target.length<=64?x.target:"",erase:x.erase===true,radius:typeof x.radius==="number"&&Number.isFinite(x.radius)?Math.min(4,Math.max(.1,x.radius)):.5};
}
export function readZoneTool(room:string){try{return parseZoneTool(JSON.parse(localStorage.getItem(zoneToolKey(room))??"null"));}catch{return defaultZoneTool();}}
export function writeZoneTool(room:string,value:ZoneToolSettings){localStorage.setItem(zoneToolKey(room),JSON.stringify(parseZoneTool(value)));}
