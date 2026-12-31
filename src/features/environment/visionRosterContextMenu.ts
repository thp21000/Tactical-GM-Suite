import OBR from "@owlbear-rodeo/sdk";

// Retire the standalone action from older versions.
export function setupVisionRosterContextMenu(){
 if(OBR.isAvailable)OBR.onReady(()=>{void OBR.contextMenu.remove("fr.quentin.tactical-gm-suite/vision/register").catch(()=>undefined);});
}
