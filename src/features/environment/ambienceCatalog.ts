import {emptyWeather,type WeatherKind,type WeatherScene} from "./weatherSceneModel.ts";
import {emptySolar} from "./solarModel.ts";
import {defaultZoneFx,type ZoneFx} from "./environmentFxModel.ts";
import {applyFluidPreset} from "./fluidPresets.ts";
import {ATMOSPHERE_PRESETS} from "./atmosphereModel.ts";
import {solarPreset} from "./solarPresets.ts";
import {COLOR_GRADE_PRESETS,defaultColorGrade} from "./colorGradeModel.ts";
import type {Ambience,AmbienceCategory,ZoneStyle} from "./ambienceModel.ts";
import type {RulesAmbient} from "./visionProfileModel.ts";
type BuiltinSpec={id:string;category:AmbienceCategory;kinds:WeatherKind[];intensity:number;minute:number;indoor?:boolean;ambient?:RulesAmbient;style?:Partial<ZoneFx>;zoneWeather?:ZoneStyle["weather"]};
const specs:BuiltinSpec[]=[
 {id:"forestNight",category:"forest",kinds:["fireflies","fog","stars"],intensity:35,minute:60,ambient:"dark"},
 {id:"forestDawn",category:"forest",kinds:["fog","sunrays","leaves"],intensity:35,minute:360},
 {id:"forestRain",category:"forest",kinds:["rain","wind","leaves"],intensity:60,minute:780},
 {id:"mountainSnow",category:"mountain",kinds:["snow","wind"],intensity:75,minute:660},
 {id:"mountainClear",category:"mountain",kinds:["clouds","sunrays"],intensity:25,minute:720},
 {id:"seaStorm",category:"sea",kinds:["rain","wind","clouds"],intensity:90,minute:1080,style:{fluid:"water",speed:160}},
 {id:"seaMist",category:"sea",kinds:["fog","clouds"],intensity:55,minute:420,style:{fluid:"pool"}},
 {id:"desertHeat",category:"desert",kinds:["sand","wind"],intensity:45,minute:780,style:{fluid:"heat",filter:"sepia"}},
 {id:"desertNight",category:"desert",kinds:["stars","wind"],intensity:25,minute:120},
 {id:"dungeon",category:"underground",kinds:[],intensity:0,minute:720,indoor:true,ambient:"dark",zoneWeather:"none"},
 {id:"volcano",category:"underground",kinds:["embers"],intensity:65,minute:720,indoor:true,ambient:"dark",style:{fluid:"lava",speed:80},zoneWeather:"none"},
 {id:"caveWater",category:"underground",kinds:[],intensity:0,minute:720,indoor:true,ambient:"dark",style:{fluid:"pool",filter:"frost"},zoneWeather:"none"},
 {id:"cityRain",category:"urban",kinds:["rain","clouds"],intensity:55,minute:1140},
 {id:"cityNight",category:"urban",kinds:["fog"],intensity:20,minute:1320},
 {id:"magicForest",category:"magic",kinds:["fireflies","stars","leaves"],intensity:45,minute:1260,style:{filter:"arcane"}},
 {id:"haunted",category:"magic",kinds:["fog","wind"],intensity:60,minute:0,ambient:"dark",style:{fluid:"smoke",filter:"gloom"}}
];
const legacyAmbiences:Ambience[]=specs.map(s=>({id:"builtin-"+s.id,name:s.id,category:s.category,weather:{...emptyWeather(),kinds:s.kinds,intensity:s.intensity},solar:{...emptySolar(),mode:"manual",minute:s.minute,indoor:!!s.indoor},followWeather:false,followSolar:false,ambient:s.ambient??"auto",...(s.style||s.zoneWeather?{zoneStyle:{weather:s.zoneWeather??"inherit",light:"inherit",ruleLight:"inherit",feather:8,fx:{...defaultZoneFx(),...s.style}}}:{})}));

type RichSpec={effects?:WeatherScene["effects"];id:string;category:AmbienceCategory;kinds:WeatherKind[];intensity:number;minute:number;cycle:string;grade?:string;fluid?:string;atmosphere?:string;style?:Partial<ZoneFx>;zoneWeather?:ZoneStyle["weather"];indoor?:boolean;wind?:number;direction?:number;ambient?:RulesAmbient};
const rich:RichSpec[]=[
 {id:"winterForest",category:"forest",kinds:["snow","wind"],intensity:45,minute:480,cycle:"winter",grade:"cold"},
 {id:"riverRapids",category:"forest",kinds:["rain","wind"],intensity:55,minute:780,cycle:"temperate",fluid:"rapids",style:{weatherResponse:80},wind:45,direction:90},
 {id:"marshMist",category:"forest",kinds:["fog","fireflies"],intensity:55,minute:390,cycle:"gloom",fluid:"swamp",atmosphere:"haunted",style:{weatherResponse:35}},
 {id:"alpineFalls",category:"mountain",kinds:["clouds","sunrays"],intensity:30,minute:660,cycle:"summer",fluid:"falls"},
 {id:"frozenLake",category:"mountain",kinds:["snow","wind"],intensity:40,minute:540,cycle:"winter",grade:"cold",fluid:"stillLake",style:{speed:0,filter:"frost"}},
 {id:"oceanTempest",category:"sea",kinds:["rain","wind","clouds"],intensity:85,minute:1020,cycle:"gloom",fluid:"sea",style:{weatherResponse:100},wind:100,direction:90},
 {id:"desertOasis",category:"desert",kinds:["sunrays","wind"],intensity:25,minute:780,cycle:"desert",fluid:"clearStream",atmosphere:"desert",grade:"warm"},
 {id:"volcanicForge",category:"underground",kinds:["embers"],intensity:65,minute:720,cycle:"gloom",indoor:true,fluid:"molten",atmosphere:"forge",zoneWeather:"none",ambient:"dark"},
 {id:"toxicCavern",category:"underground",kinds:[],intensity:0,minute:720,cycle:"gloom",indoor:true,fluid:"toxicPool",atmosphere:"toxic",zoneWeather:"none",ambient:"dark"},
 {id:"cityFestival",category:"urban",kinds:["leaves","sunrays"],intensity:25,minute:960,cycle:"summer",grade:"warm"},
 {id:"arcaneSanctuary",category:"magic",kinds:["fireflies","stars"],intensity:35,minute:1320,cycle:"enchanted",fluid:"arcanePool",atmosphere:"enchanted",grade:"dream"},
 {id:"spectralRuins",category:"magic",kinds:["fog","wind"],intensity:45,minute:60,cycle:"gloom",atmosphere:"haunted",grade:"cold",style:{filter:"gloom"},ambient:"dark"},
 {"id":"springGlade","category":"forest","kinds":["leaves","sunrays"],"intensity":30,"minute":720,"cycle":"temperate","grade":"warm","effects":{"leaves":{"shape":"petal","intensity":35,"speed":55},"sunrays":{"intensity":30,"opacity":50}}},
 {"id":"humidJungle","category":"forest","kinds":["rain","fog","leaves"],"intensity":60,"minute":720,"cycle":"temperate","fluid":"clearStream","style":{"weatherResponse":60},"effects":{"rain":{"intensity":70,"options":{"splashes":65}},"fog":{"intensity":45,"opacity":50},"leaves":{"intensity":20}}},
 {"id":"windyPass","category":"mountain","kinds":["wind","snow","clouds"],"intensity":65,"minute":720,"cycle":"winter","grade":"cold","wind":80,"direction":90,"effects":{"wind":{"intensity":85,"gusts":90},"snow":{"intensity":30},"clouds":{"intensity":50}}},
 {"id":"calmCoast","category":"sea","kinds":["clouds","sunrays","wind"],"intensity":20,"minute":720,"cycle":"summer","grade":"warm","fluid":"sea","style":{"speed":30,"surface":{"scale":180,"waves":25,"foam":15},"weatherResponse":25},"effects":{"wind":{"intensity":15},"clouds":{"intensity":25},"sunrays":{"intensity":20}}},
 {"id":"dryDesertStorm","category":"desert","kinds":["lightning","sand","heat"],"intensity":60,"minute":720,"cycle":"desert","grade":"warm","wind":80,"direction":90,"effects":{"lightning":{"intensity":65,"opacity":60},"sand":{"intensity":75,"speed":150},"heat":{"intensity":30,"opacity":60}}},
 {"id":"iceCave","category":"underground","kinds":[],"intensity":0,"minute":720,"cycle":"winter","grade":"cold","indoor":true,"ambient":"dim","zoneWeather":"none","style":{"filter":"frost"}},
 {"id":"industrialHaze","category":"urban","kinds":["fog","embers"],"intensity":45,"minute":720,"cycle":"gloom","grade":"cinematic","style":{"fluid":"smoke","speed":45},"effects":{"fog":{"intensity":60,"color":"#777b80","opacity":55},"embers":{"intensity":20,"color":"#ffad68"}}},
 {"id":"confinedPassage","category":"underground","kinds":[],"intensity":0,"minute":720,"cycle":"gloom","grade":"cinematic","indoor":true,"ambient":"dim","zoneWeather":"none","style":{"filter":"gloom","intensity":25}},
 {"id":"energyAnomaly","category":"magic","kinds":["fireflies","stars"],"intensity":50,"minute":720,"cycle":"enchanted","grade":"dream","atmosphere":"rift","effects":{"fireflies":{"intensity":60,"color":"#a6f4ff"},"stars":{"intensity":35,"color":"#c0b9ff","options":{"nebula":45}}}}
];
function buildRich(s:RichSpec):Ambience{
 const cycle=solarPreset(s.cycle);if(!cycle)throw Error("invalid solar preset "+s.cycle);
 const colorGrade=COLOR_GRADE_PRESETS.find(p=>p.id===s.grade)?.grade;
 const atmosphere=ATMOSPHERE_PRESETS.find(p=>p.id===s.atmosphere)?.atmosphere;
 const fluid=s.fluid?applyFluidPreset(undefined,s.fluid):undefined;
 if(s.fluid&&!fluid||s.atmosphere&&!atmosphere||s.grade&&!colorGrade)throw Error("invalid ambience reference "+s.id);
 const weather:WeatherScene={...emptyWeather(),kinds:s.kinds,intensity:s.intensity,...(s.effects?{effects:s.effects}:{}),...(s.wind!==undefined?{wind:s.wind}:{}),...(s.direction!==undefined?{direction:s.direction}:{})};
 return {id:"builtin-"+s.id,name:s.id,category:s.category,weather,solar:{...emptySolar(),mode:"manual",minute:s.minute,indoor:!!s.indoor,cycles:[{cycle}],...(colorGrade?{colorGrade:{...colorGrade}}:{})},followWeather:false,followSolar:false,ambient:s.ambient??"auto",
 ...(fluid||atmosphere||s.style||s.zoneWeather?{zoneStyle:{weather:s.zoneWeather??"inherit",light:"inherit",ruleLight:"inherit",feather:8,fx:{...defaultZoneFx(),...fluid,...s.style,...(atmosphere?{atmosphere:{...atmosphere}}:{})}}}:{})};
}
const visualTuning:Record<string,NonNullable<WeatherScene["effects"]>>={
  "forestNight": {
    "fireflies": {
      "intensity": 55,
      "options": {
        "glow": 85
      }
    },
    "fog": {
      "intensity": 22,
      "opacity": 40
    },
    "stars": {
      "intensity": 30,
      "options": {
        "deepSpace": 0,
        "nebula": 0,
        "shootingStars": 0
      }
    }
  },
  "forestDawn": {
    "fog": {
      "intensity": 35,
      "opacity": 45
    },
    "sunrays": {
      "intensity": 75,
      "opacity": 90,
      "options": {
        "motes": 65
      }
    },
    "leaves": {
      "intensity": 20
    }
  },
  "forestRain": {},
  "mountainSnow": {
    "snow": {
      "intensity": 80,
      "options": {
        "nearFlakes": 60
      }
    },
    "wind": {
      "intensity": 55,
      "gusts": 65
    }
  },
  "mountainClear": {
    "clouds": {
      "intensity": 25,
      "opacity": 30
    },
    "sunrays": {
      "intensity": 70,
      "opacity": 85
    }
  },
  "seaStorm": {
    "rain": {
      "intensity": 95,
      "direction": 145,
      "options": {
        "splashes": 70,
        "veil": 45,
        "lightning": 0
      }
    },
    "wind": {
      "intensity": 95,
      "gusts": 90
    },
    "clouds": {
      "intensity": 85,
      "opacity": 70
    },
    "lightning": {
      "intensity": 80
    }
  },
  "seaMist": {
    "fog": {
      "intensity": 72,
      "opacity": 70,
      "speed": 40
    },
    "clouds": {
      "intensity": 55,
      "opacity": 40
    }
  },
  "desertHeat": {
    "sand": {
      "intensity": 30,
      "opacity": 55
    },
    "wind": {
      "intensity": 35
    },
    "heat": {
      "intensity": 75,
      "opacity": 90
    }
  },
  "desertNight": {
    "stars": {
      "intensity": 50,
      "options": {
        "deepSpace": 0,
        "nebula": 0,
        "shootingStars": 15
      }
    },
    "wind": {
      "intensity": 15
    }
  },
  "dungeon": {},
  "volcano": {
    "embers": {
      "intensity": 80,
      "options": {
        "glow": 90,
        "crackle": 25
      }
    },
    "heat": {
      "intensity": 65
    }
  },
  "caveWater": {},
  "cityRain": {
    "rain": {
      "intensity": 65,
      "options": {
        "splashes": 65,
        "veil": 18
      }
    },
    "clouds": {
      "intensity": 55,
      "opacity": 55
    }
  },
  "cityNight": {
    "fog": {
      "intensity": 35,
      "opacity": 40
    }
  },
  "magicForest": {
    "fireflies": {
      "intensity": 70,
      "options": {
        "glow": 90
      }
    },
    "stars": {
      "intensity": 40,
      "options": {
        "deepSpace": 0,
        "nebula": 10,
        "shootingStars": 5
      }
    },
    "leaves": {
      "intensity": 25
    }
  },
  "haunted": {
    "fog": {
      "intensity": 70,
      "opacity": 65
    },
    "wind": {
      "intensity": 25
    }
  },
  "winterForest": {
    "snow": {
      "intensity": 55,
      "options": {
        "nearFlakes": 45
      }
    },
    "wind": {
      "intensity": 28
    }
  },
  "riverRapids": {
    "rain": {
      "intensity": 62,
      "options": {
        "splashes": 55
      }
    },
    "wind": {
      "intensity": 48
    }
  },
  "marshMist": {
    "fog": {
      "intensity": 65,
      "opacity": 60
    },
    "fireflies": {
      "intensity": 50,
      "options": {
        "glow": 80
      }
    }
  },
  "alpineFalls": {
    "clouds": {
      "intensity": 30,
      "opacity": 35
    },
    "sunrays": {
      "intensity": 70,
      "opacity": 90
    }
  },
  "frozenLake": {
    "snow": {
      "intensity": 45,
      "options": {
        "nearFlakes": 35
      }
    },
    "wind": {
      "intensity": 25
    }
  },
  "oceanTempest": {
    "rain": {
      "intensity": 95,
      "direction": 135,
      "options": {
        "lightning": 0,
        "splashes": 85,
        "veil": 55
      }
    },
    "wind": {
      "intensity": 100,
      "gusts": 100
    },
    "clouds": {
      "intensity": 95,
      "opacity": 75
    },
    "lightning": {
      "intensity": 90
    }
  },
  "desertOasis": {
    "sunrays": {
      "intensity": 65,
      "opacity": 85
    },
    "wind": {
      "intensity": 20
    },
    "heat": {
      "intensity": 35,
      "opacity": 65
    }
  },
  "volcanicForge": {
    "embers": {
      "intensity": 80,
      "options": {
        "glow": 95,
        "crackle": 20
      }
    },
    "heat": {
      "intensity": 60
    }
  },
  "toxicCavern": {},
  "cityFestival": {
    "leaves": {
      "shape": "confetti",
      "intensity": 70
    },
    "sunrays": {
      "intensity": 55,
      "opacity": 75
    }
  },
  "arcaneSanctuary": {
    "fireflies": {
      "intensity": 75,
      "color": "#c4b5ff",
      "options": {
        "glow": 100
      }
    },
    "stars": {
      "intensity": 48,
      "options": {
        "deepSpace": 0,
        "nebula": 20,
        "shootingStars": 10
      }
    }
  },
  "spectralRuins": {
    "fog": {
      "intensity": 65,
      "opacity": 60
    },
    "wind": {
      "intensity": 30
    }
  },
  "springGlade": {
    "leaves": {
      "intensity": 42
    },
    "sunrays": {
      "intensity": 70,
      "opacity": 90,
      "options": {
        "motes": 65
      }
    }
  },
  "humidJungle": {
    "rain": {
      "intensity": 78,
      "options": {
        "splashes": 75
      }
    },
    "fog": {
      "intensity": 48,
      "opacity": 48
    },
    "leaves": {
      "intensity": 28
    }
  },
  "windyPass": {
    "wind": {
      "intensity": 90,
      "opacity": 95
    },
    "snow": {
      "intensity": 38
    },
    "clouds": {
      "intensity": 55,
      "opacity": 48
    }
  },
  "calmCoast": {
    "wind": {
      "intensity": 18
    },
    "clouds": {
      "intensity": 20,
      "opacity": 25
    },
    "sunrays": {
      "intensity": 60,
      "opacity": 80
    }
  },
  "dryDesertStorm": {
    "lightning": {
      "intensity": 95,
      "opacity": 100
    },
    "sand": {
      "intensity": 80,
      "opacity": 85
    },
    "heat": {
      "intensity": 45,
      "opacity": 75
    }
  },
  "iceCave": {},
  "industrialHaze": {
    "fog": {
      "intensity": 68,
      "opacity": 65
    },
    "embers": {
      "intensity": 28,
      "options": {
        "glow": 55,
        "crackle": 0
      }
    }
  },
  "confinedPassage": {},
  "energyAnomaly": {
    "fireflies": {
      "intensity": 78,
      "options": {
        "glow": 100
      }
    },
    "stars": {
      "intensity": 55,
      "options": {
        "deepSpace": 0,
        "nebula": 50,
        "shootingStars": 5
      }
    }
  }
};
function tuneAmbience(p:Ambience):Ambience{
 const changes=visualTuning[p.name];if(!changes)throw Error("Missing ambience tuning "+p.name);
 const kinds=[...new Set([...p.weather.kinds,...Object.keys(changes) as WeatherKind[]])];
 const effects={...p.weather.effects};
 for(const kind of kinds){const patch=changes[kind];if(!patch)continue;const old=effects[kind];effects[kind]={...old,...patch,...(old?.options||patch.options?{options:{...old?.options,...patch.options}}:{})};}
 const grades:Record<string,{brightness:number;tint:string;strength:number}>={forestNight:{brightness:63,tint:"#b4ceff",strength:32},forestDawn:{brightness:108,tint:"#ffe2b5",strength:30},desertNight:{brightness:65,tint:"#c5d5ff",strength:25},dungeon:{brightness:48,tint:"#d3d8e3",strength:15},caveWater:{brightness:65,tint:"#a8d7f0",strength:35},cityNight:{brightness:70,tint:"#c5d7ff",strength:25},haunted:{brightness:73,tint:"#b8c5ce",strength:30},volcano:{brightness:78,tint:"#ffbd87",strength:35}};
 const grade=grades[p.name];
 return {...p,...(grade?{solar:{...p.solar,colorGrade:{...defaultColorGrade(),...grade}}}:{}),weather:{...p.weather,kinds,intensity:p.name==="forestRain"?70:p.weather.intensity,...(Object.keys(effects).length?{effects}:{})}};
}
export const BUILTIN_AMBIENCES:Ambience[]=[...legacyAmbiences,...rich.map(buildRich)].map(tuneAmbience);
