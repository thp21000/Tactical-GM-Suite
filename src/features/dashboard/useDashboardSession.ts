import {useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import type {ObrReadyState} from "../../core/obr/obrReady";
type Session={sceneReady:boolean|null;role:"GM"|"PLAYER"|null;error:boolean};
const empty:Session={sceneReady:null,role:null,error:false};
export function useDashboardSession(obr:ObrReadyState):Session{
  const [session,setSession]=useState<Session>(empty);
  useEffect(()=>{
    setSession(empty);
    if(!obr.isReady)return;
    let active=true,sceneRevision=0,playerRevision=0;
    const offScene=OBR.scene.onReadyChange(sceneReady=>{sceneRevision++;if(active)setSession(s=>({...s,sceneReady}));});
    const offPlayer=OBR.player.onChange(player=>{playerRevision++;if(active)setSession(s=>({...s,role:player.role}));});
    const sceneStart=sceneRevision,playerStart=playerRevision;
    void OBR.scene.isReady().then(sceneReady=>{if(active&&sceneRevision===sceneStart)setSession(s=>({...s,sceneReady}));}).catch(()=>{if(active)setSession(s=>({...s,error:true}));});
    void OBR.player.getRole().then(role=>{if(active&&playerRevision===playerStart)setSession(s=>({...s,role}));}).catch(()=>{if(active)setSession(s=>({...s,error:true}));});
    return()=>{active=false;offScene();offPlayer();};
  },[obr.isReady]);
  return obr.isReady?session:empty;
}
