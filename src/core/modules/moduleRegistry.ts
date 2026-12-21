import { MODULE_IDS } from "../constants/ids.ts";
import type { GmSuiteModule } from "./moduleTypes";

const modules = [
  { id: MODULE_IDS.CORE, name: "Core / Dashboard", shortName: "Core", status: "core", route: "dashboard", enabledByDefault: true, canDisable: false, order: 1, description: "Base commune de la suite, navigation, paramètres et registre de modules." },
  { id: MODULE_IDS.INITIATIVE, name: "Initiative Tracker", shortName: "Initiative", status: "available", route: "initiative", enabledByDefault: true, canDisable: true, order: 2, description: "Suivi avancé des tours, rounds, états et groupes de combat." },
  { id: MODULE_IDS.RANGE, name: "Distance / Déplacement / Portée", shortName: "Distances", status: "available", route: "range", enabledByDefault: true, canDisable: true, order: 3, description: "Affichage tactique des déplacements, portées d’attaque et zones d’effet." },
  { id: MODULE_IDS.STATS, name: "Stat Tracker", shortName: "Stats", status: "available", route: "stats", enabledByDefault: true, canDisable: true, order: 4, description: "Suivi graphique des PV, CA, états, ressources et dangers." },
  { id: MODULE_IDS.CALENDAR, name: "Calendar", shortName: "Calendar", status: "available", route: "calendar", enabledByDefault: true, canDisable: true, order: 5, description: "Calendrier, temps, événements, météo et suivi d’aventure." },
  { id: MODULE_IDS.LOOT_TABLE, name: "Loot Table", shortName: "Loot", status: "available", route: "loot", enabledByDefault: true, canDisable: true, order: 6, description: "Tables de butin, tirages, imports, exports et partage." },
  { id: MODULE_IDS.BOSS, name: "Boss", shortName: "Boss", status: "available", route: "boss", enabledByDefault: true, canDisable: true, order: 7, description: "Présentation cinématique et barre de vie des boss." },
  { id: MODULE_IDS.TAVERN, name: "Tavernes & Auberges", shortName: "Tavernes", status: "available", route: "tavern", enabledByDefault: true, canDisable: true, order: 8, description: "Établissements, cartes, chambres, services et aperçu joueur." },
  { id: MODULE_IDS.ENVIRONMENT, name: "Environment", shortName: "Environment", status: "available", route: "environment", enabledByDefault: true, canDisable: true, order: 9, description: "Météo, cycle solaire et lunaire, événements, zones et ambiances." },
  { id: MODULE_IDS.VISION, name: "Vision & Lighting", shortName: "Vision", status: "available", route: "vision", enabledByDefault: true, canDisable: true, order: 10, description: "Architecture, éclairage, perception des personnages et compatibilité des moteurs de vision." },
] satisfies GmSuiteModule[];

export const moduleRegistry: GmSuiteModule[] = [...modules].sort((a, b) => a.order - b.order);

export const getModuleById = (id: string) => moduleRegistry.find((module) => module.id === id);
