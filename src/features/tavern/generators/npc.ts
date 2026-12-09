export const npcData={
  "fantasy": {
    "male": "Alaric|Borin|Soren|Tavin|Kael|Silas|Darian|Orin|Bren|Nolan",
    "female": "Mira|Nessa|Maelis|Liora|Edda|Runa|Ysolde|Tessa|Vela|Iria",
    "neutral": "Ari|Ren|Sol|Ash",
    "surname": "Brisefer|Cendrebois|Riveclaire|Pierregrise|Luneveille|Sombreval|Hautpont|Feuilledor|Ventroux|Brumelac|Ferblanc|Rochebrune",
    "surnameEN": "Ironbreak|Ashwood|Clearwater|Greystone|Moonwatch|Darkvale|Highbridge|Goldleaf|Redwind|Mistlake|Whiteiron|Brownrock",
    "visitor": [
      "Marchand|Chasseur|Artisan|Messager|Mercenaire|Barde|Pèlerin|Érudit|Marin|Guérisseur|Charretier|Herboriste",
      "Merchant|Hunter|Artisan|Messenger|Mercenary|Bard|Pilgrim|Scholar|Sailor|Healer|Cart driver|Herbalist"
    ],
    "regular": [
      "Artisan|Marchand local|Garde retraité|Musicien|Forgeron|Meunier",
      "Artisan|Local merchant|Retired guard|Musician|Smith|Miller"
    ]
  },
  "modern": {
    "male": "Gabriel|Lucas|Adam|Hugo|Victor|Noah|Louis|Samuel|Arthur|Élias",
    "female": "Emma|Léa|Nina|Alice|Camille|Sarah|Inès|Anna|Julia|Lina",
    "neutral": "Alex|Charlie|Sasha|Morgan|Noa",
    "surname": "Martin|Bernard|Dubois|Moreau|Laurent|Garcia|Leroy|Roux|Petit|Mercier",
    "surnameEN": "Smith|Jones|Brown|Taylor|Wilson|Garcia|Lee|Walker|Young|Morgan",
    "visitor": [
      "Journaliste|Chauffeur|Technicien|Étudiant|Photographe|Commercial|Détective|Touriste|Livreur|Médecin",
      "Journalist|Driver|Technician|Student|Photographer|Salesperson|Detective|Tourist|Courier|Doctor"
    ],
    "regular": [
      "Commerçant|Employé de bureau|Retraité|Ouvrier|Artiste|Professeur",
      "Shopkeeper|Office worker|Retiree|Worker|Artist|Teacher"
    ]
  },
  "scifi": {
    "male": "Jax|Kellan|Rian|Dax|Voss|Tarek|Ivo|Cyran|Zev|Orion",
    "female": "Lyra|Nova|Vexa|Astra|Sera|Nyx|Iona|Zara|Kira|Elara",
    "neutral": "Echo|Zero|Sol|Vex|Kai",
    "surname": "Vega|Kestrel|Nexus|Talon|Sato|Voss|Kepler|Drift|Zenith|Cross",
    "surnameEN": "Vega|Kestrel|Nexus|Talon|Sato|Voss|Kepler|Drift|Zenith|Cross",
    "visitor": [
      "Pilote|Ingénieur orbital|Xénobiologiste|Contrebandier|Technicien de drones|Cartographe stellaire|Diplomate|Mineur d’astéroïdes",
      "Pilot|Orbital engineer|Xenobiologist|Smuggler|Drone technician|Star cartographer|Diplomat|Asteroid miner"
    ],
    "regular": [
      "Mécanicien|Opérateur de sas|Agent de station|Informaticien|Docker orbital|Médecin de bord",
      "Mechanic|Airlock operator|Station agent|Programmer|Orbital docker|Ship doctor"
    ]
  },
  "postapo": {
    "male": "Rex|Milo|Axel|Silas|Dune|Cole|Ike|Jude|Finn|Ash",
    "female": "Raven|Luna|Mara|Ivy|June|Skye|Hope|Nora|Vera|Ada",
    "neutral": "Dust|Patch|Storm|Rook|Fox",
    "surname": "Cendre|Rouille|Silex|Braise|Brèche|Poussière|Givre|Roche|Ronce|Écho",
    "surnameEN": "Ash|Rust|Flint|Ember|Breach|Dust|Frost|Stone|Briar|Echo",
    "visitor": [
      "Récupérateur|Éclaireur|Nomade|Messager|Marchand de troc|Mécanicien|Chercheur d’eau|Secouriste",
      "Scavenger|Scout|Nomad|Courier|Barter trader|Mechanic|Water finder|Medic"
    ],
    "regular": [
      "Gardien d’abri|Réparateur|Cultivateur|Veilleur|Filtreur d’eau|Intendant",
      "Shelter guard|Repairer|Grower|Lookout|Water filter operator|Quartermaster"
    ]
  }
} as const;
export const themeNames:Readonly<Record<string,readonly [string,string]>>={
  "viking": [
    "Erik|Leif|Harald",
    "Astrid|Freya|Sigrid"
  ],
  "asian": [
    "Ren|Haru|Jin",
    "Mei|Aiko|Lin"
  ],
  "aztec": [
    "Tenoch|Itzcóatl|Cuauhtémoc",
    "Xóchitl|Citlali|Metztli"
  ],
  "dwarven": [
    "Thorin|Dorin|Balin",
    "Dagna|Helga|Frida"
  ],
  "elven": [
    "Elarion|Thalion|Aerendil",
    "Aelwen|Lethiel|Sylvara"
  ],
  "pirate": [
    "Drake|Flint|Jack",
    "Anne|Mary|Bonny"
  ],
  "gladiator": [
    "Marcus|Cassius|Lucius",
    "Livia|Julia|Valeria"
  ],
  "desert": [
    "Idris|Amir|Samir",
    "Amira|Nour|Layla"
  ],
  "robotic": [
    "R-7|AX-4|K-12",
    "LY-9|VA-3|SE-8"
  ],
  "cyberpunk": [
    "Cipher|Dex|Kane",
    "Vex|Jade|Nyx"
  ],
  "bunker": [
    "Seth|Wade|Cole",
    "Ada|Ruth|Vera"
  ],
  "medieval": [
    "Gareth|Roland|Hugo",
    "Agnès|Isolde|Alienor"
  ],
  "gothic": [
    "Edgar|Lucien|Victor",
    "Lenore|Mina|Carmilla"
  ],
  "steampunk": [
    "Jules|Ambrose|Arthur",
    "Ada|Clara|Agatha"
  ],
  "barbarian": [
    "Ulf|Tor|Bran",
    "Yrsa|Svala|Runa"
  ],
  "metropolis": [
    "Gabriel|Lucas|Adam",
    "Emma|Léa|Nina"
  ],
  "industrial": [
    "Émile|Louis|Oscar",
    "Louise|Jeanne|Rosa"
  ],
  "1920s": [
    "Louis|Henri|Marcel",
    "Joséphine|Louise|Suzanne"
  ],
  "1950s": [
    "James|Robert|Frank",
    "Betty|Doris|Mary"
  ],
  "1980s": [
    "Michael|Kevin|David",
    "Jennifer|Samantha|Lisa"
  ],
  "1990s": [
    "Thomas|Alexandre|Julien",
    "Laura|Julie|Sarah"
  ],
  "2000s": [
    "Hugo|Maxime|Lucas",
    "Chloé|Léa|Manon"
  ],
  "detective": [
    "Philip|Sam|Hector",
    "Vera|Nora|Vivian"
  ],
  "espionage": [
    "Ian|Adrian|Victor",
    "Anna|Nadia|Eva"
  ],
  "mafia": [
    "Antonio|Marco|Luca",
    "Sofia|Elena|Rosa"
  ],
  "asteroid": [
    "Kepler|Jax|Tarek",
    "Vega|Astra|Iona"
  ],
  "alien": [
    "Zor|Keth|Ulan",
    "Nira|Vela|Syra"
  ],
  "galactic": [
    "Orion|Kellan|Rian",
    "Lyra|Nova|Elara"
  ],
  "cyberspace": [
    "Byte|Proxy|Link",
    "Pixel|Ada|Echo"
  ],
  "organic": [
    "Cyran|Ivo|Soma",
    "Iona|Elara|Myra"
  ],
  "wasteland": [
    "Rex|Dune|Cole",
    "Mara|Raven|June"
  ],
  "verdant": [
    "Finn|Rowan|Ash",
    "Ivy|Fern|Willow"
  ],
  "glacial": [
    "Ike|Finn|Kane",
    "Skye|Nora|Eira"
  ],
  "nuclear-winter": [
    "Jude|Axel|Cole",
    "Hope|Ada|Vera"
  ],
  "zombie": [
    "Milo|Rex|Silas",
    "Mara|June|Raven"
  ],
  "scrap": [
    "Axel|Bolt|Rex",
    "Patch|Rivet|Mara"
  ],
  "underground": [
    "Cole|Jude|Rook",
    "Nora|Vera|Ada"
  ],
  "rustic": [
    "Alaric|Borin|Orin",
    "Mira|Nessa|Edda"
  ],
  "noble": [
    "Darian|Gareth|Alaric",
    "Ysolde|Liora|Maelis"
  ],
  "shadow": [
    "Silas|Soren|Kael",
    "Vela|Nessa|Iria"
  ],
  "scifi": [
    "Jax|Voss|Orion",
    "Nova|Lyra|Kira"
  ]
};
export const commonNpc={
  "personalities": {
    "fr": [
      "Curieux",
      "Réservé",
      "Bavard",
      "Prudent",
      "Généreux",
      "Méfiant",
      "Ambitieux",
      "Loyal",
      "Rancunier",
      "Jovial",
      "Superstitieux",
      "Fier",
      "Altruiste",
      "Impulsif",
      "Diplomate",
      "Observateur",
      "Franc",
      "Patient",
      "Ironique",
      "Créatif"
    ],
    "en": [
      "Curious",
      "Reserved",
      "Talkative",
      "Cautious",
      "Generous",
      "Distrustful",
      "Ambitious",
      "Loyal",
      "Resentful",
      "Cheerful",
      "Superstitious",
      "Proud",
      "Altruistic",
      "Impulsive",
      "Diplomatic",
      "Observant",
      "Frank",
      "Patient",
      "Ironic",
      "Creative"
    ]
  },
  "moods": {
    "fr": [
      "Fatigué",
      "Enthousiaste",
      "Inquiet",
      "Détendu",
      "Agacé",
      "Nostalgique",
      "Pressé",
      "Mélancolique",
      "Soulagé",
      "Distrait",
      "Concentré",
      "Amusé",
      "Surpris",
      "Tendu",
      "Optimiste",
      "Songeur"
    ],
    "en": [
      "Tired",
      "Excited",
      "Worried",
      "Relaxed",
      "Annoyed",
      "Nostalgic",
      "Hurried",
      "Melancholy",
      "Relieved",
      "Distracted",
      "Focused",
      "Amused",
      "Surprised",
      "Tense",
      "Optimistic",
      "Thoughtful"
    ]
  },
  "secrets": {
    "fr": [
      "Cache une dette importante.",
      "Voyage sous un faux nom.",
      "Cherche un proche disparu.",
      "A entendu une conversation compromettante.",
      "Possède un objet qu’il craint de perdre.",
      "Attend un message codé.",
      "Évite un ancien associé.",
      "N’a aucun secret particulier."
    ],
    "en": [
      "Conceals a large debt.",
      "Travels under an assumed name.",
      "Seeks a missing relative.",
      "Overheard a compromising conversation.",
      "Owns an object they fear losing.",
      "Awaits a coded message.",
      "Avoids a former associate.",
      "Has no particular secret."
    ]
  }
} as const;
export const physical={
  "age": {
    "fr": [
      "Jeune adulte",
      "Adulte",
      "D’âge mûr",
      "D’apparence âgée"
    ],
    "en": [
      "Young adult",
      "Adult",
      "Middle-aged",
      "Elderly-looking"
    ]
  },
  "height": {
    "fr": [
      "de petite taille",
      "de taille moyenne",
      "de grande taille"
    ],
    "en": [
      "short",
      "of average height",
      "tall"
    ]
  },
  "build": {
    "fr": [
      "à la silhouette élancée",
      "à la carrure robuste",
      "à la silhouette fine",
      "à la constitution trapue"
    ],
    "en": [
      "with a slender build",
      "with a sturdy build",
      "with a slight build",
      "with a stocky build"
    ]
  },
  "hair": {
    "fr": [
      "cheveux courts",
      "cheveux longs attachés",
      "cheveux bouclés",
      "cheveux rasés",
      "cheveux grisonnants"
    ],
    "en": [
      "short hair",
      "long tied hair",
      "curly hair",
      "shaved hair",
      "greying hair"
    ]
  },
  "eyes": {
    "fr": [
      "yeux sombres",
      "yeux clairs",
      "yeux noisette",
      "yeux gris",
      "regard vif"
    ],
    "en": [
      "dark eyes",
      "light eyes",
      "hazel eyes",
      "grey eyes",
      "alert gaze"
    ]
  },
  "detail": {
    "fr": [
      "Le regard est vif et les cheveux soigneusement attachés.",
      "Un sourire discret adoucit des traits marqués.",
      "Les mains portent quelques petites cicatrices anciennes.",
      "Des yeux attentifs et des traits délicats attirent le regard.",
      "Une mèche indisciplinée et une voix douce complètent le portrait.",
      "Les traits sont fatigués mais le regard reste attentif."
    ],
    "en": [
      "Alert eyes and neatly tied hair stand out.",
      "A discreet smile softens weathered features.",
      "Their hands bear a few old scars.",
      "Attentive eyes and delicate features catch the eye.",
      "An unruly lock of hair and a soft voice complete the portrait.",
      "Their features are tired but their gaze remains attentive."
    ]
  }
} as const;
export const clothing={
  "fantasy": {
    "fr": [
      "Une tunique de lin et des bottes de cuir.",
      "Un manteau de voyage et une ceinture de tissu.",
      "Une chemise de laine et une cape."
    ],
    "en": [
      "A linen tunic and leather boots.",
      "A travel cloak and cloth belt.",
      "A wool shirt and cape."
    ]
  },
  "modern": {
    "fr": [
      "Une veste et un pantalon de ville.",
      "Un jean et une chemise.",
      "Un manteau et des chaussures de ville."
    ],
    "en": [
      "A jacket and smart trousers.",
      "Jeans and a shirt.",
      "A coat and city shoes."
    ]
  },
  "scifi": {
    "fr": [
      "Une combinaison technique avec des attaches modulaires.",
      "Une veste utilitaire et un bracelet électronique.",
      "Une tenue de bord et des chaussures renforcées."
    ],
    "en": [
      "A technical suit with modular fasteners.",
      "A utility jacket and electronic bracelet.",
      "A ship uniform and reinforced shoes."
    ]
  },
  "postapo": {
    "fr": [
      "Un manteau réparé et des bottes renforcées.",
      "Une veste de récupération avec des poches cousues.",
      "Des vêtements superposés et un sac usé."
    ],
    "en": [
      "A patched coat and reinforced boots.",
      "A salvaged jacket with sewn pockets.",
      "Layered clothing and a worn bag."
    ]
  }
} as const;
export const eraSecrets={
  "fantasy": {
    "fr": [
      "Dissimule une carte d’un sanctuaire oublié.",
      "Doit une faveur à une guilde.",
      "A trouvé un objet enchanté."
    ],
    "en": [
      "Hides a map of a forgotten shrine.",
      "Owes a guild a favor.",
      "Found an enchanted object."
    ]
  },
  "modern": {
    "fr": [
      "Conserve une preuve compromettante.",
      "A découvert une fraude au travail.",
      "Cherche un témoin disparu."
    ],
    "en": [
      "Keeps compromising evidence.",
      "Discovered fraud at work.",
      "Seeks a missing witness."
    ]
  },
  "scifi": {
    "fr": [
      "Possède un code d’accès non déclaré.",
      "Cache un message extraterrestre.",
      "A identifié un signal interdit."
    ],
    "en": [
      "Has an undeclared access code.",
      "Hides an extraterrestrial message.",
      "Identified a forbidden signal."
    ]
  },
  "postapo": {
    "fr": [
      "Connaît une réserve de nourriture cachée.",
      "Dissimule une voie sûre entre deux abris.",
      "A trouvé un filtre encore fonctionnel."
    ],
    "en": [
      "Knows a hidden food cache.",
      "Hides a safe route between shelters.",
      "Found a working filter."
    ]
  }
} as const;

export const clothingStanding={
  "poor": {
    "fr": "La tenue est usée et a été réparée à plusieurs reprises.",
    "en": "The outfit is worn and has been repaired repeatedly."
  },
  "modest": {
    "fr": "La tenue est simple, propre et pratique.",
    "en": "The outfit is simple, clean and practical."
  },
  "standard": {
    "fr": "La tenue est entretenue, avec des accessoires discrets.",
    "en": "The outfit is well-kept, with understated accessories."
  },
  "luxury": {
    "fr": "La tenue comporte des finitions raffinées et des accessoires soignés.",
    "en": "The outfit features refined finishing and carefully chosen accessories."
  }
} as const;
