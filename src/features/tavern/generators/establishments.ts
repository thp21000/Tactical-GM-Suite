import type {Tavern,TavernEra} from "../tavernModel.ts";
import type {Language,Localized} from "./types.ts";
// Narrative content, not UI translations. FR is the reference language.
export const themeData={
  "medieval": {
    "symbols": [
      {
        "fr": "Chêne",
        "en": "Oak",
        "gender": "m"
      },
      {
        "fr": "Cerf",
        "en": "Stag",
        "gender": "m"
      },
      {
        "fr": "Chaudron",
        "en": "Cauldron",
        "gender": "m"
      },
      {
        "fr": "Tilleul",
        "en": "Linden",
        "gender": "m"
      },
      {
        "fr": "Hibou",
        "en": "Owl",
        "gender": "m"
      },
      {
        "fr": "Lanterne",
        "en": "Lantern",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des poutres de chêne, des murs de pierre et des lanternes entourent les tables.",
      "en": "Oak beams, stone walls and lanterns surround the tables."
    },
    "ambience": {
      "fr": "Feu de cheminée, vaisselle et conversations.",
      "en": "Hearth fire, dishes and conversation."
    }
  },
  "viking": {
    "symbols": [
      {
        "fr": "Corbeau",
        "en": "Raven",
        "gender": "m"
      },
      {
        "fr": "Hache",
        "en": "Axe",
        "gender": "f"
      },
      {
        "fr": "Fjord",
        "en": "Fjord",
        "gender": "m"
      },
      {
        "fr": "Drakkar",
        "en": "Longship",
        "gender": "m"
      },
      {
        "fr": "Louve",
        "en": "She-wolf",
        "gender": "f"
      },
      {
        "fr": "Rune",
        "en": "Rune",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "De longues tables, des boucliers peints et des fourrures rappellent une halle nordique.",
      "en": "Long tables, painted shields and furs evoke a northern hall."
    },
    "ambience": {
      "fr": "Vent, feu de bois et chants de salle.",
      "en": "Wind, wood fire and hall songs."
    }
  },
  "gladiator": {
    "symbols": [
      {
        "fr": "Lion",
        "en": "Lion",
        "gender": "m"
      },
      {
        "fr": "Glaive",
        "en": "Gladius",
        "gender": "m"
      },
      {
        "fr": "Laurier",
        "en": "Laurel",
        "gender": "m"
      },
      {
        "fr": "Arène",
        "en": "Arena",
        "gender": "f"
      },
      {
        "fr": "Aigle",
        "en": "Eagle",
        "gender": "m"
      },
      {
        "fr": "Bouclier",
        "en": "Shield",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des colonnes, des mosaïques et des trophées d’arène décorent les lieux.",
      "en": "Columns, mosaics and arena trophies decorate the place."
    },
    "ambience": {
      "fr": "Foule lointaine, métal et tambours.",
      "en": "Distant crowds, metal and drums."
    }
  },
  "desert": {
    "symbols": [
      {
        "fr": "Dune",
        "en": "Dune",
        "gender": "f"
      },
      {
        "fr": "Oasis",
        "en": "Oasis",
        "gender": "f"
      },
      {
        "fr": "Scarabée",
        "en": "Scarab",
        "gender": "m"
      },
      {
        "fr": "Mirage",
        "en": "Mirage",
        "gender": "m"
      },
      {
        "fr": "Gazelle",
        "en": "Gazelle",
        "gender": "f"
      },
      {
        "fr": "Palme",
        "en": "Palm",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des étoffes tendues, des jarres et des murs de terre protègent de la chaleur.",
      "en": "Hanging fabrics, jars and earthen walls shelter visitors from the heat."
    },
    "ambience": {
      "fr": "Vent de sable, tissus et eau dans les jarres.",
      "en": "Sand wind, fabric and water in jars."
    }
  },
  "asian": {
    "symbols": [
      {
        "fr": "Grue",
        "en": "Crane",
        "gender": "f"
      },
      {
        "fr": "Lotus",
        "en": "Lotus",
        "gender": "m"
      },
      {
        "fr": "Jade",
        "en": "Jade",
        "gender": "m"
      },
      {
        "fr": "Bambou",
        "en": "Bamboo",
        "gender": "m"
      },
      {
        "fr": "Carpe",
        "en": "Carp",
        "gender": "f"
      },
      {
        "fr": "Lanterne",
        "en": "Lantern",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des paravents, du bois laqué et des lanternes de papier composent un décor inspiré de traditions asiatiques.",
      "en": "Screens, lacquered wood and paper lanterns form an Asian-inspired decor."
    },
    "ambience": {
      "fr": "Vent léger, clochettes et théière.",
      "en": "Light wind, bells and a teapot."
    }
  },
  "aztec": {
    "symbols": [
      {
        "fr": "Jaguar",
        "en": "Jaguar",
        "gender": "m"
      },
      {
        "fr": "Soleil",
        "en": "Sun",
        "gender": "m"
      },
      {
        "fr": "Obsidienne",
        "en": "Obsidian",
        "gender": "f"
      },
      {
        "fr": "Aigle",
        "en": "Eagle",
        "gender": "m"
      },
      {
        "fr": "Temple",
        "en": "Temple",
        "gender": "m"
      },
      {
        "fr": "Turquoise",
        "en": "Turquoise",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des reliefs géométriques, de la pierre volcanique et des touches de turquoise évoquent un décor d’inspiration aztèque.",
      "en": "Geometric reliefs, volcanic stone and turquoise accents evoke Aztec-inspired decor."
    },
    "ambience": {
      "fr": "Oiseaux, percussions et activité de cour.",
      "en": "Birds, percussion and courtyard activity."
    }
  },
  "pirate": {
    "symbols": [
      {
        "fr": "Ancre",
        "en": "Anchor",
        "gender": "f"
      },
      {
        "fr": "Perroquet",
        "en": "Parrot",
        "gender": "m"
      },
      {
        "fr": "Marée",
        "en": "Tide",
        "gender": "f"
      },
      {
        "fr": "Corsaire",
        "en": "Corsair",
        "gender": "m"
      },
      {
        "fr": "Boussole",
        "en": "Compass",
        "gender": "f"
      },
      {
        "fr": "Voile",
        "en": "Sail",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des cordages, du bois salé et des cartes marines garnissent les parois.",
      "en": "Ropes, salt-worn wood and sea charts line the walls."
    },
    "ambience": {
      "fr": "Vagues, gréements et rires de marins.",
      "en": "Waves, rigging and sailors' laughter."
    }
  },
  "dwarven": {
    "symbols": [
      {
        "fr": "Marteau",
        "en": "Hammer",
        "gender": "m"
      },
      {
        "fr": "Enclume",
        "en": "Anvil",
        "gender": "f"
      },
      {
        "fr": "Forge",
        "en": "Forge",
        "gender": "f"
      },
      {
        "fr": "Pioche",
        "en": "Pickaxe",
        "gender": "f"
      },
      {
        "fr": "Montagne",
        "en": "Mountain",
        "gender": "f"
      },
      {
        "fr": "Rubis",
        "en": "Ruby",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des arches massives, du métal ouvragé et des gravures ornent les murs de pierre.",
      "en": "Massive arches, worked metal and carvings adorn stone walls."
    },
    "ambience": {
      "fr": "Forge lointaine, échos et chopes.",
      "en": "Distant forge, echoes and tankards."
    }
  },
  "elven": {
    "symbols": [
      {
        "fr": "Lune",
        "en": "Moon",
        "gender": "f"
      },
      {
        "fr": "Feuille",
        "en": "Leaf",
        "gender": "f"
      },
      {
        "fr": "Étoile",
        "en": "Star",
        "gender": "f"
      },
      {
        "fr": "Aurore",
        "en": "Dawn",
        "gender": "f"
      },
      {
        "fr": "Saule",
        "en": "Willow",
        "gender": "m"
      },
      {
        "fr": "Rosée",
        "en": "Dew",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des lignes végétales, des boiseries fines et des lumières douces enveloppent les lieux.",
      "en": "Botanical lines, fine woodwork and gentle lights surround the place."
    },
    "ambience": {
      "fr": "Feuilles, eau claire et musique légère.",
      "en": "Leaves, clear water and gentle music."
    }
  },
  "gothic": {
    "symbols": [
      {
        "fr": "Corbeau",
        "en": "Raven",
        "gender": "m"
      },
      {
        "fr": "Vitrail",
        "en": "Stained Glass",
        "gender": "m"
      },
      {
        "fr": "Rose",
        "en": "Rose",
        "gender": "f"
      },
      {
        "fr": "Crypte",
        "en": "Crypt",
        "gender": "f"
      },
      {
        "fr": "Cloche",
        "en": "Bell",
        "gender": "f"
      },
      {
        "fr": "Château",
        "en": "Castle",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des ogives, des vitraux sombres et des chandeliers dominent le décor.",
      "en": "Pointed arches, dark stained glass and chandeliers dominate the decor."
    },
    "ambience": {
      "fr": "Pluie, cloches et réverbération.",
      "en": "Rain, bells and reverberation."
    }
  },
  "steampunk": {
    "symbols": [
      {
        "fr": "Piston",
        "en": "Piston",
        "gender": "m"
      },
      {
        "fr": "Cuivre",
        "en": "Copper",
        "gender": "m"
      },
      {
        "fr": "Engrenage",
        "en": "Cog",
        "gender": "m"
      },
      {
        "fr": "Vapeur",
        "en": "Steam",
        "gender": "f"
      },
      {
        "fr": "Boussole",
        "en": "Compass",
        "gender": "f"
      },
      {
        "fr": "Horloge",
        "en": "Clock",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des tuyaux de cuivre, des manomètres et des engrenages animent le décor.",
      "en": "Copper pipes, gauges and gears enliven the decor."
    },
    "ambience": {
      "fr": "Vapeur, horlogerie et machines.",
      "en": "Steam, clockwork and machinery."
    }
  },
  "barbarian": {
    "symbols": [
      {
        "fr": "Loup",
        "en": "Wolf",
        "gender": "m"
      },
      {
        "fr": "Os",
        "en": "Bone",
        "gender": "m"
      },
      {
        "fr": "Tonnerre",
        "en": "Thunder",
        "gender": "m"
      },
      {
        "fr": "Ours",
        "en": "Bear",
        "gender": "m"
      },
      {
        "fr": "Hache",
        "en": "Axe",
        "gender": "f"
      },
      {
        "fr": "Tempête",
        "en": "Storm",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des peaux, des piliers grossiers et des trophées rustiques donnent un caractère sauvage au lieu.",
      "en": "Hides, rough pillars and rustic trophies give the place a wild character."
    },
    "ambience": {
      "fr": "Feu vif, vent et percussions.",
      "en": "Crackling fire, wind and percussion."
    }
  },
  "metropolis": {
    "symbols": [
      {
        "fr": "Atlas",
        "en": "Atlas",
        "gender": "m"
      },
      {
        "fr": "Avenue",
        "en": "Avenue",
        "gender": "f"
      },
      {
        "fr": "Panorama",
        "en": "Panorama",
        "gender": "m"
      },
      {
        "fr": "Passage",
        "en": "Passage",
        "gender": "m"
      },
      {
        "fr": "Terrasse",
        "en": "Terrace",
        "gender": "f"
      },
      {
        "fr": "Horizon",
        "en": "Horizon",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des vitrines, des lignes contemporaines et des éclairages urbains structurent l’espace.",
      "en": "Windows, contemporary lines and urban lighting define the space."
    },
    "ambience": {
      "fr": "Circulation urbaine, conversations et musique de fond.",
      "en": "City traffic, conversations and background music."
    }
  },
  "industrial": {
    "symbols": [
      {
        "fr": "Acier",
        "en": "Steel",
        "gender": "m"
      },
      {
        "fr": "Atelier",
        "en": "Workshop",
        "gender": "m"
      },
      {
        "fr": "Rivet",
        "en": "Rivet",
        "gender": "m"
      },
      {
        "fr": "Fonderie",
        "en": "Foundry",
        "gender": "f"
      },
      {
        "fr": "Poutre",
        "en": "Beam",
        "gender": "f"
      },
      {
        "fr": "Hangar",
        "en": "Hangar",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des briques, des conduits apparents et des structures métalliques définissent le décor.",
      "en": "Brick, exposed ducts and metal structures define the decor."
    },
    "ambience": {
      "fr": "Ventilation, machines et résonances métalliques.",
      "en": "Ventilation, machines and metallic echoes."
    }
  },
  "1920s": {
    "symbols": [
      {
        "fr": "Velours",
        "en": "Velvet",
        "gender": "m"
      },
      {
        "fr": "Perle",
        "en": "Pearl",
        "gender": "f"
      },
      {
        "fr": "Diamant",
        "en": "Diamond",
        "gender": "m"
      },
      {
        "fr": "Jazz",
        "en": "Jazz",
        "gender": "m"
      },
      {
        "fr": "Émeraude",
        "en": "Emerald",
        "gender": "f"
      },
      {
        "fr": "Paon",
        "en": "Peacock",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des motifs Art déco, des miroirs et des détails dorés évoquent les années vingt.",
      "en": "Art Deco patterns, mirrors and golden details evoke the twenties."
    },
    "ambience": {
      "fr": "Jazz, verres et conversations feutrées.",
      "en": "Jazz, glasses and hushed conversations."
    }
  },
  "1950s": {
    "symbols": [
      {
        "fr": "Chrome",
        "en": "Chrome",
        "gender": "m"
      },
      {
        "fr": "Cerise",
        "en": "Cherry",
        "gender": "f"
      },
      {
        "fr": "Jukebox",
        "en": "Jukebox",
        "gender": "m"
      },
      {
        "fr": "Milkshake",
        "en": "Milkshake",
        "gender": "m"
      },
      {
        "fr": "Cadillac",
        "en": "Cadillac",
        "gender": "f"
      },
      {
        "fr": "Étoile",
        "en": "Star",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des banquettes, du chrome et des couleurs pastel composent un décor rétro.",
      "en": "Booths, chrome and pastel colors compose a retro decor."
    },
    "ambience": {
      "fr": "Jukebox, vaisselle et conversations.",
      "en": "Jukebox, dishes and conversations."
    }
  },
  "1980s": {
    "symbols": [
      {
        "fr": "Néon",
        "en": "Neon",
        "gender": "m"
      },
      {
        "fr": "Cassette",
        "en": "Cassette",
        "gender": "f"
      },
      {
        "fr": "Prisme",
        "en": "Prism",
        "gender": "m"
      },
      {
        "fr": "Arcade",
        "en": "Arcade",
        "gender": "f"
      },
      {
        "fr": "Laser",
        "en": "Laser",
        "gender": "m"
      },
      {
        "fr": "Éclair",
        "en": "Flash",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des néons colorés, des formes géométriques et des surfaces brillantes évoquent les années quatre-vingt.",
      "en": "Colorful neon, geometric shapes and glossy surfaces evoke the eighties."
    },
    "ambience": {
      "fr": "Synthétiseurs, arcade et ambiance nocturne.",
      "en": "Synthesizers, arcade and nightlife."
    }
  },
  "1990s": {
    "symbols": [
      {
        "fr": "Pixel",
        "en": "Pixel",
        "gender": "m"
      },
      {
        "fr": "Vinyle",
        "en": "Vinyl",
        "gender": "m"
      },
      {
        "fr": "Comète",
        "en": "Comet",
        "gender": "f"
      },
      {
        "fr": "Bulle",
        "en": "Bubble",
        "gender": "f"
      },
      {
        "fr": "Écran",
        "en": "Screen",
        "gender": "m"
      },
      {
        "fr": "Studio",
        "en": "Studio",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des affiches, des motifs graphiques et des écrans d’époque évoquent les années quatre-vingt-dix.",
      "en": "Posters, graphic patterns and period screens evoke the nineties."
    },
    "ambience": {
      "fr": "Musique de fond, télévision et conversations.",
      "en": "Background music, television and conversation."
    }
  },
  "2000s": {
    "symbols": [
      {
        "fr": "Éclipse",
        "en": "Eclipse",
        "gender": "f"
      },
      {
        "fr": "Chrome",
        "en": "Chrome",
        "gender": "m"
      },
      {
        "fr": "Signal",
        "en": "Signal",
        "gender": "m"
      },
      {
        "fr": "Satellite",
        "en": "Satellite",
        "gender": "m"
      },
      {
        "fr": "Pulse",
        "en": "Pulse",
        "gender": "m"
      },
      {
        "fr": "Connexion",
        "en": "Connection",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des surfaces métalliques, des écrans et des éclairages bleutés évoquent les années deux mille.",
      "en": "Metallic surfaces, screens and blue lighting evoke the two thousands."
    },
    "ambience": {
      "fr": "Sonneries électroniques et musique de fond.",
      "en": "Electronic ringtones and background music."
    }
  },
  "detective": {
    "symbols": [
      {
        "fr": "Indice",
        "en": "Clue",
        "gender": "m"
      },
      {
        "fr": "Ombre",
        "en": "Shadow",
        "gender": "f"
      },
      {
        "fr": "Minuit",
        "en": "Midnight",
        "gender": "m"
      },
      {
        "fr": "Loupe",
        "en": "Lens",
        "gender": "f"
      },
      {
        "fr": "Piste",
        "en": "Trail",
        "gender": "f"
      },
      {
        "fr": "Dossier",
        "en": "File",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des stores, des lampes basses et des coins discrets rappellent un décor noir.",
      "en": "Blinds, low lamps and secluded corners evoke a noir setting."
    },
    "ambience": {
      "fr": "Pluie sur les vitres, jazz discret et pas.",
      "en": "Rain on windows, quiet jazz and footsteps."
    }
  },
  "espionage": {
    "symbols": [
      {
        "fr": "Cipher",
        "en": "Cipher",
        "gender": "m"
      },
      {
        "fr": "Sphinx",
        "en": "Sphinx",
        "gender": "m"
      },
      {
        "fr": "Signal",
        "en": "Signal",
        "gender": "m"
      },
      {
        "fr": "Clé",
        "en": "Key",
        "gender": "f"
      },
      {
        "fr": "Code",
        "en": "Code",
        "gender": "m"
      },
      {
        "fr": "Énigme",
        "en": "Enigma",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des cloisons discrètes, des lumières dirigées et des zones isolées composent un cadre confidentiel.",
      "en": "Discreet partitions, directed lighting and isolated areas create a confidential setting."
    },
    "ambience": {
      "fr": "Radio distante, ventilation et murmures.",
      "en": "Distant radio, ventilation and whispers."
    }
  },
  "mafia": {
    "symbols": [
      {
        "fr": "Rose",
        "en": "Rose",
        "gender": "f"
      },
      {
        "fr": "Velours",
        "en": "Velvet",
        "gender": "m"
      },
      {
        "fr": "As",
        "en": "Ace",
        "gender": "m"
      },
      {
        "fr": "Cercle",
        "en": "Circle",
        "gender": "m"
      },
      {
        "fr": "Carte",
        "en": "Card",
        "gender": "f"
      },
      {
        "fr": "Alliance",
        "en": "Alliance",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des boiseries sombres, du velours et des salons à l’écart évoquent un club privé.",
      "en": "Dark woodwork, velvet and secluded lounges evoke a private club."
    },
    "ambience": {
      "fr": "Piano discret, verres et murmures.",
      "en": "Quiet piano, glasses and murmurs."
    }
  },
  "asteroid": {
    "symbols": [
      {
        "fr": "Basalte",
        "en": "Basalt",
        "gender": "m"
      },
      {
        "fr": "Cratère",
        "en": "Crater",
        "gender": "m"
      },
      {
        "fr": "Fragment",
        "en": "Fragment",
        "gender": "m"
      },
      {
        "fr": "Météore",
        "en": "Meteor",
        "gender": "m"
      },
      {
        "fr": "Ceinture",
        "en": "Belt",
        "gender": "f"
      },
      {
        "fr": "Minerai",
        "en": "Ore",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des parois rocheuses, des sas et des éléments industriels s’intègrent à la station.",
      "en": "Rock walls, airlocks and industrial elements blend into the station."
    },
    "ambience": {
      "fr": "Ventilation, résonances et machines minières.",
      "en": "Ventilation, echoes and mining machinery."
    }
  },
  "alien": {
    "symbols": [
      {
        "fr": "Xénon",
        "en": "Xenon",
        "gender": "m"
      },
      {
        "fr": "Spore",
        "en": "Spore",
        "gender": "f"
      },
      {
        "fr": "Nébuleuse",
        "en": "Nebula",
        "gender": "f"
      },
      {
        "fr": "Sphère",
        "en": "Sphere",
        "gender": "f"
      },
      {
        "fr": "Tentacule",
        "en": "Tentacle",
        "gender": "m"
      },
      {
        "fr": "Éclosion",
        "en": "Hatch",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des formes asymétriques et des lumières inhabituelles suggèrent une architecture extraterrestre.",
      "en": "Asymmetrical shapes and unusual lights suggest extraterrestrial architecture."
    },
    "ambience": {
      "fr": "Drones étranges, pulsations et signaux inconnus.",
      "en": "Strange drones, pulses and unknown signals."
    }
  },
  "galactic": {
    "symbols": [
      {
        "fr": "Nova",
        "en": "Nova",
        "gender": "f"
      },
      {
        "fr": "Orbite",
        "en": "Orbit",
        "gender": "f"
      },
      {
        "fr": "Pulsar",
        "en": "Pulsar",
        "gender": "m"
      },
      {
        "fr": "Constellation",
        "en": "Constellation",
        "gender": "f"
      },
      {
        "fr": "Quasar",
        "en": "Quasar",
        "gender": "m"
      },
      {
        "fr": "Comète",
        "en": "Comet",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des hublots panoramiques, des panneaux lumineux et des lignes futuristes dominent les lieux.",
      "en": "Panoramic windows, luminous panels and futuristic lines dominate the place."
    },
    "ambience": {
      "fr": "Bourdonnement de station et communications lointaines.",
      "en": "Station hum and distant communications."
    }
  },
  "robotic": {
    "symbols": [
      {
        "fr": "Circuit",
        "en": "Circuit",
        "gender": "m"
      },
      {
        "fr": "Noyau",
        "en": "Core",
        "gender": "m"
      },
      {
        "fr": "Servo",
        "en": "Servo",
        "gender": "m"
      },
      {
        "fr": "Moteur",
        "en": "Motor",
        "gender": "m"
      },
      {
        "fr": "Diode",
        "en": "Diode",
        "gender": "f"
      },
      {
        "fr": "Mécanisme",
        "en": "Mechanism",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des bras automatisés, des modules métalliques et des interfaces précises composent l’espace.",
      "en": "Automated arms, metal modules and precise interfaces compose the space."
    },
    "ambience": {
      "fr": "Servomoteurs, bips et mécanismes.",
      "en": "Servomotors, beeps and mechanisms."
    }
  },
  "cyberspace": {
    "symbols": [
      {
        "fr": "Bit",
        "en": "Bit",
        "gender": "m"
      },
      {
        "fr": "Matrice",
        "en": "Matrix",
        "gender": "f"
      },
      {
        "fr": "Prisme",
        "en": "Prism",
        "gender": "m"
      },
      {
        "fr": "Avatar",
        "en": "Avatar",
        "gender": "m"
      },
      {
        "fr": "Trame",
        "en": "Mesh",
        "gender": "f"
      },
      {
        "fr": "Portail",
        "en": "Portal",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des grilles lumineuses et des surfaces abstraites évoquent un environnement numérique.",
      "en": "Luminous grids and abstract surfaces evoke a digital environment."
    },
    "ambience": {
      "fr": "Pulsations numériques et textures électroniques.",
      "en": "Digital pulses and electronic textures."
    }
  },
  "organic": {
    "symbols": [
      {
        "fr": "Cellule",
        "en": "Cell",
        "gender": "f"
      },
      {
        "fr": "Symbiose",
        "en": "Symbiosis",
        "gender": "f"
      },
      {
        "fr": "Mycélium",
        "en": "Mycelium",
        "gender": "m"
      },
      {
        "fr": "Membrane",
        "en": "Membrane",
        "gender": "f"
      },
      {
        "fr": "Réseau",
        "en": "Network",
        "gender": "m"
      },
      {
        "fr": "Corail",
        "en": "Coral",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des membranes, des formes souples et des structures bioluminescentes semblent vivantes.",
      "en": "Membranes, soft forms and bioluminescent structures seem alive."
    },
    "ambience": {
      "fr": "Pulsations sourdes, fluides et textures vivantes.",
      "en": "Low pulses, fluids and living textures."
    }
  },
  "cyberpunk": {
    "symbols": [
      {
        "fr": "Neon",
        "en": "Neon",
        "gender": "m"
      },
      {
        "fr": "Chrome",
        "en": "Chrome",
        "gender": "m"
      },
      {
        "fr": "Spectre",
        "en": "Specter",
        "gender": "m"
      },
      {
        "fr": "Proxy",
        "en": "Proxy",
        "gender": "m"
      },
      {
        "fr": "Mégapole",
        "en": "Megacity",
        "gender": "f"
      },
      {
        "fr": "Décharge",
        "en": "Discharge",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des publicités lumineuses, des câbles et des reflets électriques saturent le décor.",
      "en": "Glowing advertisements, cables and electric reflections saturate the decor."
    },
    "ambience": {
      "fr": "Pluie urbaine, synthés et bourdonnement électrique.",
      "en": "Urban rain, synths and electrical hum."
    }
  },
  "wasteland": {
    "symbols": [
      {
        "fr": "Poussière",
        "en": "Dust",
        "gender": "f"
      },
      {
        "fr": "Crâne",
        "en": "Skull",
        "gender": "m"
      },
      {
        "fr": "Mirage",
        "en": "Mirage",
        "gender": "m"
      },
      {
        "fr": "Carcasse",
        "en": "Wreck",
        "gender": "f"
      },
      {
        "fr": "Route",
        "en": "Road",
        "gender": "f"
      },
      {
        "fr": "Canyon",
        "en": "Canyon",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des toiles usées, des bidons et des abris improvisés résistent à un paysage aride.",
      "en": "Worn canvas, drums and improvised shelters withstand an arid landscape."
    },
    "ambience": {
      "fr": "Vent sec, sable et métal qui grince.",
      "en": "Dry wind, sand and creaking metal."
    }
  },
  "verdant": {
    "symbols": [
      {
        "fr": "Lierre",
        "en": "Ivy",
        "gender": "m"
      },
      {
        "fr": "Ronce",
        "en": "Bramble",
        "gender": "f"
      },
      {
        "fr": "Racine",
        "en": "Root",
        "gender": "f"
      },
      {
        "fr": "Mousse",
        "en": "Moss",
        "gender": "f"
      },
      {
        "fr": "Forêt",
        "en": "Forest",
        "gender": "f"
      },
      {
        "fr": "Canopée",
        "en": "Canopy",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "La végétation recouvre des structures abandonnées et des matériaux récupérés.",
      "en": "Vegetation covers abandoned structures and salvaged materials."
    },
    "ambience": {
      "fr": "Oiseaux, insectes et feuilles.",
      "en": "Birds, insects and leaves."
    }
  },
  "glacial": {
    "symbols": [
      {
        "fr": "Givre",
        "en": "Frost",
        "gender": "m"
      },
      {
        "fr": "Cristal",
        "en": "Crystal",
        "gender": "m"
      },
      {
        "fr": "Banquise",
        "en": "Icefield",
        "gender": "f"
      },
      {
        "fr": "Flocon",
        "en": "Snowflake",
        "gender": "m"
      },
      {
        "fr": "Neige",
        "en": "Snow",
        "gender": "f"
      },
      {
        "fr": "Iceberg",
        "en": "Iceberg",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des parois isolées, du givre et des reflets glacés rappellent un climat extrême.",
      "en": "Insulated walls, frost and icy reflections evoke an extreme climate."
    },
    "ambience": {
      "fr": "Vent froid, glace et chauffage.",
      "en": "Cold wind, ice and heating."
    }
  },
  "nuclear-winter": {
    "symbols": [
      {
        "fr": "Cendre",
        "en": "Ash",
        "gender": "f"
      },
      {
        "fr": "Grisaille",
        "en": "Grey Sky",
        "gender": "f"
      },
      {
        "fr": "Horizon",
        "en": "Horizon",
        "gender": "m"
      },
      {
        "fr": "Cendre",
        "en": "Ash",
        "gender": "f"
      },
      {
        "fr": "Brouillard",
        "en": "Fog",
        "gender": "m"
      },
      {
        "fr": "Veille",
        "en": "Watch",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des filtres, des fenêtres opaques et des équipements de protection évoquent un monde couvert de cendres.",
      "en": "Filters, opaque windows and protective gear evoke a world covered in ash."
    },
    "ambience": {
      "fr": "Vent étouffé, filtres et grésillements.",
      "en": "Muffled wind, filters and static."
    }
  },
  "zombie": {
    "symbols": [
      {
        "fr": "Rempart",
        "en": "Rampart",
        "gender": "m"
      },
      {
        "fr": "Dernier",
        "en": "Last Light",
        "gender": "m"
      },
      {
        "fr": "Veille",
        "en": "Watch",
        "gender": "f"
      },
      {
        "fr": "Barricade",
        "en": "Barricade",
        "gender": "f"
      },
      {
        "fr": "Phare",
        "en": "Beacon",
        "gender": "m"
      },
      {
        "fr": "Sentinelle",
        "en": "Sentinel",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des barricades, des accès renforcés et des postes de veille protègent les survivants.",
      "en": "Barricades, reinforced entrances and watch posts protect survivors."
    },
    "ambience": {
      "fr": "Craquements, vent et bruits lointains.",
      "en": "Creaks, wind and distant noises."
    }
  },
  "scrap": {
    "symbols": [
      {
        "fr": "Boulon",
        "en": "Bolt",
        "gender": "m"
      },
      {
        "fr": "Rouille",
        "en": "Rust",
        "gender": "f"
      },
      {
        "fr": "Tôle",
        "en": "Sheet Metal",
        "gender": "f"
      },
      {
        "fr": "Moteur",
        "en": "Engine",
        "gender": "m"
      },
      {
        "fr": "Chaîne",
        "en": "Chain",
        "gender": "f"
      },
      {
        "fr": "Écrou",
        "en": "Nut",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des plaques soudées, des pièces détachées et des objets détournés forment le mobilier.",
      "en": "Welded sheets, spare parts and repurposed objects form the furniture."
    },
    "ambience": {
      "fr": "Métal, outils et moteur irrégulier.",
      "en": "Metal, tools and an uneven engine."
    }
  },
  "underground": {
    "symbols": [
      {
        "fr": "Tunnel",
        "en": "Tunnel",
        "gender": "m"
      },
      {
        "fr": "Écho",
        "en": "Echo",
        "gender": "m"
      },
      {
        "fr": "Galerie",
        "en": "Gallery",
        "gender": "f"
      },
      {
        "fr": "Voûte",
        "en": "Vault",
        "gender": "f"
      },
      {
        "fr": "Puits",
        "en": "Shaft",
        "gender": "m"
      },
      {
        "fr": "Métro",
        "en": "Metro",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des galeries, des câbles et des éclairages de secours entourent les espaces communs.",
      "en": "Passages, cables and emergency lights surround common areas."
    },
    "ambience": {
      "fr": "Gouttes, échos et ventilation.",
      "en": "Drips, echoes and ventilation."
    }
  },
  "bunker": {
    "symbols": [
      {
        "fr": "Bastion",
        "en": "Bastion",
        "gender": "m"
      },
      {
        "fr": "Sas",
        "en": "Airlock",
        "gender": "m"
      },
      {
        "fr": "Abri",
        "en": "Shelter",
        "gender": "m"
      },
      {
        "fr": "Fort",
        "en": "Fort",
        "gender": "m"
      },
      {
        "fr": "Casemate",
        "en": "Bunker",
        "gender": "f"
      },
      {
        "fr": "Rempart",
        "en": "Rampart",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Du béton armé, des portes blindées et des équipements de survie structurent les lieux.",
      "en": "Reinforced concrete, armored doors and survival equipment structure the place."
    },
    "ambience": {
      "fr": "Ventilation, générateur et portes lourdes.",
      "en": "Ventilation, generator and heavy doors."
    }
  },
  "rustic": {
    "symbols": [
      {
        "fr": "Chêne",
        "en": "Oak",
        "gender": "m"
      },
      {
        "fr": "Renard",
        "en": "Fox",
        "gender": "m"
      },
      {
        "fr": "Chaudron",
        "en": "Cauldron",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des meubles en bois et des lumières chaudes donnent une atmosphère rustique.",
      "en": "Wooden furniture and warm lights create a rustic atmosphere."
    },
    "ambience": {
      "fr": "Feu de bois et conversations.",
      "en": "Wood fire and conversation."
    }
  },
  "noble": {
    "symbols": [
      {
        "fr": "Lys",
        "en": "Lily",
        "gender": "m"
      },
      {
        "fr": "Couronne",
        "en": "Crown",
        "gender": "f"
      },
      {
        "fr": "Cygne",
        "en": "Swan",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des étoffes riches, des ornements et des éclairages raffinés décorent les lieux.",
      "en": "Rich fabrics, ornaments and refined lights decorate the place."
    },
    "ambience": {
      "fr": "Musique douce et verres.",
      "en": "Soft music and glasses."
    }
  },
  "shadow": {
    "symbols": [
      {
        "fr": "Corbeau",
        "en": "Raven",
        "gender": "m"
      },
      {
        "fr": "Ombre",
        "en": "Shadow",
        "gender": "f"
      },
      {
        "fr": "Brume",
        "en": "Mist",
        "gender": "f"
      }
    ],
    "decor": {
      "fr": "Des recoins obscurs et des lumières tamisées créent un décor mystérieux.",
      "en": "Dark corners and dim lights create a mysterious setting."
    },
    "ambience": {
      "fr": "Murmures et pluie.",
      "en": "Whispers and rain."
    }
  },
  "scifi": {
    "symbols": [
      {
        "fr": "Nova",
        "en": "Nova",
        "gender": "f"
      },
      {
        "fr": "Orbite",
        "en": "Orbit",
        "gender": "f"
      },
      {
        "fr": "Pulsar",
        "en": "Pulsar",
        "gender": "m"
      }
    ],
    "decor": {
      "fr": "Des panneaux lumineux et des structures futuristes dominent les lieux.",
      "en": "Luminous panels and futuristic structures dominate the place."
    },
    "ambience": {
      "fr": "Ventilation et signaux électroniques.",
      "en": "Ventilation and electronic signals."
    }
  }
} as const;
export const kindData={
  "tavern": {
    "fr": [
      "Un verre et des histoires à partager.",
      "Levez votre verre et faites connaissance."
    ],
    "en": [
      "A drink and stories to share.",
      "Raise a glass and make a friend."
    ]
  },
  "inn": {
    "fr": [
      "Un lit et un refuge pour les voyageurs.",
      "Reposez vos pas fatigués sous notre toit."
    ],
    "en": [
      "A bed and a refuge for travelers.",
      "Rest your weary feet under our roof."
    ]
  },
  "potion-bar": {
    "fr": [
      "Des potions et des breuvages insolites."
    ],
    "en": [
      "Potions and unusual brews."
    ]
  },
  "brewery": {
    "fr": [
      "Des cuvées à découvrir et des tables à partager.",
      "Des brassins frais et de la bonne compagnie."
    ],
    "en": [
      "Brews to discover and tables to share.",
      "Fresh brews and good company."
    ]
  },
  "nomad-camp": {
    "fr": [
      "Une halte au milieu des voyageurs."
    ],
    "en": [
      "A resting place among travelers."
    ]
  },
  "bar": {
    "fr": [
      "Un verre entre amis."
    ],
    "en": [
      "A drink among friends."
    ]
  },
  "restaurant": {
    "fr": [
      "Une table pour tous les appétits."
    ],
    "en": [
      "A table for every appetite."
    ]
  },
  "food-truck": {
    "fr": [
      "Une pause gourmande sur le pouce."
    ],
    "en": [
      "A tasty bite on the go."
    ]
  },
  "fast-food": {
    "fr": [
      "Un repas rapide à toute heure."
    ],
    "en": [
      "A quick meal at any hour."
    ]
  },
  "pmu": {
    "fr": [
      "Des courses, des paris et un café."
    ],
    "en": [
      "Racing, wagers and a coffee."
    ]
  },
  "pub": {
    "fr": [
      "Un verre et une ambiance conviviale."
    ],
    "en": [
      "A drink and good company."
    ]
  },
  "hotel": {
    "fr": [
      "Des chambres et des services pour les voyageurs."
    ],
    "en": [
      "Rooms and services for travelers."
    ]
  },
  "station-tavern": {
    "fr": [
      "Une escale pour les voyageurs de la station."
    ],
    "en": [
      "A stopover for station travelers."
    ]
  },
  "cantina": {
    "fr": [
      "Des rencontres venues de toute la galaxie."
    ],
    "en": [
      "Encounters from across the galaxy."
    ]
  },
  "space-bar": {
    "fr": [
      "Un verre entre deux sauts stellaires."
    ],
    "en": [
      "A drink between stellar jumps."
    ]
  },
  "orbital-restaurant": {
    "fr": [
      "Un repas avec vue sur les étoiles."
    ],
    "en": [
      "A meal with a view of the stars."
    ]
  },
  "orbital-diner": {
    "fr": [
      "Une pause repas en orbite."
    ],
    "en": [
      "A meal break in orbit."
    ]
  },
  "stand": {
    "fr": [
      "Des collations pour les voyageurs pressés."
    ],
    "en": [
      "Snacks for travelers in a hurry."
    ]
  },
  "oxygen-bar": {
    "fr": [
      "Une pause pour reprendre son souffle."
    ],
    "en": [
      "A stop to catch your breath."
    ]
  },
  "mess": {
    "fr": [
      "Une table commune pour les équipages."
    ],
    "en": [
      "A shared table for crews."
    ]
  },
  "pod-hotel": {
    "fr": [
      "Des capsules de repos individuelles pour les voyageurs."
    ],
    "en": [
      "Individual sleeping pods for travelers."
    ]
  },
  "orbital-relay": {
    "fr": [
      "Une escale orbitale pour se restaurer et se reposer."
    ],
    "en": [
      "An orbital stop to eat and rest."
    ]
  },
  "wreck-bar": {
    "fr": [
      "Un verre au milieu des vestiges."
    ],
    "en": [
      "A drink among the ruins."
    ]
  },
  "fortified-gas-station": {
    "fr": [
      "Une halte protégée sur les routes dévastées."
    ],
    "en": [
      "A protected stop on ruined roads."
    ]
  },
  "trading-post": {
    "fr": [
      "Des ressources à échanger pour survivre."
    ],
    "en": [
      "Supplies to barter for survival."
    ]
  },
  "shelter-canteen": {
    "fr": [
      "Un repas partagé à l’abri du danger."
    ],
    "en": [
      "A shared meal sheltered from danger."
    ]
  },
  "relay-camp": {
    "fr": [
      "Une halte avant de reprendre la route."
    ],
    "en": [
      "A rest before returning to the road."
    ]
  },
  "relay": {
    "fr": [
      "Une halte bienvenue sur la route.",
      "Une halte chaleureuse avant de reprendre la route."
    ],
    "en": [
      "A welcome stop along the road.",
      "A warm stop before the next mile."
    ]
  }
} as const;
export const standingData={
  "poor": {
    "qualities": [
      [
        "Fendu",
        "Fendue",
        "Cracked"
      ],
      [
        "Usé",
        "Usée",
        "Worn"
      ],
      [
        "Oublié",
        "Oubliée",
        "Forgotten"
      ],
      [
        "Perdu",
        "Perdue",
        "Lost"
      ],
      [
        "Gris",
        "Grise",
        "Grey"
      ],
      [
        "Solitaire",
        "Solitaire",
        "Lonely"
      ]
    ],
    "clientele": {
      "fr": "Le mobilier est usé, les ressources limitées et la clientèle cherche surtout des prix bas ou un refuge.",
      "en": "Furniture is worn, resources are limited and patrons mainly seek low prices or shelter."
    },
    "tag": {
      "fr": "Sans prétention, à petit prix.",
      "en": "No frills, at a low price."
    }
  },
  "modest": {
    "qualities": [
      [
        "Simple",
        "Simple",
        "Simple"
      ],
      [
        "Paisible",
        "Paisible",
        "Peaceful"
      ],
      [
        "Voyageur",
        "Voyageuse",
        "Wandering"
      ],
      [
        "Discret",
        "Discrète",
        "Quiet"
      ],
      [
        "Serein",
        "Sereine",
        "Serene"
      ],
      [
        "Familier",
        "Familière",
        "Familiar"
      ]
    ],
    "clientele": {
      "fr": "L’aménagement est simple et fonctionnel ; la clientèle rassemble surtout habitués, travailleurs et voyageurs économes.",
      "en": "The furnishings are simple and practical; patrons are mainly regulars, workers and thrifty travelers."
    },
    "tag": {
      "fr": "Un accueil simple et sincère.",
      "en": "A simple, sincere welcome."
    }
  },
  "standard": {
    "qualities": [
      [
        "Doré",
        "Dorée",
        "Golden"
      ],
      [
        "Chaleureux",
        "Chaleureuse",
        "Warm"
      ],
      [
        "Joyeux",
        "Joyeuse",
        "Merry"
      ],
      [
        "Clair",
        "Claire",
        "Bright"
      ],
      [
        "Vaillant",
        "Vaillante",
        "Valiant"
      ],
      [
        "Heureux",
        "Heureuse",
        "Happy"
      ]
    ],
    "clientele": {
      "fr": "Le mobilier est entretenu, le service régulier et la clientèle variée.",
      "en": "Furniture is well maintained, service is reliable and patrons come from varied backgrounds."
    },
    "tag": {
      "fr": "Confort et convivialité.",
      "en": "Comfort and good company."
    }
  },
  "luxury": {
    "qualities": [
      [
        "Royal",
        "Royale",
        "Royal"
      ],
      [
        "Précieux",
        "Précieuse",
        "Precious"
      ],
      [
        "Éclatant",
        "Éclatante",
        "Radiant"
      ],
      [
        "Majestueux",
        "Majestueuse",
        "Majestic"
      ],
      [
        "Rare",
        "Rare",
        "Rare"
      ],
      [
        "Impérial",
        "Impériale",
        "Imperial"
      ]
    ],
    "clientele": {
      "fr": "Les matériaux sont soignés, le confort élevé et le service personnalisé ; la clientèle dispose généralement de moyens importants.",
      "en": "Materials are refined, comfort is high and service is personal; patrons generally have considerable means."
    },
    "tag": {
      "fr": "Un service à la hauteur des grandes occasions.",
      "en": "Service worthy of grand occasions."
    }
  }
} as const;
export const lightingData={
  "fantasy": [
    [
      "Des lanternes éclairent les recoins.",
      "Lanterns light the corners."
    ],
    [
      "Une lumière de foyer anime les visages.",
      "Hearthlight plays across faces."
    ],
    [
      "Des bougies éclairent les tables.",
      "Candles illuminate the tables."
    ]
  ],
  "modern": [
    [
      "Des lampes suspendues éclairent le mobilier.",
      "Pendant lights illuminate the furnishings."
    ],
    [
      "La lumière extérieure filtre par les ouvertures.",
      "Outside light filters through the openings."
    ],
    [
      "Un éclairage indirect délimite les espaces.",
      "Indirect lighting defines the spaces."
    ]
  ],
  "scifi": [
    [
      "Des bandes lumineuses suivent les parois.",
      "Light strips trace the walls."
    ],
    [
      "Des écrans diffusent une lueur régulière.",
      "Screens emit a steady glow."
    ],
    [
      "Des panneaux réglables éclairent les espaces communs.",
      "Adjustable panels light the common areas."
    ]
  ],
  "postapo": [
    [
      "Des lampes de récupération éclairent les passages.",
      "Salvaged lamps light the passages."
    ],
    [
      "Une lumière irrégulière traverse les ouvertures.",
      "Uneven light passes through openings."
    ],
    [
      "Des éclairages économes signalent les zones accessibles.",
      "Low-power lights mark accessible areas."
    ]
  ]
} as const;
export const sensoryData={
  "fantasy": [
    [
      "Une odeur de bois et de cuisine flotte dans l’air.",
      "Wood and cooking scents linger in the air."
    ],
    [
      "Des bruits de pas et de vaisselle ponctuent les conversations.",
      "Footsteps and dishes punctuate conversations."
    ]
  ],
  "modern": [
    [
      "Des odeurs de cuisine et de boissons se mêlent.",
      "Food and drink aromas mingle."
    ],
    [
      "Les conversations se mêlent aux bruits de service.",
      "Conversations mingle with service sounds."
    ]
  ],
  "scifi": [
    [
      "Un léger bourdonnement accompagne l’activité du lieu.",
      "A faint hum accompanies the activity."
    ],
    [
      "L’air filtré porte une odeur discrète de matériaux techniques.",
      "Filtered air carries a faint scent of technical materials."
    ]
  ],
  "postapo": [
    [
      "Des odeurs de matériaux récupérés et de nourriture flottent dans l’air.",
      "Salvaged materials and food scents linger."
    ],
    [
      "Des bruits d’équipement ponctuent les conversations.",
      "Equipment sounds punctuate conversations."
    ]
  ]
} as const;

export const themeMottos={
  "medieval": {
    "fr": [
      "Au cœur des vieilles pierres."
    ],
    "en": [
      "In the heart of old stone."
    ]
  },
  "viking": {
    "fr": [
      "Le nord pour horizon."
    ],
    "en": [
      "The north is our horizon."
    ]
  },
  "gladiator": {
    "fr": [
      "À la gloire des braves."
    ],
    "en": [
      "To the glory of the brave."
    ]
  },
  "desert": {
    "fr": [
      "Un abri contre le sable."
    ],
    "en": [
      "Shelter from the sand."
    ]
  },
  "asian": {
    "fr": [
      "Sérénité et hospitalité."
    ],
    "en": [
      "Serenity and hospitality."
    ]
  },
  "aztec": {
    "fr": [
      "Sous le soleil éternel."
    ],
    "en": [
      "Beneath the eternal sun."
    ]
  },
  "pirate": {
    "fr": [
      "À l’abri des marées."
    ],
    "en": [
      "Shelter from the tides."
    ]
  },
  "dwarven": {
    "fr": [
      "Solide comme la pierre."
    ],
    "en": [
      "Solid as stone."
    ]
  },
  "elven": {
    "fr": [
      "Sous la lumière des feuilles."
    ],
    "en": [
      "Beneath the light of leaves."
    ]
  },
  "gothic": {
    "fr": [
      "Quand les ombres s’allongent."
    ],
    "en": [
      "When the shadows lengthen."
    ]
  },
  "steampunk": {
    "fr": [
      "Au rythme des engrenages."
    ],
    "en": [
      "To the rhythm of gears."
    ]
  },
  "barbarian": {
    "fr": [
      "Force et hospitalité."
    ],
    "en": [
      "Strength and hospitality."
    ]
  },
  "metropolis": {
    "fr": [
      "Au rythme de la ville."
    ],
    "en": [
      "To the city's rhythm."
    ]
  },
  "industrial": {
    "fr": [
      "L’esprit de l’atelier."
    ],
    "en": [
      "The spirit of the workshop."
    ]
  },
  "1920s": {
    "fr": [
      "Une soirée tout en élégance."
    ],
    "en": [
      "An evening of elegance."
    ]
  },
  "1950s": {
    "fr": [
      "Le charme des routes d’hier."
    ],
    "en": [
      "The charm of yesterday's roads."
    ]
  },
  "1980s": {
    "fr": [
      "La nuit prend des couleurs."
    ],
    "en": [
      "The night comes alive in color."
    ]
  },
  "1990s": {
    "fr": [
      "Un retour aux bons souvenirs."
    ],
    "en": [
      "A return to fond memories."
    ]
  },
  "2000s": {
    "fr": [
      "Connectez-vous à l’instant."
    ],
    "en": [
      "Connect with the moment."
    ]
  },
  "detective": {
    "fr": [
      "Chaque table a son histoire."
    ],
    "en": [
      "Every table has a story."
    ]
  },
  "espionage": {
    "fr": [
      "La discrétion est de mise."
    ],
    "en": [
      "Discretion is the rule."
    ]
  },
  "mafia": {
    "fr": [
      "Entre habitués et initiés."
    ],
    "en": [
      "Among regulars and insiders."
    ]
  },
  "asteroid": {
    "fr": [
      "Une halte dans la roche."
    ],
    "en": [
      "A stop in the rock."
    ]
  },
  "alien": {
    "fr": [
      "L’inconnu vous accueille."
    ],
    "en": [
      "The unknown welcomes you."
    ]
  },
  "galactic": {
    "fr": [
      "Sous les étoiles."
    ],
    "en": [
      "Beneath the stars."
    ]
  },
  "robotic": {
    "fr": [
      "Service de précision."
    ],
    "en": [
      "Precision service."
    ]
  },
  "cyberspace": {
    "fr": [
      "Connexion établie."
    ],
    "en": [
      "Connection established."
    ]
  },
  "organic": {
    "fr": [
      "Au rythme du vivant."
    ],
    "en": [
      "To the rhythm of life."
    ]
  },
  "cyberpunk": {
    "fr": [
      "L’évasion au-delà des néons."
    ],
    "en": [
      "Escape beyond the neon."
    ]
  },
  "wasteland": {
    "fr": [
      "Un répit dans la poussière."
    ],
    "en": [
      "A respite in the dust."
    ]
  },
  "verdant": {
    "fr": [
      "La vie reprend racine."
    ],
    "en": [
      "Life takes root again."
    ]
  },
  "glacial": {
    "fr": [
      "À l’abri du gel."
    ],
    "en": [
      "Shelter from the frost."
    ]
  },
  "nuclear-winter": {
    "fr": [
      "Une lumière dans la cendre."
    ],
    "en": [
      "A light in the ash."
    ]
  },
  "zombie": {
    "fr": [
      "Ici, on tient bon."
    ],
    "en": [
      "Here we hold on."
    ]
  },
  "scrap": {
    "fr": [
      "Rien ne se perd."
    ],
    "en": [
      "Nothing goes to waste."
    ]
  },
  "underground": {
    "fr": [
      "Loin du monde de la surface."
    ],
    "en": [
      "Far from the surface world."
    ]
  },
  "bunker": {
    "fr": [
      "En sécurité derrière les murs."
    ],
    "en": [
      "Safe behind the walls."
    ]
  },
  "rustic": {
    "fr": [
      "Au coin du feu."
    ],
    "en": [
      "By the hearth."
    ]
  },
  "noble": {
    "fr": [
      "Un moment de distinction."
    ],
    "en": [
      "A moment of distinction."
    ]
  },
  "shadow": {
    "fr": [
      "À l’abri des regards."
    ],
    "en": [
      "Away from prying eyes."
    ]
  },
  "scifi": {
    "fr": [
      "Entre deux voyages."
    ],
    "en": [
      "Between journeys."
    ]
  }
} as const;

export const comfort:Record<Tavern["standing"],Localized>={
 poor:{fr:"Présentation simple, avec les moyens du bord.",en:"Plain presentation using available resources."},
 modest:{fr:"Présentation sobre et fonctionnelle.",en:"Modest and practical presentation."},
 standard:{fr:"Présentation soignée et régulière.",en:"Careful and consistent presentation."},
 luxury:{fr:"Finition raffinée et attention particulière au confort.",en:"Refined finish and special attention to comfort."}
};
export const slogan:Record<TavernEra,Record<Language,readonly string[]>>={
 fantasy:{fr:["À chaque halte, son histoire.","Un répit avant l’aventure.","Au plaisir de se retrouver."],en:["Every stop has a story.","A respite before adventure.","A place to meet again."]},
 modern:{fr:["Une pause à votre rythme.","Le plaisir de se retrouver.","Votre rendez-vous du jour."],en:["A break at your pace.","The pleasure of meeting again.","Your daily meeting place."]},
 scifi:{fr:["Une escale entre deux horizons.","Bienvenue à bord.","Le prochain départ peut attendre."],en:["A stop between horizons.","Welcome aboard.","The next departure can wait."]},
 postapo:{fr:["Un instant de répit.","Ensemble, un jour de plus.","Une halte avant la prochaine route."],en:["A moment of respite.","Together, another day.","A stop before the next road."]}
};

export const furnitureData={
  "poor": {
    "fr": [
      "Des sièges récupérés sont disposés autour de tables simples.",
      "Le mobilier porte les traces de nombreuses réparations."
    ],
    "en": [
      "Salvaged seats surround simple tables.",
      "The furnishings bear signs of repeated repairs."
    ]
  },
  "modest": {
    "fr": [
      "Des sièges pratiques et des surfaces faciles à entretenir occupent l’espace.",
      "Le mobilier est fonctionnel et sans ornement superflu."
    ],
    "en": [
      "Practical seating and easy-to-clean surfaces fill the space.",
      "The furnishings are functional and free of excess ornament."
    ]
  },
  "standard": {
    "fr": [
      "Des sièges confortables sont répartis autour de tables entretenues.",
      "L’espace est organisé pour faciliter le service et la circulation."
    ],
    "en": [
      "Comfortable seating surrounds well-kept tables.",
      "The space is arranged for easy service and movement."
    ]
  },
  "luxury": {
    "fr": [
      "Des places généreusement espacées préservent l’intimité.",
      "Le mobilier aux finitions soignées offre un confort remarquable."
    ],
    "en": [
      "Generously spaced seats preserve privacy.",
      "Carefully finished furnishings offer exceptional comfort."
    ]
  }
} as const;
export const smellData={
  "fantasy": {
    "fr": [
      "Une odeur de cire et de bois flotte dans l’air.",
      "Des arômes d’herbes et de cuisine viennent des espaces de service."
    ],
    "en": [
      "Wax and wood scents linger in the air.",
      "Herb and cooking aromas drift from the service areas."
    ]
  },
  "modern": {
    "fr": [
      "Une légère odeur de café et de produits frais se mêle à l’air ambiant.",
      "Le lieu sent le mobilier entretenu et les préparations du jour."
    ],
    "en": [
      "A faint scent of coffee and fresh produce mingles with the air.",
      "The place smells of well-kept furnishings and daily preparations."
    ]
  },
  "scifi": {
    "fr": [
      "L’air filtré est presque inodore.",
      "Une discrète odeur de matériaux techniques accompagne la ventilation."
    ],
    "en": [
      "Filtered air is almost odorless.",
      "A faint scent of technical materials accompanies the ventilation."
    ]
  },
  "postapo": {
    "fr": [
      "L’air porte l’odeur des matériaux réparés.",
      "Une odeur de poussière et de provisions flotte dans les passages."
    ],
    "en": [
      "The air carries the scent of repaired materials.",
      "Dust and supply scents linger in the passages."
    ]
  }
} as const;
