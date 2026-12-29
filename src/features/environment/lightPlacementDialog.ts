import OBR from "@owlbear-rodeo/sdk";
import {LIGHT_PICKER_ID} from "./lightPlacementModel";
export function openLightPlacementCatalog(room:string){
 const url=new URL("index.html",window.location.href);
 url.searchParams.set("view","light-placement");url.searchParams.set("room",room);
 return OBR.modal.open({id:LIGHT_PICKER_ID,url:url.href,width:520,height:610});
}
