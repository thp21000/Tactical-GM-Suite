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
        "intensity": 25,
        "scale": 70,
        "speed": 60,
        "opacity": 80,
        "options": {
          "splashes": 20,
          "lightning": 0,
          "veil": 5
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
        "scale": 100,
        "speed": 155,
        "opacity": 100,
        "options": {
          "splashes": 85,
          "lightning": 0,
          "veil": 65
        },
        "direction": 165
      },
      "clouds": {
        "intensity": 75,
        "opacity": 65,
        "speed": 70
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
          "lightning": 0,
          "splashes": 60,
          "veil": 35
        },
        "direction": 155,
        "opacity": 100
      },
      "clouds": {
        "intensity": 85,
        "opacity": 70
      },
      "wind": {
        "intensity": 70,
        "gusts": 75
      },
      "lightning": {
        "intensity": 78,
        "opacity": 95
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
          "lightning": 0,
          "splashes": 90,
          "veil": 75
        },
        "direction": 140,
        "opacity": 100
      },
      "hail": {
        "intensity": 65,
        "speed": 150,
        "options": {
          "lightning": 0
        },
        "direction": 150
      },
      "wind": {
        "intensity": 95,
        "gusts": 100,
        "turbulence": 85
      },
      "clouds": {
        "intensity": 95,
        "opacity": 75
      },
      "lightning": {
        "intensity": 100,
        "opacity": 100
      }
    }
  },
  {
    "id": "dryStorm",
    "category": "precipitation",
    "art": "lightning",
    "effects": {
      "lightning": {
        "intensity": 95,
        "opacity": 100
      },
      "clouds": {
        "intensity": 85,
        "opacity": 75,
        "speed": 70
      },
      "wind": {
        "intensity": 75,
        "gusts": 80,
        "options": {
          "debris": 30
        }
      }
    }
  },
  {
    "id": "lightSnow",
    "category": "cold",
    "art": "snow",
    "effects": {
      "snow": {
        "intensity": 32,
        "scale": 75,
        "speed": 65,
        "options": {
          "nearFlakes": 25
        },
        "opacity": 95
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
        "scale": 95,
        "speed": 100,
        "options": {
          "nearFlakes": 70
        },
        "opacity": 100
      },
      "clouds": {
        "intensity": 70,
        "opacity": 48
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
        "direction": 125,
        "speed": 190,
        "turbulence": 85,
        "options": {
          "nearFlakes": 90
        },
        "scale": 90,
        "opacity": 100
      },
      "wind": {
        "intensity": 95,
        "direction": 90,
        "gusts": 100,
        "opacity": 90
      },
      "fog": {
        "intensity": 70,
        "opacity": 60
      },
      "clouds": {
        "intensity": 65,
        "opacity": 40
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
        "scale": 100,
        "speed": 140,
        "options": {
          "lightning": 0
        },
        "direction": 165,
        "opacity": 100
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
        "intensity": 36,
        "opacity": 50,
        "speed": 50,
        "options": {
          "wisps": 35
        },
        "scale": 120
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
        "opacity": 95,
        "scale": 150,
        "speed": 40,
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
        "intensity": 35,
        "speed": 65,
        "gusts": 20,
        "options": {
          "debris": 18
        },
        "opacity": 85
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
        },
        "opacity": 95,
        "direction": 90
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
        "opacity": 85,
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
        "opacity": 95,
        "speed": 165,
        "options": {
          "whirls": 80
        },
        "scale": 95
      },
      "wind": {
        "intensity": 85,
        "gusts": 95,
        "opacity": 85
      },
      "clouds": {
        "intensity": 45,
        "opacity": 30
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
        },
        "scale": 75,
        "opacity": 95
      },
      "fog": {
        "intensity": 60,
        "color": "#74747a",
        "opacity": 60
      }
    }
  },
  {
    "id": "petals",
    "category": "particles",
    "art": "leaves",
    "effects": {
      "leaves": {
        "intensity": 65,
        "shape": "petal",
        "speed": 65,
        "scale": 80,
        "gusts": 35,
        "opacity": 100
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
        "scale": 85,
        "gusts": 45,
        "opacity": 100
      }
    }
  },
  {
    "id": "sunbeams",
    "category": "sky",
    "art": "sunrays",
    "effects": {
      "sunrays": {
        "intensity": 90,
        "opacity": 100,
        "options": {
          "motes": 75
        },
        "direction": 150,
        "speed": 50,
        "scale": 115
      },
      "clouds": {
        "intensity": 28,
        "opacity": 25
      }
    }
  },
  {
    "id": "starfall",
    "category": "sky",
    "art": "stars",
    "effects": {
      "stars": {
        "intensity": 85,
        "options": {
          "deepSpace": 30,
          "shootingStars": 90,
          "nebula": 5
        },
        "opacity": 100,
        "speed": 35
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
          "deepSpace": 55,
          "nebula": 85,
          "shootingStars": 5
        },
        "opacity": 100,
        "speed": 25
      }
    }
  }
];
export function weatherPresetDraft(id:string,base:WeatherScene):WeatherScene|null{
 const preset=WEATHER_PRESETS.find(p=>p.id===id);if(!preset||base.auto)return null;
 const kinds=Object.keys(preset.effects) as WeatherKind[];
 return parseWeatherRecord({v:1,kinds,intensity:50,effects:preset.effects,...(base.style?{style:base.style}:{})});
}
