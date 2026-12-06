import {createContext,useContext,type ReactNode} from "react";
import {fallbackTgmTheme} from "../../core/theme/obrTheme";
import {useObrReady} from "../hooks/useObrReady";
import {useObrTheme} from "../hooks/useObrTheme";

const ThemeContext=createContext(fallbackTgmTheme);
// One theme subscription per mounted UI iframe, including standalone modals.
export function ThemeProvider({children}:{children:ReactNode}){
 const obr=useObrReady();
 const theme=useObrTheme(obr);
 return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}
export const useTgmTheme=()=>useContext(ThemeContext);
