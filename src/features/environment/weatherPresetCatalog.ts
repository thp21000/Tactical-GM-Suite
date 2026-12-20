import {parseWeatherRecord,type WeatherScene,type WeatherKind} from "./weatherSceneModel.ts";
import type {EffectSettings} from "./weatherEffectSettings.ts";
export const WEATHER_PRESET_CATEGORIES=["precipitation","cold","air","particles","sky"] as const;
export type WeatherPresetCategory=typeof WEATHER_PRESET_CATEGORIES[number];
export type WeatherPreset={id:string;category:WeatherPresetCategory;art:WeatherKind;effects:Partial<Record<WeatherKind,EffectSettings>>};
// Profiles are authoring conveniences, not new persisted effect kinds.
// Every effect is rendered by the existing weather pipeline.
export const WEATHER_PRESETS:readonly WeatherPreset[]=[
  {
    "id": "drizzle",
    "category": "precipitation",
    "art": "rain",
    "effects": {
      "rain": {
        "intensity": 20,
        "scale": 45,
        "speed": 60,
        "opacity": 50,
        "options": {
          "splashes": 10,
          "lightning": 0,
          "veil": 10
        }
      }
    }
  },
  {
    "id": "downpour",
    "category": "precipitation",
    "art": "rain",
    "effects": {
      "rain": {
        "intensity": 95,
        "scale": 115,
        "speed": 155,
        "opacity": 90,
        "options": {
          "splashes": 85,
          "lightning": 0,
          "veil": 65
        }
      },
      "clouds": {
        "intensity": 75,
        "opacity": 65
      }
    }
  },
  {
    "id": "thunderstorm",
    "category": "precipitation",
    "art": "rain",
    "effects": {
      "rain": {
        "intensity": 75,
        "speed": 130,
        "options": {
          "lightning": 45,
          "splashes": 60
        }
      },
      "clouds": {
        "intensity": 85,
        "opacity": 75
      },
      "wind": {
        "intensity": 60,
        "gusts": 75
      }
    }
  },
  {
    "id": "severeStorm",
    "category": "precipitation",
    "art": "rain",
    "effects": {
      "rain": {
        "intensity": 100,
        "speed": 180,
        "options": {
          "lightning": 90,
          "splashes": 90,
          "veil": 75
        }
      },
      "hail": {
        "intensity": 65,
        "speed": 150,
        "options": {
          "lightning": 0
        }
      },
      "wind": {
        "intensity": 95,
        "gusts": 100,
        "turbulence": 85
      }
    }
  },
  {
    "id": "dryStorm",
    "category": "precipitation",
    "art": "lightning",
    "effects": {
      "lightning": {
        "intensity": 85,
        "opacity": 90
      },
      "clouds": {
        "intensity": 85,
        "opacity": 75
      },
      "wind": {
        "intensity": 65,
        "gusts": 80
      }
    }
  },
  {
    "id": "lightSnow",
    "category": "cold",
    "art": "snow",
    "effects": {
      "snow": {
        "intensity": 25,
        "scale": 75,
        "speed": 65,
        "options": {
          "nearFlakes": 20
        }
      }
    }
  },
  {
    "id": "heavySnow",
    "category": "cold",
    "art": "snow",
    "effects": {
      "snow": {
        "intensity": 90,
        "scale": 125,
        "speed": 100,
        "options": {
          "nearFlakes": 70
        }
      },
      "clouds": {
        "intensity": 70,
        "opacity": 60
      }
    }
  },
  {
    "id": "blizzard",
    "category": "cold",
    "art": "snow",
    "effects": {
      "snow": {
        "intensity": 100,
        "direction": 110,
        "speed": 190,
        "turbulence": 85,
        "options": {
          "nearFlakes": 90
        }
      },
      "wind": {
        "intensity": 95,
        "direction": 90,
        "gusts": 100
      },
      "fog": {
        "intensity": 70,
        "opacity": 70
      }
    }
  },
  {
    "id": "hailstorm",
    "category": "cold",
    "art": "hail",
    "effects": {
      "hail": {
        "intensity": 90,
        "scale": 130,
        "speed": 140,
        "options": {
          "lightning": 0
        }
      },
      "clouds": {
        "intensity": 70,
        "opacity": 65
      }
    }
  },
  {
    "id": "lightMist",
    "category": "air",
    "art": "fog",
    "effects": {
      "fog": {
        "intensity": 25,
        "opacity": 35,
        "speed": 50,
        "options": {
          "wisps": 35
        }
      }
    }
  },
  {
    "id": "denseFog",
    "category": "air",
    "art": "fog",
    "effects": {
      "fog": {
        "intensity": 100,
        "opacity": 90,
        "scale": 150,
        "speed": 50,
        "patches": 50,
        "options": {
          "wisps": 30
        }
      }
    }
  },
  {
    "id": "breeze",
    "category": "air",
    "art": "wind",
    "effects": {
      "wind": {
        "intensity": 25,
        "speed": 65,
        "gusts": 20,
        "options": {
          "debris": 10
        }
      }
    }
  },
  {
    "id": "gale",
    "category": "air",
    "art": "wind",
    "effects": {
      "wind": {
        "intensity": 95,
        "speed": 180,
        "gusts": 95,
        "turbulence": 80,
        "options": {
          "debris": 65
        }
      }
    }
  },
  {
    "id": "overcast",
    "category": "air",
    "art": "clouds",
    "effects": {
      "clouds": {
        "intensity": 95,
        "opacity": 80,
        "speed": 55,
        "scale": 150
      }
    }
  },
  {
    "id": "sandstorm",
    "category": "particles",
    "art": "sand",
    "effects": {
      "sand": {
        "intensity": 100,
        "opacity": 85,
        "speed": 165,
        "options": {
          "whirls": 80
        }
      },
      "wind": {
        "intensity": 85,
        "gusts": 95
      }
    }
  },
  {
    "id": "ashfall",
    "category": "particles",
    "art": "embers",
    "effects": {
      "embers": {
        "intensity": 75,
        "color": "#93949a",
        "speed": 65,
        "direction": 180,
        "options": {
          "crackle": 0,
          "glow": 0
        }
      },
      "fog": {
        "intensity": 45,
        "color": "#74747a",
        "opacity": 45
      }
    }
  },
  {
    "id": "petals",
    "category": "particles",
    "art": "leaves",
    "effects": {
      "leaves": {
        "intensity": 55,
        "shape": "petal",
        "speed": 65,
        "scale": 90,
        "gusts": 35
      }
    }
  },
  {
    "id": "confetti",
    "category": "particles",
    "art": "leaves",
    "effects": {
      "leaves": {
        "intensity": 85,
        "shape": "confetti",
        "speed": 90,
        "scale": 100,
        "gusts": 45
      }
    }
  },
  {
    "id": "sunbeams",
    "category": "sky",
    "art": "sunrays",
    "effects": {
      "sunrays": {
        "intensity": 80,
        "opacity": 75,
        "options": {
          "motes": 65
        }
      },
      "clouds": {
        "intensity": 35,
        "opacity": 30
      }
    }
  },
  {
    "id": "starfall",
    "category": "sky",
    "art": "stars",
    "effects": {
      "stars": {
        "intensity": 80,
        "options": {
          "deepSpace": 60,
          "shootingStars": 90,
          "nebula": 10
        }
      }
    }
  },
  {
    "id": "nebula",
    "category": "sky",
    "art": "stars",
    "effects": {
      "stars": {
        "intensity": 85,
        "color": "#c0b9ff",
        "options": {
          "deepSpace": 85,
          "nebula": 90,
          "shootingStars": 10
        }
      }
    }
  }
];
export function weatherPresetDraft(id:string,base:WeatherScene):WeatherScene|null{
 const preset=WEATHER_PRESETS.find(p=>p.id===id);if(!preset||base.auto)return null;
 const kinds=Object.keys(preset.effects) as WeatherKind[];
 return parseWeatherRecord({v:1,kinds,intensity:50,effects:preset.effects,...(base.style?{style:base.style}:{})});
}
