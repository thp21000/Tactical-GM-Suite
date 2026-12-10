import {lazy,Suspense,useEffect,useState} from "react";
import OBR from "@owlbear-rodeo/sdk";
import {Beer} from "lucide-react";
import type {ObrReadyState} from "../../core/obr/obrReady";
import {subscribePlayerChange} from "../../core/obr/sdkEvents";
import {useI18n} from "../../i18n";
import {PlayerTavern} from "./TavernLive";
import "../../shared/styles/coreWorkspace.css";
import "./tavern.css";
const TavernWorkspace=lazy(()=>import("./TavernWorkspace"));
export default function TavernPage({obr}:{obr:ObrReadyState}){
 const {t}=useI18n();
 const [scope,setScope]=useState<{roomId:string;gm:boolean}|null>(null);
 useEffect(()=>{
  let alive=true,revision=0;
  setScope(null);
  if(!obr.isAvailable){setScope({roomId:"local-dev",gm:true});return;}
  if(!obr.isReady)return;
  const update=(role:string)=>{if(alive)setScope({roomId:OBR.room.id,gm:role==="GM"});};
  const off=subscribePlayerChange(p=>{revision++;update(p.role);});
  const initial=revision;
  void OBR.player.getRole().then(role=>{if(initial===revision)update(role);}).catch(()=>{if(alive)setScope({roomId:"",gm:false});});
  return()=>{alive=false;off();};
 },[obr.isAvailable,obr.isReady]);
 return <div className="core-ws tavern-ws"><header className="core-ws-heading"><div><h1>{t("tavern.title")}</h1><p>{t("tavern.description")}</p></div><Beer size={23}/></header>
 {!scope?<p role="status">{t("tavern.loading")}</p>:!scope.gm?<PlayerTavern key={scope.roomId} roomId={scope.roomId}/>:<Suspense fallback={<p role="status">{t("tavern.loading")}</p>}><TavernWorkspace key={scope.roomId} roomId={scope.roomId} available={obr.isAvailable}/></Suspense>}</div>;
}
