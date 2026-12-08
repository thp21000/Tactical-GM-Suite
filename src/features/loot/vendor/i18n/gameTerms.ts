import {coinOptions} from "../../../../core/currency/coins";
import type { Language } from "./index";
import type { GameSystem, LootCurrency } from "../types";
import {translate} from "../../../../i18n/translate";
const keys={
  "category": [
    "Arme",
    "Armes",
    "Armure",
    "Armures",
    "Consommable",
    "Contenant",
    "Equipement",
    "Équipement d'aventurier",
    "Outils",
    "Montures et véhicules",
    "Marchandises",
    "Objets magiques",
    "Poisons",
    "Herbes",
    "Trésor",
    "Autre"
  ],
  "rarity": [
    "Aucun",
    "None",
    "Courant",
    "Peu courant",
    "Rare",
    "Très rare",
    "Légendaire",
    "Artéfact",
    "Unique",
    "Artifact"
  ],
  "type": [
    "Aucun",
    "Anneau",
    "Arme",
    "Armure",
    "Baguette",
    "Bâton",
    "Objets merveilleux",
    "Parchemin",
    "Potion",
    "Sceptre",
    "Plante",
    "Venin",
    "Toxine",
    "Mixture",
    "Altérant",
    "Antipoison",
    "Curatif",
    "Dopant",
    "Fortifiant"
  ],
  "currency": [
    "pc",
    "pa",
    "pe",
    "po",
    "pp"
  ]
} as const;
const canonicalize=(term:string)=>term.trim().normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function fromMap(value:string,language:Language,kind:keyof typeof keys):string {
 const normalized=value.trim();
 const canonical=canonicalize(normalized);
 const key=keys[kind].find(source=>canonicalize(source)===canonical);
 return key===undefined?normalized:translate(language,"lootAddon.terms."+kind+"."+key);
}
export function tCategory(value:string,language:Language){return fromMap(value,language,"category");}
export function tRarity(value:string,language:Language){return fromMap(value,language,"rarity");}
export function tType(value:string,language:Language){return fromMap(value,language,"type");}
export function tCurrency(value:LootCurrency,language:Language){return fromMap(value,language,"currency");}
export function getCurrencyOptions(system:GameSystem):LootCurrency[]{return coinOptions(system);}
