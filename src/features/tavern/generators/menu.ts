import type {Tavern,TavernCategory,TavernEra,TavernKind,FormulaCourse} from "../tavernModel.ts";
import type {TavernTheme} from "../tavernMediaModel.ts";
import type {Localized} from "./types.ts";
export type MenuRecord={id:string;category:Exclude<TavernCategory,"formula">;name:Localized;description:Localized;copper:number;capacity?:number;standings?:readonly Tavern["standing"][];course?:Exclude<FormulaCourse,"beverage">;themes?:readonly TavernTheme[];kinds?:readonly TavernKind[]};
export const menuData:Readonly<Record<TavernEra,readonly MenuRecord[]>>={
  "fantasy": [
    {
      "category": "meal",
      "name": {
        "fr": "Ragoût de gibier",
        "en": "Game stew"
      },
      "description": {
        "fr": "Mijoté au feu avec des racines.",
        "en": "Slow-cooked over a fire with roots."
      },
      "copper": 42,
      "course": "main",
      "id": "fantasy-game-stew"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Tourte aux champignons",
        "en": "Mushroom pie"
      },
      "description": {
        "fr": "Pâte dorée et champignons forestiers.",
        "en": "Golden pastry and woodland mushrooms."
      },
      "copper": 35,
      "course": "main",
      "id": "fantasy-mushroom-pie"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Truite rôtie",
        "en": "Roast trout"
      },
      "description": {
        "fr": "Poisson grillé aux herbes.",
        "en": "Grilled fish with herbs."
      },
      "copper": 55,
      "course": "main",
      "id": "fantasy-roast-trout"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Soupe de lentilles",
        "en": "Lentil soup"
      },
      "description": {
        "fr": "Bol chaud de lentilles.",
        "en": "A warm bowl of lentils."
      },
      "copper": 18,
      "course": "starter",
      "id": "fantasy-lentil-soup"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Poulet aux herbes",
        "en": "Herb chicken"
      },
      "description": {
        "fr": "Volaille rôtie et herbes.",
        "en": "Roast poultry and herbs."
      },
      "copper": 48,
      "course": "main",
      "id": "fantasy-herb-chicken"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Pain et fromage",
        "en": "Bread and cheese"
      },
      "description": {
        "fr": "Pain frais et fromage fermier.",
        "en": "Fresh bread and farmhouse cheese."
      },
      "copper": 12,
      "course": "starter",
      "id": "fantasy-bread-and-cheese"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Hydromel",
        "en": "Mead"
      },
      "description": {
        "fr": "Fermentation douce de miel.",
        "en": "Sweet fermented honey."
      },
      "copper": 15,
      "id": "fantasy-mead"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Bière brune",
        "en": "Dark ale"
      },
      "description": {
        "fr": "Malt torréfié et mousse généreuse.",
        "en": "Roasted malt and a generous head."
      },
      "copper": 9,
      "id": "fantasy-dark-ale"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Cidre",
        "en": "Cider"
      },
      "description": {
        "fr": "Pommes pressées et fermentées.",
        "en": "Pressed and fermented apples."
      },
      "copper": 12,
      "id": "fantasy-cider"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Vin épicé",
        "en": "Spiced wine"
      },
      "description": {
        "fr": "Vin infusé d’épices.",
        "en": "Wine infused with spices."
      },
      "copper": 24,
      "id": "fantasy-spiced-wine"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Tisane",
        "en": "Herbal tea"
      },
      "description": {
        "fr": "Herbes infusées dans l’eau chaude.",
        "en": "Herbs steeped in hot water."
      },
      "copper": 5,
      "id": "fantasy-herbal-tea"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Jus de baies",
        "en": "Berry juice"
      },
      "description": {
        "fr": "Baies pressées.",
        "en": "Pressed berries."
      },
      "copper": 8,
      "id": "fantasy-berry-juice"
    },
    {
      "category": "room",
      "name": {
        "fr": "Lit en dortoir",
        "en": "Dormitory bed"
      },
      "description": {
        "fr": "Couchage dans une salle commune.",
        "en": "Bed in a communal hall."
      },
      "copper": 35,
      "capacity": 6,
      "id": "fantasy-dormitory-bed"
    },
    {
      "category": "room",
      "name": {
        "fr": "Chambre simple",
        "en": "Single room"
      },
      "description": {
        "fr": "Lit simple et coffre individuel.",
        "en": "Single bed and individual chest."
      },
      "copper": 90,
      "capacity": 1,
      "id": "fantasy-single-room"
    },
    {
      "category": "room",
      "name": {
        "fr": "Chambre double",
        "en": "Double room"
      },
      "description": {
        "fr": "Deux places et un espace privé.",
        "en": "Two beds in a private space."
      },
      "copper": 150,
      "capacity": 2,
      "id": "fantasy-double-room"
    },
    {
      "category": "room",
      "name": {
        "fr": "Suite de voyage",
        "en": "Traveler's suite"
      },
      "description": {
        "fr": "Pièce spacieuse avec coin repos.",
        "en": "Spacious room with seating."
      },
      "copper": 230,
      "capacity": 2,
      "id": "fantasy-traveler-s-suite"
    },
    {
      "category": "room",
      "name": {
        "fr": "Alcôve privée",
        "en": "Private alcove"
      },
      "description": {
        "fr": "Couchage séparé par une cloison.",
        "en": "Bed behind a partition."
      },
      "copper": 110,
      "capacity": 1,
      "id": "fantasy-private-alcove"
    },
    {
      "category": "service",
      "name": {
        "fr": "Bain chaud",
        "en": "Hot bath"
      },
      "description": {
        "fr": "Cuve d’eau chauffée au feu.",
        "en": "Tub of fire-heated water."
      },
      "copper": 20,
      "id": "fantasy-hot-bath"
    },
    {
      "category": "service",
      "name": {
        "fr": "Écurie",
        "en": "Stabling"
      },
      "description": {
        "fr": "Place à l’abri pour une monture.",
        "en": "Sheltered space for a mount."
      },
      "copper": 15,
      "id": "fantasy-stabling"
    },
    {
      "category": "service",
      "name": {
        "fr": "Lessive",
        "en": "Laundry"
      },
      "description": {
        "fr": "Nettoyage des vêtements.",
        "en": "Clothing cleaning."
      },
      "copper": 12,
      "id": "fantasy-laundry"
    },
    {
      "category": "service",
      "name": {
        "fr": "Réparation de vêtements",
        "en": "Clothing repairs"
      },
      "description": {
        "fr": "Raccommodage de tissu usé.",
        "en": "Mending worn fabric."
      },
      "copper": 30,
      "id": "fantasy-clothing-repairs"
    },
    {
      "category": "service",
      "name": {
        "fr": "Garde de bagages",
        "en": "Luggage storage"
      },
      "description": {
        "fr": "Dépôt gardé des effets personnels.",
        "en": "Guarded luggage storage."
      },
      "copper": 10,
      "id": "fantasy-luggage-storage"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Galette de seigle",
        "en": "Rye flatbread"
      },
      "description": {
        "fr": "Galette chaude au beurre.",
        "en": "Warm buttered flatbread."
      },
      "copper": 16,
      "course": "starter",
      "themes": [
        "viking",
        "barbarian"
      ],
      "id": "fantasy-rye-flatbread"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Riz aux légumes",
        "en": "Vegetable rice"
      },
      "description": {
        "fr": "Riz parfumé et légumes sautés.",
        "en": "Fragrant rice and stir-fried vegetables."
      },
      "copper": 24,
      "course": "main",
      "themes": [
        "asian"
      ],
      "id": "fantasy-vegetable-rice"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Tarte aux pommes",
        "en": "Apple tart"
      },
      "description": {
        "fr": "Pâte croustillante et pommes cuites.",
        "en": "Crisp pastry and baked apples."
      },
      "copper": 18,
      "course": "dessert",
      "id": "fantasy-apple-tart"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Poires au miel",
        "en": "Honey pears"
      },
      "description": {
        "fr": "Poires pochées au miel.",
        "en": "Pears poached in honey."
      },
      "copper": 16,
      "course": "dessert",
      "id": "fantasy-honey-pears"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Soupe de légumes",
        "en": "Vegetable soup"
      },
      "description": {
        "fr": "Bouillon de légumes frais.",
        "en": "Fresh vegetable broth."
      },
      "copper": 12,
      "course": "starter",
      "id": "fantasy-vegetable-soup"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Élixir pétillant",
        "en": "Sparkling elixir"
      },
      "description": {
        "fr": "Breuvage aromatique sans effet magique.",
        "en": "Aromatic drink with no magical effect."
      },
      "copper": 22,
      "kinds": [
        "potion-bar"
      ],
      "id": "fantasy-sparkling-elixir"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Rhum ambré",
        "en": "Amber rum"
      },
      "description": {
        "fr": "Rhum vieilli en fût.",
        "en": "Barrel-aged rum."
      },
      "copper": 28,
      "themes": [
        "pirate"
      ],
      "id": "fantasy-amber-rum"
    },
    {
      "category": "service",
      "name": {
        "fr": "Affûtage",
        "en": "Sharpening"
      },
      "description": {
        "fr": "Entretien d’un outil ou d’une lame.",
        "en": "Maintenance of a tool or blade."
      },
      "copper": 35,
      "themes": [
        "dwarven"
      ],
      "id": "fantasy-sharpening"
    },
    {
      "id": "fantasy-stable-straw",
      "category": "room",
      "name": {
        "fr": "Lit de paille à l’écurie",
        "en": "Stable straw bed"
      },
      "description": {
        "fr": "Couchage individuel dans la paille.",
        "en": "Individual straw bedding."
      },
      "copper": 3,
      "capacity": 1,
      "standings": [
        "poor",
        "modest"
      ]
    },
    {
      "id": "fantasy-tent-small",
      "category": "room",
      "name": {
        "fr": "Emplacement pour tente (1–2 personnes)",
        "en": "Tent pitch (1–2 guests)"
      },
      "description": {
        "fr": "Terrain pour une petite tente.",
        "en": "Ground for a small tent."
      },
      "copper": 5,
      "capacity": 2,
      "standings": [
        "poor",
        "modest"
      ]
    },
    {
      "id": "fantasy-tent-medium",
      "category": "room",
      "name": {
        "fr": "Emplacement pour tente (3–4 personnes)",
        "en": "Tent pitch (3–4 guests)"
      },
      "description": {
        "fr": "Terrain pour une tente moyenne.",
        "en": "Ground for a medium tent."
      },
      "copper": 9,
      "capacity": 4,
      "standings": [
        "poor",
        "modest"
      ]
    },
    {
      "id": "fantasy-tent-large",
      "category": "room",
      "name": {
        "fr": "Emplacement pour tente (5–8 personnes)",
        "en": "Tent pitch (5–8 guests)"
      },
      "description": {
        "fr": "Terrain pour une grande tente.",
        "en": "Ground for a large tent."
      },
      "copper": 15,
      "capacity": 8,
      "standings": [
        "poor",
        "modest"
      ]
    },
    {
      "id": "fantasy-barley-pottage",
      "category": "meal",
      "name": {
        "fr": "Potage d’orge",
        "en": "Barley pottage"
      },
      "description": {
        "fr": "Orge, poireaux et bouillon.",
        "en": "Barley, leeks and broth."
      },
      "copper": 7,
      "course": "starter"
    },
    {
      "id": "fantasy-venison-skewer",
      "category": "meal",
      "name": {
        "fr": "Brochettes de cerf",
        "en": "Venison skewers"
      },
      "description": {
        "fr": "Gibier grillé au feu.",
        "en": "Fire-grilled game."
      },
      "copper": 25,
      "course": "main"
    },
    {
      "id": "fantasy-apple-honey",
      "category": "meal",
      "name": {
        "fr": "Pommes au miel",
        "en": "Honey apples"
      },
      "description": {
        "fr": "Pommes rôties au miel.",
        "en": "Honey-roasted apples."
      },
      "copper": 8,
      "course": "dessert"
    },
    {
      "id": "fantasy-dwarven-bread",
      "category": "meal",
      "name": {
        "fr": "Pain noir nain",
        "en": "Dwarven black bread"
      },
      "description": {
        "fr": "Pain dense aux graines.",
        "en": "Dense seeded bread."
      },
      "copper": 12,
      "course": "starter",
      "themes": [
        "dwarven"
      ]
    },
    {
      "id": "fantasy-elven-herbs",
      "category": "meal",
      "name": {
        "fr": "Salade sylvestre",
        "en": "Woodland salad"
      },
      "description": {
        "fr": "Herbes et fruits des bois.",
        "en": "Herbs and woodland fruits."
      },
      "copper": 18,
      "course": "starter",
      "themes": [
        "elven"
      ]
    },
    {
      "id": "fantasy-juniper-spirit",
      "category": "drink",
      "name": {
        "fr": "Eau-de-vie de genièvre",
        "en": "Juniper spirit"
      },
      "description": {
        "fr": "Alcool sec aux baies de genièvre.",
        "en": "Dry juniper spirit."
      },
      "copper": 22
    },
    {
      "id": "fantasy-spiced-tea",
      "category": "drink",
      "name": {
        "fr": "Thé aux épices",
        "en": "Spiced tea"
      },
      "description": {
        "fr": "Infusion chaude et parfumée.",
        "en": "Warm aromatic infusion."
      },
      "copper": 8
    },
    {
      "id": "fantasy-dwarven-stout",
      "category": "drink",
      "name": {
        "fr": "Stout des mines",
        "en": "Miner's stout"
      },
      "description": {
        "fr": "Bière noire corsée.",
        "en": "Strong dark beer."
      },
      "copper": 25,
      "themes": [
        "dwarven"
      ]
    },
    {
      "id": "fantasy-elven-cordial",
      "category": "drink",
      "name": {
        "fr": "Cordial de fleurs",
        "en": "Flower cordial"
      },
      "description": {
        "fr": "Sirop floral sans alcool.",
        "en": "Alcohol-free flower syrup."
      },
      "copper": 15,
      "themes": [
        "elven"
      ]
    },
    {
      "id": "fantasy-boot-repair",
      "category": "service",
      "name": {
        "fr": "Réparation de bottes",
        "en": "Boot repair"
      },
      "description": {
        "fr": "Remise en état de chaussures.",
        "en": "Repair of footwear."
      },
      "copper": 12
    },
    {
      "id": "fantasy-armor-repair",
      "category": "service",
      "name": {
        "fr": "Réparation d’armure",
        "en": "Armor repair"
      },
      "description": {
        "fr": "Entretien des fixations et pièces.",
        "en": "Maintenance of straps and plates."
      },
      "copper": 35
    },
    {
      "id": "fantasy-map-copy",
      "category": "service",
      "name": {
        "fr": "Copie de carte",
        "en": "Map copying"
      },
      "description": {
        "fr": "Reproduction d’un itinéraire connu.",
        "en": "Copy of a known route."
      },
      "copper": 25
    },
    {
      "id": "fantasy-horse-groom",
      "category": "service",
      "name": {
        "fr": "Pansage de monture",
        "en": "Mount grooming"
      },
      "description": {
        "fr": "Soins, eau et nourriture.",
        "en": "Grooming, water and feed."
      },
      "copper": 10
    },
    {
      "id": "fantasy-sail-repair",
      "category": "service",
      "name": {
        "fr": "Réparation de voile",
        "en": "Sail repair"
      },
      "description": {
        "fr": "Rapiéçage de toile et cordage.",
        "en": "Canvas and rope repairs."
      },
      "copper": 25,
      "themes": [
        "pirate"
      ]
    }
  ],
  "modern": [
    {
      "category": "meal",
      "name": {
        "fr": "Burger maison",
        "en": "House burger"
      },
      "description": {
        "fr": "Pain grillé, garniture et sauce maison.",
        "en": "Toasted bun, filling and house sauce."
      },
      "copper": 42,
      "course": "main",
      "id": "modern-house-burger"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Pâtes du jour",
        "en": "Daily pasta"
      },
      "description": {
        "fr": "Pâtes et sauce du jour.",
        "en": "Pasta with the daily sauce."
      },
      "copper": 35,
      "course": "main",
      "id": "modern-daily-pasta"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Salade composée",
        "en": "Mixed salad"
      },
      "description": {
        "fr": "Légumes frais et garnitures.",
        "en": "Fresh vegetables and toppings."
      },
      "copper": 55,
      "course": "starter",
      "id": "modern-mixed-salad"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Sandwich grillé",
        "en": "Grilled sandwich"
      },
      "description": {
        "fr": "Pain chaud et garniture grillée.",
        "en": "Hot bread with grilled filling."
      },
      "copper": 18,
      "course": "main",
      "id": "modern-grilled-sandwich"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Poulet rôti",
        "en": "Roast chicken"
      },
      "description": {
        "fr": "Volaille rôtie et accompagnement.",
        "en": "Roast poultry with a side."
      },
      "copper": 48,
      "course": "main",
      "id": "modern-roast-chicken"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Pizza",
        "en": "Pizza"
      },
      "description": {
        "fr": "Pâte garnie cuite au four.",
        "en": "Oven-baked topped dough."
      },
      "copper": 12,
      "course": "main",
      "id": "modern-pizza"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Café",
        "en": "Coffee"
      },
      "description": {
        "fr": "Café fraîchement préparé.",
        "en": "Freshly brewed coffee."
      },
      "copper": 15,
      "id": "modern-coffee"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Limonade",
        "en": "Lemonade"
      },
      "description": {
        "fr": "Boisson pétillante citronnée.",
        "en": "Sparkling lemon drink."
      },
      "copper": 9,
      "id": "modern-lemonade"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Jus d'orange",
        "en": "Orange juice"
      },
      "description": {
        "fr": "Jus d’agrumes pressé.",
        "en": "Freshly pressed citrus juice."
      },
      "copper": 12,
      "id": "modern-orange-juice"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Bière pression",
        "en": "Draft beer"
      },
      "description": {
        "fr": "Bière servie fraîche à la pression.",
        "en": "Cold draft beer."
      },
      "copper": 24,
      "id": "modern-draft-beer"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Cocktail sans alcool",
        "en": "Mocktail"
      },
      "description": {
        "fr": "Mélange de jus et sirops sans alcool.",
        "en": "Alcohol-free juice and syrup mix."
      },
      "copper": 5,
      "id": "modern-mocktail"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Thé glacé",
        "en": "Iced tea"
      },
      "description": {
        "fr": "Thé infusé servi froid.",
        "en": "Brewed tea served cold."
      },
      "copper": 8,
      "id": "modern-iced-tea"
    },
    {
      "category": "room",
      "name": {
        "fr": "Chambre simple",
        "en": "Single room"
      },
      "description": {
        "fr": "Lit individuel et sanitaires.",
        "en": "Single bed and bathroom."
      },
      "copper": 90,
      "capacity": 1,
      "id": "modern-single-room"
    },
    {
      "category": "room",
      "name": {
        "fr": "Chambre double",
        "en": "Double room"
      },
      "description": {
        "fr": "Deux couchages et sanitaires.",
        "en": "Two sleeping places and bathroom."
      },
      "copper": 150,
      "capacity": 2,
      "id": "modern-double-room"
    },
    {
      "category": "room",
      "name": {
        "fr": "Suite",
        "en": "Suite"
      },
      "description": {
        "fr": "Espace de séjour et chambre privée.",
        "en": "Living area and private bedroom."
      },
      "copper": 280,
      "capacity": 2,
      "id": "modern-suite"
    },
    {
      "category": "room",
      "name": {
        "fr": "Chambre familiale",
        "en": "Family room"
      },
      "description": {
        "fr": "Plusieurs couchages pour un groupe.",
        "en": "Multiple beds for a group."
      },
      "copper": 210,
      "capacity": 4,
      "id": "modern-family-room"
    },
    {
      "category": "room",
      "name": {
        "fr": "Lit partagé",
        "en": "Shared bed"
      },
      "description": {
        "fr": "Lit individuel en espace partagé.",
        "en": "Individual bed in shared space."
      },
      "copper": 35,
      "capacity": 1,
      "id": "modern-shared-bed"
    },
    {
      "category": "service",
      "name": {
        "fr": "Parking",
        "en": "Parking"
      },
      "description": {
        "fr": "Emplacement pour un véhicule.",
        "en": "Space for one vehicle."
      },
      "copper": 20,
      "id": "modern-parking"
    },
    {
      "category": "service",
      "name": {
        "fr": "Consigne",
        "en": "Luggage storage"
      },
      "description": {
        "fr": "Dépôt temporaire de bagages.",
        "en": "Temporary luggage deposit."
      },
      "copper": 15,
      "id": "modern-luggage-storage"
    },
    {
      "category": "service",
      "name": {
        "fr": "Blanchisserie",
        "en": "Laundry"
      },
      "description": {
        "fr": "Lavage et séchage du linge.",
        "en": "Washing and drying laundry."
      },
      "copper": 12,
      "id": "modern-laundry"
    },
    {
      "category": "service",
      "name": {
        "fr": "Accès internet",
        "en": "Internet access"
      },
      "description": {
        "fr": "Connexion au réseau local.",
        "en": "Local network access."
      },
      "copper": 30,
      "id": "modern-internet-access"
    },
    {
      "category": "service",
      "name": {
        "fr": "Navette",
        "en": "Shuttle"
      },
      "description": {
        "fr": "Transport vers un point convenu.",
        "en": "Transport to an agreed stop."
      },
      "copper": 10,
      "id": "modern-shuttle"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Salade verte",
        "en": "Green salad"
      },
      "description": {
        "fr": "Feuilles croquantes et vinaigrette.",
        "en": "Crisp leaves and dressing."
      },
      "copper": 18,
      "course": "starter",
      "id": "modern-green-salad"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Velouté",
        "en": "Cream soup"
      },
      "description": {
        "fr": "Soupe mixée du jour.",
        "en": "Daily blended soup."
      },
      "copper": 22,
      "course": "starter",
      "id": "modern-cream-soup"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Mousse au chocolat",
        "en": "Chocolate mousse"
      },
      "description": {
        "fr": "Dessert mousseux au chocolat.",
        "en": "Airy chocolate dessert."
      },
      "copper": 24,
      "course": "dessert",
      "id": "modern-chocolate-mousse"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Salade de fruits",
        "en": "Fruit salad"
      },
      "description": {
        "fr": "Mélange de fruits frais.",
        "en": "Mixed fresh fruit."
      },
      "copper": 18,
      "course": "dessert",
      "id": "modern-fruit-salad"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Milkshake",
        "en": "Milkshake"
      },
      "description": {
        "fr": "Lait frappé et glace.",
        "en": "Blended milk and ice cream."
      },
      "copper": 19,
      "themes": [
        "1950s"
      ],
      "kinds": [
        "fast-food",
        "restaurant"
      ],
      "id": "modern-milkshake"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Espresso",
        "en": "Espresso"
      },
      "description": {
        "fr": "Petit café concentré.",
        "en": "Small concentrated coffee."
      },
      "copper": 8,
      "themes": [
        "metropolis"
      ],
      "kinds": [
        "pmu",
        "bar",
        "restaurant"
      ],
      "id": "modern-espresso"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Frites",
        "en": "Fries"
      },
      "description": {
        "fr": "Pommes de terre croustillantes.",
        "en": "Crisp potatoes."
      },
      "copper": 15,
      "course": "starter",
      "kinds": [
        "food-truck",
        "fast-food"
      ],
      "id": "modern-fries"
    },
    {
      "id": "modern-vegetable-soup",
      "category": "meal",
      "name": {
        "fr": "Soupe de légumes",
        "en": "Vegetable soup"
      },
      "description": {
        "fr": "Légumes et bouillon maison.",
        "en": "Vegetables and homemade broth."
      },
      "copper": 12,
      "course": "starter"
    },
    {
      "id": "modern-grilled-fish",
      "category": "meal",
      "name": {
        "fr": "Poisson grillé",
        "en": "Grilled fish"
      },
      "description": {
        "fr": "Filet grillé et légumes.",
        "en": "Grilled fillet and vegetables."
      },
      "copper": 40,
      "course": "main"
    },
    {
      "id": "modern-fruit-tart",
      "category": "meal",
      "name": {
        "fr": "Tarte aux fruits",
        "en": "Fruit tart"
      },
      "description": {
        "fr": "Pâte croustillante et fruits.",
        "en": "Crisp pastry and fruit."
      },
      "copper": 16,
      "course": "dessert"
    },
    {
      "id": "modern-ginger-soda",
      "category": "drink",
      "name": {
        "fr": "Soda au gingembre",
        "en": "Ginger soda"
      },
      "description": {
        "fr": "Boisson pétillante sans alcool.",
        "en": "Alcohol-free sparkling drink."
      },
      "copper": 8
    },
    {
      "id": "modern-red-wine",
      "category": "drink",
      "name": {
        "fr": "Vin rouge",
        "en": "Red wine"
      },
      "description": {
        "fr": "Verre de vin rouge.",
        "en": "Glass of red wine."
      },
      "copper": 22
    },
    {
      "id": "modern-whisky",
      "category": "drink",
      "name": {
        "fr": "Whisky",
        "en": "Whisky"
      },
      "description": {
        "fr": "Spiritueux servi pur.",
        "en": "Spirit served neat."
      },
      "copper": 32
    },
    {
      "id": "modern-device-repair",
      "category": "service",
      "name": {
        "fr": "Réparation d’appareil",
        "en": "Device repair"
      },
      "description": {
        "fr": "Diagnostic et remise en état.",
        "en": "Diagnosis and repair."
      },
      "copper": 35
    },
    {
      "id": "modern-shoe-repair",
      "category": "service",
      "name": {
        "fr": "Réparation de chaussures",
        "en": "Shoe repair"
      },
      "description": {
        "fr": "Entretien des semelles.",
        "en": "Sole maintenance."
      },
      "copper": 12
    },
    {
      "id": "modern-route-advice",
      "category": "service",
      "name": {
        "fr": "Conseil d’itinéraire",
        "en": "Route advice"
      },
      "description": {
        "fr": "Préparation d’un trajet.",
        "en": "Journey planning."
      },
      "copper": 10
    }
  ],
  "scifi": [
    {
      "category": "meal",
      "name": {
        "fr": "Ration protéinée",
        "en": "Protein ration"
      },
      "description": {
        "fr": "Portion compacte riche en protéines.",
        "en": "Compact protein-rich portion."
      },
      "copper": 42,
      "course": "main",
      "id": "scifi-protein-ration"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Bol d'algues",
        "en": "Algae bowl"
      },
      "description": {
        "fr": "Algues cultivées et assaisonnées.",
        "en": "Cultivated seasoned algae."
      },
      "copper": 35,
      "course": "main",
      "id": "scifi-algae-bowl"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Nouilles de synthèse",
        "en": "Synthetic noodles"
      },
      "description": {
        "fr": "Nouilles assemblées et sauce chaude.",
        "en": "Assembled noodles and hot sauce."
      },
      "copper": 55,
      "course": "main",
      "id": "scifi-synthetic-noodles"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Brochette orbitale",
        "en": "Orbital skewer"
      },
      "description": {
        "fr": "Brochette préparée en cuisine de station.",
        "en": "Skewer prepared in station kitchens."
      },
      "copper": 18,
      "course": "main",
      "id": "scifi-orbital-skewer"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Galette hydroponique",
        "en": "Hydroponic patty"
      },
      "description": {
        "fr": "Galette issue de cultures hydroponiques.",
        "en": "Patty from hydroponic crops."
      },
      "copper": 48,
      "course": "main",
      "id": "scifi-hydroponic-patty"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Café synthétique",
        "en": "Synthetic coffee"
      },
      "description": {
        "fr": "Infusion de café de synthèse.",
        "en": "Synthetic coffee infusion."
      },
      "copper": 15,
      "id": "scifi-synthetic-coffee"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Nectar stellaire",
        "en": "Stellar nectar"
      },
      "description": {
        "fr": "Boisson fruitée concentrée.",
        "en": "Concentrated fruit drink."
      },
      "copper": 9,
      "id": "scifi-stellar-nectar"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Eau recyclée filtrée",
        "en": "Filtered recycled water"
      },
      "description": {
        "fr": "Eau purifiée par filtration.",
        "en": "Purified filtered water."
      },
      "copper": 12,
      "id": "scifi-filtered-recycled-water"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Bière orbitale",
        "en": "Orbital beer"
      },
      "description": {
        "fr": "Bière brassée en station.",
        "en": "Station-brewed beer."
      },
      "copper": 24,
      "id": "scifi-orbital-beer"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Boisson ionique",
        "en": "Ionic drink"
      },
      "description": {
        "fr": "Boisson enrichie en électrolytes.",
        "en": "Electrolyte-enriched drink."
      },
      "copper": 5,
      "id": "scifi-ionic-drink"
    },
    {
      "category": "room",
      "name": {
        "fr": "Capsule de repos",
        "en": "Sleeping pod"
      },
      "description": {
        "fr": "Capsule individuelle ventilée.",
        "en": "Ventilated individual capsule."
      },
      "copper": 45,
      "capacity": 1,
      "id": "scifi-sleeping-pod"
    },
    {
      "category": "room",
      "name": {
        "fr": "Cabine standard",
        "en": "Standard cabin"
      },
      "description": {
        "fr": "Cabine isolée avec lit.",
        "en": "Insulated cabin with bed."
      },
      "copper": 100,
      "capacity": 1,
      "id": "scifi-standard-cabin"
    },
    {
      "category": "room",
      "name": {
        "fr": "Cabine double",
        "en": "Double cabin"
      },
      "description": {
        "fr": "Deux couchages et rangements.",
        "en": "Two beds and storage."
      },
      "copper": 170,
      "capacity": 2,
      "id": "scifi-double-cabin"
    },
    {
      "category": "room",
      "name": {
        "fr": "Module de sommeil",
        "en": "Sleep module"
      },
      "description": {
        "fr": "Module de repos autonome.",
        "en": "Self-contained sleep module."
      },
      "copper": 75,
      "capacity": 1,
      "id": "scifi-sleep-module"
    },
    {
      "category": "room",
      "name": {
        "fr": "Suite panoramique",
        "en": "Panoramic suite"
      },
      "description": {
        "fr": "Cabine spacieuse avec vue.",
        "en": "Spacious cabin with a view."
      },
      "copper": 280,
      "capacity": 2,
      "id": "scifi-panoramic-suite"
    },
    {
      "category": "service",
      "name": {
        "fr": "Recharge énergétique",
        "en": "Energy charging"
      },
      "description": {
        "fr": "Recharge d’un équipement compatible.",
        "en": "Charging compatible equipment."
      },
      "copper": 20,
      "id": "scifi-energy-charging"
    },
    {
      "category": "service",
      "name": {
        "fr": "Douche recyclée",
        "en": "Recycled shower"
      },
      "description": {
        "fr": "Cycle de douche à eau recyclée.",
        "en": "Recycled-water shower cycle."
      },
      "copper": 15,
      "id": "scifi-recycled-shower"
    },
    {
      "category": "service",
      "name": {
        "fr": "Consigne sécurisée",
        "en": "Secure storage"
      },
      "description": {
        "fr": "Casier verrouillé.",
        "en": "Locked storage locker."
      },
      "copper": 12,
      "id": "scifi-secure-storage"
    },
    {
      "category": "service",
      "name": {
        "fr": "Amarrage",
        "en": "Docking"
      },
      "description": {
        "fr": "Place d’amarrage temporaire.",
        "en": "Temporary docking space."
      },
      "copper": 30,
      "id": "scifi-docking"
    },
    {
      "category": "service",
      "name": {
        "fr": "Diagnostic d'équipement",
        "en": "Equipment diagnostics"
      },
      "description": {
        "fr": "Contrôle de fonctionnement d’un équipement.",
        "en": "Equipment function check."
      },
      "copper": 10,
      "id": "scifi-equipment-diagnostics"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Bouillon hydroponique",
        "en": "Hydroponic broth"
      },
      "description": {
        "fr": "Bouillon de légumes cultivés en station.",
        "en": "Broth from station-grown vegetables."
      },
      "copper": 14,
      "course": "starter",
      "id": "scifi-hydroponic-broth"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Salade d’algues",
        "en": "Algae salad"
      },
      "description": {
        "fr": "Algues fraîches assaisonnées.",
        "en": "Seasoned fresh algae."
      },
      "copper": 20,
      "course": "starter",
      "id": "scifi-algae-salad"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Mousse de synthèse",
        "en": "Synthetic mousse"
      },
      "description": {
        "fr": "Dessert aérien de synthèse.",
        "en": "Airy synthetic dessert."
      },
      "copper": 19,
      "course": "dessert",
      "id": "scifi-synthetic-mousse"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Fruit hydroponique",
        "en": "Hydroponic fruit"
      },
      "description": {
        "fr": "Fruit cultivé en serre orbitale.",
        "en": "Fruit grown in an orbital greenhouse."
      },
      "copper": 25,
      "course": "dessert",
      "id": "scifi-hydroponic-fruit"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Oxygène aromatisé",
        "en": "Flavored oxygen"
      },
      "description": {
        "fr": "Session d’inhalation fictive sans effet de règle.",
        "en": "Fictional inhalation session with no game effect."
      },
      "copper": 30,
      "kinds": [
        "oxygen-bar"
      ],
      "id": "scifi-flavored-oxygen"
    },
    {
      "category": "service",
      "name": {
        "fr": "Assistance robotique",
        "en": "Robotic assistance"
      },
      "description": {
        "fr": "Aide logistique par un automate.",
        "en": "Logistical aid from an automaton."
      },
      "copper": 45,
      "themes": [
        "robotic"
      ],
      "id": "scifi-robotic-assistance"
    },
    {
      "id": "scifi-algae-soup",
      "category": "meal",
      "name": {
        "fr": "Velouté d’algues",
        "en": "Algae soup"
      },
      "description": {
        "fr": "Bouillon de culture hydroponique.",
        "en": "Hydroponic broth."
      },
      "copper": 15,
      "course": "starter"
    },
    {
      "id": "scifi-protein-grill",
      "category": "meal",
      "name": {
        "fr": "Grillade de protéines cultivées",
        "en": "Cultured protein grill"
      },
      "description": {
        "fr": "Protéines cultivées et épices.",
        "en": "Cultured protein and spices."
      },
      "copper": 32,
      "course": "main"
    },
    {
      "id": "scifi-crystal-dessert",
      "category": "meal",
      "name": {
        "fr": "Dessert cristallin",
        "en": "Crystal dessert"
      },
      "description": {
        "fr": "Gelée alimentaire brillante.",
        "en": "Shimmering edible jelly."
      },
      "copper": 15,
      "course": "dessert"
    },
    {
      "id": "scifi-electrolyte",
      "category": "drink",
      "name": {
        "fr": "Boisson électrolytique",
        "en": "Electrolyte drink"
      },
      "description": {
        "fr": "Boisson de réhydratation.",
        "en": "Rehydration drink."
      },
      "copper": 12
    },
    {
      "id": "scifi-nova-spirit",
      "category": "drink",
      "name": {
        "fr": "Spiritueux Nova",
        "en": "Nova spirit"
      },
      "description": {
        "fr": "Alcool synthétique corsé.",
        "en": "Strong synthetic spirit."
      },
      "copper": 28
    },
    {
      "id": "scifi-nebula-tea",
      "category": "drink",
      "name": {
        "fr": "Thé nébulaire",
        "en": "Nebula tea"
      },
      "description": {
        "fr": "Infusion aromatique sans alcool.",
        "en": "Alcohol-free aromatic infusion."
      },
      "copper": 10
    },
    {
      "id": "scifi-suit-repair",
      "category": "service",
      "name": {
        "fr": "Réparation de combinaison",
        "en": "Suit repair"
      },
      "description": {
        "fr": "Contrôle des joints et coutures.",
        "en": "Seal and seam inspection."
      },
      "copper": 40
    },
    {
      "id": "scifi-navigation-update",
      "category": "service",
      "name": {
        "fr": "Mise à jour de navigation",
        "en": "Navigation update"
      },
      "description": {
        "fr": "Cartes de route actualisées.",
        "en": "Updated route charts."
      },
      "copper": 22
    },
    {
      "id": "scifi-sensor-calibration",
      "category": "service",
      "name": {
        "fr": "Étalonnage de capteur",
        "en": "Sensor calibration"
      },
      "description": {
        "fr": "Réglage d’un capteur portable.",
        "en": "Calibration of a portable sensor."
      },
      "copper": 24
    }
  ],
  "postapo": [
    {
      "category": "meal",
      "name": {
        "fr": "Ragoût de conserves",
        "en": "Canned stew"
      },
      "description": {
        "fr": "Conserves réchauffées et mélangées.",
        "en": "Reheated mixed canned goods."
      },
      "copper": 42,
      "course": "main",
      "id": "postapo-canned-stew"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Galette de céréales",
        "en": "Grain patty"
      },
      "description": {
        "fr": "Galette cuite sur une plaque.",
        "en": "Grain patty cooked on a plate."
      },
      "copper": 35,
      "course": "main",
      "id": "postapo-grain-patty"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Soupe de racines",
        "en": "Root soup"
      },
      "description": {
        "fr": "Racines comestibles en bouillon.",
        "en": "Edible roots in broth."
      },
      "copper": 55,
      "course": "starter",
      "id": "postapo-root-soup"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Haricots épicés",
        "en": "Spiced beans"
      },
      "description": {
        "fr": "Haricots réchauffés avec épices.",
        "en": "Beans warmed with spices."
      },
      "copper": 18,
      "course": "main",
      "id": "postapo-spiced-beans"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Ration chaude",
        "en": "Hot ration"
      },
      "description": {
        "fr": "Portion chaude de provisions.",
        "en": "Hot portion of provisions."
      },
      "copper": 48,
      "course": "main",
      "id": "postapo-hot-ration"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Eau filtrée",
        "en": "Filtered water"
      },
      "description": {
        "fr": "Eau traitée par filtration.",
        "en": "Water treated by filtration."
      },
      "copper": 15,
      "id": "postapo-filtered-water"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Infusion sauvage",
        "en": "Wild infusion"
      },
      "description": {
        "fr": "Plantes comestibles infusées.",
        "en": "Infused edible plants."
      },
      "copper": 9,
      "id": "postapo-wild-infusion"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Boisson fermentée",
        "en": "Fermented drink"
      },
      "description": {
        "fr": "Fermentation artisanale.",
        "en": "Homemade fermented drink."
      },
      "copper": 12,
      "id": "postapo-fermented-drink"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Café de substitution",
        "en": "Coffee substitute"
      },
      "description": {
        "fr": "Substitut torréfié du café.",
        "en": "Roasted coffee substitute."
      },
      "copper": 24,
      "id": "postapo-coffee-substitute"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Jus de récupération",
        "en": "Salvaged juice"
      },
      "description": {
        "fr": "Jus préparé à partir de réserves.",
        "en": "Juice prepared from supplies."
      },
      "copper": 5,
      "id": "postapo-salvaged-juice"
    },
    {
      "category": "room",
      "name": {
        "fr": "Couchage collectif",
        "en": "Shared bunk"
      },
      "description": {
        "fr": "Couchage dans un espace collectif.",
        "en": "Bed in a shared area."
      },
      "copper": 15,
      "capacity": 6,
      "id": "postapo-shared-bunk"
    },
    {
      "category": "room",
      "name": {
        "fr": "Couchette protégée",
        "en": "Protected bunk"
      },
      "description": {
        "fr": "Couchette derrière une protection.",
        "en": "Bunk behind protective barriers."
      },
      "copper": 30,
      "capacity": 1,
      "id": "postapo-protected-bunk"
    },
    {
      "category": "room",
      "name": {
        "fr": "Abri individuel",
        "en": "Private shelter"
      },
      "description": {
        "fr": "Abri fermé pour une personne.",
        "en": "Enclosed shelter for one person."
      },
      "copper": 55,
      "capacity": 1,
      "id": "postapo-private-shelter"
    },
    {
      "category": "room",
      "name": {
        "fr": "Chambre de fortune",
        "en": "Makeshift room"
      },
      "description": {
        "fr": "Pièce aménagée avec matériaux récupérés.",
        "en": "Room furnished with salvage."
      },
      "copper": 80,
      "capacity": 2,
      "id": "postapo-makeshift-room"
    },
    {
      "category": "room",
      "name": {
        "fr": "Place sous tente",
        "en": "Tent space"
      },
      "description": {
        "fr": "Emplacement abrité sous toile.",
        "en": "Sheltered space under canvas."
      },
      "copper": 20,
      "capacity": 2,
      "id": "postapo-tent-space"
    },
    {
      "category": "service",
      "name": {
        "fr": "Recharge de batterie",
        "en": "Battery charging"
      },
      "description": {
        "fr": "Recharge d’une batterie compatible.",
        "en": "Charging a compatible battery."
      },
      "copper": 20,
      "id": "postapo-battery-charging"
    },
    {
      "category": "service",
      "name": {
        "fr": "Filtration d'eau",
        "en": "Water filtration"
      },
      "description": {
        "fr": "Traitement d’une réserve d’eau.",
        "en": "Treatment of a water supply."
      },
      "copper": 15,
      "id": "postapo-water-filtration"
    },
    {
      "category": "service",
      "name": {
        "fr": "Réparation de matériel",
        "en": "Equipment repair"
      },
      "description": {
        "fr": "Remise en état d’un objet courant.",
        "en": "Repair of a common item."
      },
      "copper": 12,
      "id": "postapo-equipment-repair"
    },
    {
      "category": "service",
      "name": {
        "fr": "Consigne",
        "en": "Storage"
      },
      "description": {
        "fr": "Dépôt surveillé de matériel.",
        "en": "Guarded equipment storage."
      },
      "copper": 30,
      "id": "postapo-storage"
    },
    {
      "category": "service",
      "name": {
        "fr": "Stationnement protégé",
        "en": "Protected parking"
      },
      "description": {
        "fr": "Emplacement à l’intérieur du périmètre.",
        "en": "Parking within the perimeter."
      },
      "copper": 10,
      "id": "postapo-protected-parking"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Bouillon clair",
        "en": "Clear broth"
      },
      "description": {
        "fr": "Bouillon léger de provisions.",
        "en": "Light broth from supplies."
      },
      "copper": 8,
      "course": "starter",
      "id": "postapo-clear-broth"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Légumes en conserve",
        "en": "Canned vegetables"
      },
      "description": {
        "fr": "Petite portion de légumes conservés.",
        "en": "Small portion of preserved vegetables."
      },
      "copper": 12,
      "course": "starter",
      "id": "postapo-canned-vegetables"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Fruits séchés",
        "en": "Dried fruit"
      },
      "description": {
        "fr": "Portion de fruits déshydratés.",
        "en": "Portion of dried fruit."
      },
      "copper": 14,
      "course": "dessert",
      "id": "postapo-dried-fruit"
    },
    {
      "category": "meal",
      "name": {
        "fr": "Biscuit de ration",
        "en": "Ration biscuit"
      },
      "description": {
        "fr": "Biscuit sec de longue conservation.",
        "en": "Long-life dry biscuit."
      },
      "copper": 9,
      "course": "dessert",
      "id": "postapo-ration-biscuit"
    },
    {
      "category": "service",
      "name": {
        "fr": "Contrôle des filtres",
        "en": "Filter check"
      },
      "description": {
        "fr": "Inspection d’un filtre d’abri.",
        "en": "Shelter filter inspection."
      },
      "copper": 20,
      "themes": [
        "bunker",
        "nuclear-winter"
      ],
      "id": "postapo-filter-check"
    },
    {
      "category": "drink",
      "name": {
        "fr": "Infusion de lierre fictif",
        "en": "Fictional ivy infusion"
      },
      "description": {
        "fr": "Boisson de plantes imaginaires de l’univers.",
        "en": "Drink made from fictional plants."
      },
      "copper": 11,
      "themes": [
        "verdant"
      ],
      "id": "postapo-fictional-ivy-infusion"
    },
    {
      "id": "postapo-tent-two",
      "category": "room",
      "name": {
        "fr": "Emplacement de tente (2 personnes)",
        "en": "Tent pitch (2 guests)"
      },
      "description": {
        "fr": "Parcelle sommairement abritée.",
        "en": "Basic sheltered pitch."
      },
      "copper": 5,
      "capacity": 2,
      "standings": [
        "poor",
        "modest"
      ]
    },
    {
      "id": "postapo-tent-four",
      "category": "room",
      "name": {
        "fr": "Emplacement de tente (4 personnes)",
        "en": "Tent pitch (4 guests)"
      },
      "description": {
        "fr": "Parcelle pour un petit groupe.",
        "en": "Pitch for a small group."
      },
      "copper": 8,
      "capacity": 4,
      "standings": [
        "poor",
        "modest"
      ]
    },
    {
      "id": "postapo-tent-eight",
      "category": "room",
      "name": {
        "fr": "Emplacement de tente (8 personnes)",
        "en": "Tent pitch (8 guests)"
      },
      "description": {
        "fr": "Parcelle pour un groupe.",
        "en": "Pitch for a group."
      },
      "copper": 14,
      "capacity": 8,
      "standings": [
        "poor",
        "modest"
      ]
    },
    {
      "id": "postapo-bean-soup",
      "category": "meal",
      "name": {
        "fr": "Soupe de haricots",
        "en": "Bean soup"
      },
      "description": {
        "fr": "Haricots et eau filtrée.",
        "en": "Beans and filtered water."
      },
      "copper": 8,
      "course": "starter"
    },
    {
      "id": "postapo-ration-stew",
      "category": "meal",
      "name": {
        "fr": "Ragoût de conserves",
        "en": "Canned ration stew"
      },
      "description": {
        "fr": "Conserves réchauffées.",
        "en": "Heated canned food."
      },
      "copper": 15,
      "course": "main"
    },
    {
      "id": "postapo-fruit-compote",
      "category": "meal",
      "name": {
        "fr": "Compote de fruits en conserve",
        "en": "Canned fruit compote"
      },
      "description": {
        "fr": "Compote issue de réserves conservées.",
        "en": "Compote from preserved stores."
      },
      "copper": 8,
      "course": "dessert"
    },
    {
      "id": "postapo-salt-water",
      "category": "drink",
      "name": {
        "fr": "Boisson de réhydratation",
        "en": "Rehydration drink"
      },
      "description": {
        "fr": "Eau potable, sucre et sels.",
        "en": "Drinking water, sugar and salts."
      },
      "copper": 8
    },
    {
      "id": "postapo-scrap-cider",
      "category": "drink",
      "name": {
        "fr": "Cidre de récupération",
        "en": "Salvaged cider"
      },
      "description": {
        "fr": "Cidre artisanal alcoolisé.",
        "en": "Artisanal alcoholic cider."
      },
      "copper": 12
    },
    {
      "id": "postapo-mint-infusion",
      "category": "drink",
      "name": {
        "fr": "Infusion de menthe",
        "en": "Mint infusion"
      },
      "description": {
        "fr": "Infusion de menthe sans alcool.",
        "en": "Alcohol-free mint infusion."
      },
      "copper": 5
    },
    {
      "id": "postapo-tool-repair",
      "category": "service",
      "name": {
        "fr": "Réparation d’outil",
        "en": "Tool repair"
      },
      "description": {
        "fr": "Remise en état d’un outil.",
        "en": "Repair of a tool."
      },
      "copper": 25
    },
    {
      "id": "postapo-shelter-patrol",
      "category": "service",
      "name": {
        "fr": "Garde du campement",
        "en": "Camp watch"
      },
      "description": {
        "fr": "Surveillance pendant une halte.",
        "en": "Watch during a stop."
      },
      "copper": 15
    },
    {
      "id": "postapo-route-scout",
      "category": "service",
      "name": {
        "fr": "Reconnaissance de route",
        "en": "Route scouting"
      },
      "description": {
        "fr": "Information sur un trajet proche.",
        "en": "Information about a nearby route."
      },
      "copper": 20
    }
  ]
};
export const formulaNames={
  "fantasy": {
    "fr": [
      "Formule du voyageur",
      "Menu du jour",
      "Festin du foyer",
      "Menu du marché"
    ],
    "en": [
      "Traveler's set menu",
      "Daily set menu",
      "Hearth feast",
      "Market set menu"
    ]
  },
  "modern": {
    "fr": [
      "Menu du jour",
      "Formule déjeuner",
      "Formule express",
      "Menu du chef"
    ],
    "en": [
      "Daily set menu",
      "Lunch special",
      "Express set menu",
      "Chef's set menu"
    ]
  },
  "scifi": {
    "fr": [
      "Menu orbital",
      "Formule de transit",
      "Menu de l'équipage",
      "Formule galactique"
    ],
    "en": [
      "Orbital set menu",
      "Transit set menu",
      "Crew set menu",
      "Galactic set menu"
    ]
  },
  "postapo": {
    "fr": [
      "Menu du refuge",
      "Formule de survie",
      "Ration complète",
      "Menu du convoi"
    ],
    "en": [
      "Shelter set menu",
      "Survival set menu",
      "Complete ration",
      "Convoy set menu"
    ]
  }
} as const;

export const preferredThemes:Readonly<Partial<Record<TavernTheme,readonly string[]>>>={
  "medieval": [
    "fantasy-game-stew",
    "fantasy-dark-ale",
    "fantasy-single-room",
    "modern-single-room"
  ],
  "viking": [
    "fantasy-rye-flatbread",
    "fantasy-mead",
    "fantasy-roast-trout"
  ],
  "gladiator": [
    "fantasy-bread-and-cheese",
    "fantasy-spiced-wine",
    "fantasy-herb-chicken"
  ],
  "desert": [
    "fantasy-herbal-tea",
    "fantasy-lentil-soup",
    "fantasy-bread-and-cheese"
  ],
  "asian": [
    "fantasy-vegetable-rice",
    "fantasy-herbal-tea",
    "fantasy-vegetable-soup"
  ],
  "aztec": [
    "fantasy-herb-chicken",
    "fantasy-berry-juice"
  ],
  "pirate": [
    "fantasy-amber-rum",
    "fantasy-roast-trout",
    "fantasy-dormitory-bed"
  ],
  "dwarven": [
    "fantasy-dark-ale",
    "fantasy-sharpening",
    "fantasy-game-stew"
  ],
  "elven": [
    "fantasy-herbal-tea",
    "fantasy-mushroom-pie",
    "fantasy-honey-pears"
  ],
  "gothic": [
    "fantasy-spiced-wine",
    "fantasy-game-stew",
    "fantasy-private-alcove"
  ],
  "steampunk": [
    "fantasy-cider",
    "fantasy-dark-ale",
    "fantasy-clothing-repairs"
  ],
  "barbarian": [
    "fantasy-rye-flatbread",
    "fantasy-game-stew",
    "fantasy-mead"
  ],
  "metropolis": [
    "modern-espresso",
    "modern-mixed-salad",
    "modern-internet-access"
  ],
  "industrial": [
    "modern-grilled-sandwich",
    "modern-coffee",
    "modern-parking"
  ],
  "1920s": [
    "modern-mocktail",
    "modern-chocolate-mousse",
    "modern-suite"
  ],
  "1950s": [
    "modern-milkshake",
    "modern-house-burger",
    "modern-fries"
  ],
  "1980s": [
    "modern-pizza",
    "modern-lemonade",
    "modern-house-burger"
  ],
  "1990s": [
    "modern-pizza",
    "modern-iced-tea",
    "modern-grilled-sandwich"
  ],
  "2000s": [
    "modern-daily-pasta",
    "modern-mocktail",
    "modern-internet-access"
  ],
  "detective": [
    "modern-coffee",
    "modern-espresso",
    "fantasy-single-room",
    "modern-single-room"
  ],
  "espionage": [
    "modern-espresso",
    "modern-luggage-storage",
    "postapo-storage",
    "modern-suite"
  ],
  "mafia": [
    "modern-daily-pasta",
    "modern-espresso",
    "modern-chocolate-mousse"
  ],
  "asteroid": [
    "scifi-protein-ration",
    "scifi-filtered-recycled-water",
    "scifi-equipment-diagnostics"
  ],
  "alien": [
    "scifi-algae-bowl",
    "scifi-stellar-nectar",
    "scifi-hydroponic-fruit"
  ],
  "galactic": [
    "scifi-orbital-skewer",
    "scifi-orbital-beer",
    "scifi-panoramic-suite"
  ],
  "robotic": [
    "scifi-robotic-assistance",
    "scifi-energy-charging",
    "scifi-synthetic-coffee"
  ],
  "cyberspace": [
    "scifi-ionic-drink",
    "scifi-energy-charging",
    "scifi-sleep-module"
  ],
  "organic": [
    "scifi-hydroponic-fruit",
    "scifi-algae-bowl",
    "scifi-stellar-nectar"
  ],
  "cyberpunk": [
    "scifi-synthetic-noodles",
    "scifi-ionic-drink",
    "scifi-equipment-diagnostics"
  ],
  "wasteland": [
    "postapo-filtered-water",
    "postapo-hot-ration",
    "postapo-equipment-repair"
  ],
  "verdant": [
    "postapo-wild-infusion",
    "postapo-root-soup",
    "postapo-dried-fruit"
  ],
  "glacial": [
    "postapo-clear-broth",
    "postapo-hot-ration",
    "postapo-protected-bunk"
  ],
  "nuclear-winter": [
    "postapo-filter-check",
    "postapo-water-filtration",
    "postapo-hot-ration"
  ],
  "zombie": [
    "postapo-shared-bunk",
    "postapo-hot-ration",
    "postapo-protected-parking"
  ],
  "scrap": [
    "postapo-equipment-repair",
    "postapo-battery-charging",
    "postapo-coffee-substitute"
  ],
  "underground": [
    "modern-luggage-storage",
    "postapo-storage",
    "postapo-protected-bunk",
    "postapo-filtered-water"
  ],
  "bunker": [
    "postapo-filter-check",
    "postapo-private-shelter",
    "postapo-hot-ration"
  ],
  "rustic": [
    "fantasy-dark-ale",
    "fantasy-game-stew"
  ],
  "noble": [
    "fantasy-traveler-s-suite",
    "fantasy-spiced-wine"
  ],
  "shadow": [
    "fantasy-private-alcove",
    "fantasy-herbal-tea"
  ],
  "scifi": [
    "scifi-orbital-beer",
    "scifi-standard-cabin"
  ]
};

export const preferredKinds:Partial<Record<TavernKind,readonly string[]>>={
  "tavern": [
    "fantasy-game-stew",
    "fantasy-mead",
    "fantasy-dark-ale"
  ],
  "inn": [
    "fantasy-dormitory-bed",
    "fantasy-double-room",
    "modern-double-room",
    "fantasy-hot-bath"
  ],
  "relay": [
    "fantasy-dormitory-bed",
    "fantasy-stabling"
  ],
  "nomad-camp": [
    "fantasy-dormitory-bed",
    "fantasy-bread-and-cheese"
  ],
  "bar": [
    "modern-coffee",
    "modern-draft-beer",
    "modern-mocktail"
  ],
  "restaurant": [
    "modern-roast-chicken",
    "modern-daily-pasta",
    "modern-chocolate-mousse"
  ],
  "pmu": [
    "modern-coffee",
    "modern-espresso",
    "modern-draft-beer"
  ],
  "pub": [
    "modern-draft-beer",
    "modern-house-burger"
  ],
  "station-tavern": [
    "scifi-orbital-beer",
    "scifi-orbital-skewer"
  ],
  "cantina": [
    "scifi-synthetic-noodles",
    "scifi-stellar-nectar"
  ],
  "space-bar": [
    "scifi-orbital-beer",
    "scifi-ionic-drink"
  ],
  "orbital-restaurant": [
    "scifi-orbital-skewer",
    "scifi-hydroponic-fruit"
  ],
  "orbital-diner": [
    "scifi-synthetic-noodles",
    "scifi-hydroponic-patty"
  ],
  "stand": [
    "scifi-protein-ration",
    "scifi-ionic-drink"
  ],
  "mess": [
    "scifi-protein-ration",
    "scifi-filtered-recycled-water"
  ],
  "wreck-bar": [
    "postapo-fermented-drink",
    "postapo-coffee-substitute"
  ],
  "trading-post": [
    "modern-luggage-storage",
    "postapo-storage",
    "postapo-equipment-repair",
    "postapo-water-filtration"
  ],
  "pod-hotel": [
    "scifi-sleeping-pod",
    "scifi-sleep-module"
  ],
  "hotel": [
    "fantasy-single-room",
    "modern-single-room",
    "fantasy-double-room",
    "modern-double-room",
    "modern-suite",
    "modern-family-room"
  ],
  "orbital-relay": [
    "scifi-standard-cabin",
    "scifi-sleep-module",
    "scifi-docking",
    "scifi-energy-charging"
  ],
  "brewery": [
    "fantasy-dark-ale",
    "fantasy-mead"
  ],
  "potion-bar": [
    "fantasy-sparkling-elixir",
    "fantasy-herbal-tea"
  ],
  "food-truck": [
    "modern-house-burger",
    "modern-grilled-sandwich",
    "modern-fries"
  ],
  "fast-food": [
    "modern-house-burger",
    "modern-fries",
    "modern-milkshake"
  ],
  "oxygen-bar": [
    "scifi-flavored-oxygen",
    "scifi-ionic-drink"
  ],
  "fortified-gas-station": [
    "postapo-battery-charging",
    "postapo-protected-parking",
    "postapo-equipment-repair"
  ],
  "shelter-canteen": [
    "postapo-hot-ration",
    "postapo-clear-broth"
  ],
  "relay-camp": [
    "postapo-tent-space",
    "postapo-shared-bunk"
  ]
};

export const comfort:Record<Tavern["standing"],Localized>={
 poor:{fr:"Présentation simple, avec les moyens du bord.",en:"Plain presentation using available resources."},
 modest:{fr:"Présentation sobre et fonctionnelle.",en:"Modest and practical presentation."},
 standard:{fr:"Présentation soignée et régulière.",en:"Careful and consistent presentation."},
 luxury:{fr:"Finition raffinée et attention particulière au confort.",en:"Refined finish and special attention to comfort."}
};

export const formulaIds={
  "fantasy": [
    "fantasy-formula-traveler-s-set-menu",
    "fantasy-formula-daily-set-menu",
    "fantasy-formula-hearth-feast",
    "fantasy-formula-market-set-menu"
  ],
  "modern": [
    "modern-formula-daily-set-menu",
    "modern-formula-lunch-special",
    "modern-formula-express-set-menu",
    "modern-formula-chef-s-set-menu"
  ],
  "scifi": [
    "scifi-formula-orbital-set-menu",
    "scifi-formula-transit-set-menu",
    "scifi-formula-crew-set-menu",
    "scifi-formula-galactic-set-menu"
  ],
  "postapo": [
    "postapo-formula-shelter-set-menu",
    "postapo-formula-survival-set-menu",
    "postapo-formula-complete-ration",
    "postapo-formula-convoy-set-menu"
  ]
} as const;
