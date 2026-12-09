import {useEffect,useState} from "react";
import {useAppPreferences} from "../../core/preferences/AppPreferencesProvider";
import {MODULE_IDS} from "../../core/constants/ids";
import {decodeArrival} from "./tavernMediaModel";
import {TavernArrivalVisual} from "./TavernArrivalVisual";
export default function TavernPresentation(){
 const {moduleStates}=useAppPreferences();
 const [command]=useState(()=>decodeArrival(window.location.hash));
 const [elapsed]=useState(()=>command?Math.max(0,Date.now()-command.at):0),[expired,setExpired]=useState(false);
 useEffect(()=>{if(!command)return;const timer=setTimeout(()=>setExpired(true),Math.max(0,command.at+command.appearance.duration*1000-Date.now()));return()=>clearTimeout(timer);},[command]);
 return command&&!expired&&moduleStates[MODULE_IDS.TAVERN]?<TavernArrivalVisual name={command.name} subtitle={command.subtitle} appearance={command.appearance} standing={command.standing} elapsed={elapsed}/>:null;
}
