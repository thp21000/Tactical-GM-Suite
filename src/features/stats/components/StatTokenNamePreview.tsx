import {useI18n} from "../../../i18n";
import {useEffect,useState} from "react";
import {THEME_NAME_FONTS,type TokenNameSettings} from "../services/statTokenNameSettings";
import {loadThemeNameFont,makeNameOutline,outlineSvgPath,NAME_BACKGROUND_COLOR,NAME_BACKGROUND_OPACITY,nameBoxDimensions,type NameFont} from "../services/statTokenNameOutline";

export function StatTokenNamePreview({settings}:{settings:TokenNameSettings}) {
  const {t}=useI18n();
  const [loaded,setLoaded]=useState<{font:string;data:NameFont|null}|null>(null);
  const font=settings.tokenNameFont,size=settings.tokenNameSize;
  const themed=THEME_NAME_FONTS.some(entry=>entry.font===font);
  useEffect(()=>{
    let active=true;
    if(themed)void loadThemeNameFont(font).then(data=>{if(active)setLoaded({font,data});});
    return ()=>{active=false;};
  },[font,themed]);
  const data=loaded?.font===font?loaded.data:null;
  const sample=t("ui.nom.du.token");
  const outline=data?makeNameOutline(sample,data,size):null;
  return <div className="stat-name-preview">
    {outline?(()=>{
      const box=nameBoxDimensions(outline.width,outline.height,size,settings.tokenNameBackground);
      return <svg role="img" aria-label={sample} viewBox={`0 0 ${box.width} ${box.height}`} style={{width:box.width,maxWidth:"100%",height:"auto"}}>
        {settings.tokenNameBackground?<rect width={box.width} height={box.height} rx={2} fill={NAME_BACKGROUND_COLOR} opacity={NAME_BACKGROUND_OPACITY}/>:null}
        <path d={outlineSvgPath(outline)} transform={`translate(${box.padX} ${box.padY})`} fill="#f5efe3"/>
      </svg>;
    })():<span style={{fontFamily:themed?"Georgia":font,fontSize:size,fontWeight:700,color:"#f5efe3",background:settings.tokenNameBackground?"rgba(64,67,74,.65)":"transparent",padding:settings.tokenNameBackground?"2px 6px":0,borderRadius:2}}>{sample}</span>}
    {themed&&!outline?<small>{loaded?.font===font?t("ui.police.indisponible.georgia.en.secours"):t("ui.chargement.de.la.police")}</small>:null}
  </div>;
}
