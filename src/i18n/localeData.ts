// Development uses the source JSON imports so Vite tracks locale edits.
import fr from "./locales/fr.json";
import en from "./locales/en.json";
import {packLocales} from "./localePack";
export default packLocales(fr, en);
