import type {Tavern,TavernCategory,TavernEra,TavernKind,FormulaCourse} from "../tavernModel.ts";
import type {TavernTheme} from "../tavernMediaModel.ts";
import type {Localized} from "./types.ts";
export type MenuRecord={category:Exclude<TavernCategory,"formula">;name:Localized;description:Localized;copper:number;capacity?:number;course?:Exclude<FormulaCourse,"beverage">;themes?:readonly TavernTheme[];kinds?:readonly TavernKind[]};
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
      "course": "main"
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
      "course": "main"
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
      "course": "main"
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
      "course": "starter"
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
      "course": "main"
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
      "course": "starter"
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
      "copper": 15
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
      "copper": 9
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
      "copper": 12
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
      "copper": 24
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
      "copper": 5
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
      "copper": 8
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
      "capacity": 6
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
      "capacity": 1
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
      "capacity": 2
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
      "capacity": 2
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
      "capacity": 1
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
      "copper": 20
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
      "copper": 15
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
      "copper": 12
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
      "copper": 30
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
      "copper": 10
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
      ]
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
      ]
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
      "course": "dessert"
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
      "course": "dessert"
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
      "course": "starter"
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
      ]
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
      ]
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
      "course": "main"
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
      "course": "main"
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
      "course": "starter"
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
      "course": "main"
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
      "course": "main"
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
      "course": "main"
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
      "copper": 15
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
      "copper": 9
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
      "copper": 12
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
      "copper": 24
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
      "copper": 5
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
      "copper": 8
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
      "capacity": 1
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
      "capacity": 2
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
      "capacity": 2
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
      "capacity": 4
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
      "capacity": 1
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
      "copper": 20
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
      "copper": 15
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
      "copper": 12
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
      "copper": 30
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
      "copper": 10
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
      "course": "starter"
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
      "course": "starter"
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
      "course": "dessert"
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
      "course": "dessert"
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
      ]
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
      ]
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
      ]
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
      "course": "main"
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
      "course": "main"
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
      "course": "main"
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
      "course": "main"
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
      "course": "main"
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
      "copper": 15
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
      "copper": 9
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
      "copper": 12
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
      "copper": 24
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
      "copper": 5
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
      "capacity": 1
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
      "capacity": 1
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
      "capacity": 2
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
      "capacity": 1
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
      "capacity": 2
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
      "copper": 20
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
      "copper": 15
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
      "copper": 12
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
      "copper": 30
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
      "copper": 10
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
      "course": "starter"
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
      "course": "starter"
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
      "course": "dessert"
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
      "course": "dessert"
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
      ]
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
      ]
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
      "course": "main"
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
      "course": "main"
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
      "course": "starter"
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
      "course": "main"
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
      "course": "main"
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
      "copper": 15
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
      "copper": 9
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
      "copper": 12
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
      "copper": 24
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
      "copper": 5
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
      "capacity": 6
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
      "capacity": 1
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
      "capacity": 1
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
      "capacity": 2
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
      "capacity": 2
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
      "copper": 20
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
      "copper": 15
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
      "copper": 12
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
      "copper": 30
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
      "copper": 10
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
      "course": "starter"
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
      "course": "starter"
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
      "course": "dessert"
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
      "course": "dessert"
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
      ]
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
      ]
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
    "Ragoût de gibier",
    "Bière brune",
    "Chambre simple"
  ],
  "viking": [
    "Galette de seigle",
    "Hydromel",
    "Truite rôtie"
  ],
  "gladiator": [
    "Pain et fromage",
    "Vin épicé",
    "Poulet aux herbes"
  ],
  "desert": [
    "Tisane",
    "Soupe de lentilles",
    "Pain et fromage"
  ],
  "asian": [
    "Riz aux légumes",
    "Tisane",
    "Soupe de légumes"
  ],
  "aztec": [
    "Poulet aux herbes",
    "Jus de baies"
  ],
  "pirate": [
    "Rhum ambré",
    "Truite rôtie",
    "Lit en dortoir"
  ],
  "dwarven": [
    "Bière brune",
    "Affûtage",
    "Ragoût de gibier"
  ],
  "elven": [
    "Tisane",
    "Tourte aux champignons",
    "Poires au miel"
  ],
  "gothic": [
    "Vin épicé",
    "Ragoût de gibier",
    "Alcôve privée"
  ],
  "steampunk": [
    "Cidre",
    "Bière brune",
    "Réparation de vêtements"
  ],
  "barbarian": [
    "Galette de seigle",
    "Ragoût de gibier",
    "Hydromel"
  ],
  "metropolis": [
    "Espresso",
    "Salade composée",
    "Accès internet"
  ],
  "industrial": [
    "Sandwich grillé",
    "Café",
    "Parking"
  ],
  "1920s": [
    "Cocktail sans alcool",
    "Mousse au chocolat",
    "Suite"
  ],
  "1950s": [
    "Milkshake",
    "Burger maison",
    "Frites"
  ],
  "1980s": [
    "Pizza",
    "Limonade",
    "Burger maison"
  ],
  "1990s": [
    "Pizza",
    "Thé glacé",
    "Sandwich grillé"
  ],
  "2000s": [
    "Pâtes du jour",
    "Cocktail sans alcool",
    "Accès internet"
  ],
  "detective": [
    "Café",
    "Espresso",
    "Chambre simple"
  ],
  "espionage": [
    "Espresso",
    "Consigne",
    "Suite"
  ],
  "mafia": [
    "Pâtes du jour",
    "Espresso",
    "Mousse au chocolat"
  ],
  "asteroid": [
    "Ration protéinée",
    "Eau recyclée filtrée",
    "Diagnostic d'équipement"
  ],
  "alien": [
    "Bol d'algues",
    "Nectar stellaire",
    "Fruit hydroponique"
  ],
  "galactic": [
    "Brochette orbitale",
    "Bière orbitale",
    "Suite panoramique"
  ],
  "robotic": [
    "Assistance robotique",
    "Recharge énergétique",
    "Café synthétique"
  ],
  "cyberspace": [
    "Boisson ionique",
    "Recharge énergétique",
    "Module de sommeil"
  ],
  "organic": [
    "Fruit hydroponique",
    "Bol d'algues",
    "Nectar stellaire"
  ],
  "cyberpunk": [
    "Nouilles de synthèse",
    "Boisson ionique",
    "Diagnostic d'équipement"
  ],
  "wasteland": [
    "Eau filtrée",
    "Ration chaude",
    "Réparation de matériel"
  ],
  "verdant": [
    "Infusion sauvage",
    "Soupe de racines",
    "Fruits séchés"
  ],
  "glacial": [
    "Bouillon clair",
    "Ration chaude",
    "Couchette protégée"
  ],
  "nuclear-winter": [
    "Contrôle des filtres",
    "Filtration d'eau",
    "Ration chaude"
  ],
  "zombie": [
    "Couchage collectif",
    "Ration chaude",
    "Stationnement protégé"
  ],
  "scrap": [
    "Réparation de matériel",
    "Recharge de batterie",
    "Café de substitution"
  ],
  "underground": [
    "Consigne",
    "Couchette protégée",
    "Eau filtrée"
  ],
  "bunker": [
    "Contrôle des filtres",
    "Abri individuel",
    "Ration chaude"
  ],
  "rustic": [
    "Bière brune",
    "Ragoût de gibier"
  ],
  "noble": [
    "Suite de voyage",
    "Vin épicé"
  ],
  "shadow": [
    "Alcôve privée",
    "Tisane"
  ],
  "scifi": [
    "Bière orbitale",
    "Cabine standard"
  ]
};

export const preferredKinds:Partial<Record<TavernKind,readonly string[]>>={
 tavern:["Ragoût de gibier","Hydromel","Bière brune"],inn:["Lit en dortoir","Chambre double","Bain chaud"],relay:["Lit en dortoir","Écurie"],"nomad-camp":["Lit en dortoir","Pain et fromage"],bar:["Café","Bière pression","Cocktail sans alcool"],restaurant:["Poulet rôti","Pâtes du jour","Mousse au chocolat"],pmu:["Café","Espresso","Bière pression"],pub:["Bière pression","Burger maison"],"station-tavern":["Bière orbitale","Brochette orbitale"],cantina:["Nouilles de synthèse","Nectar stellaire"],"space-bar":["Bière orbitale","Boisson ionique"],"orbital-restaurant":["Brochette orbitale","Fruit hydroponique"],"orbital-diner":["Nouilles de synthèse","Galette hydroponique"],stand:["Ration protéinée","Boisson ionique"],mess:["Ration protéinée","Eau recyclée filtrée"],"wreck-bar":["Boisson fermentée","Café de substitution"],"trading-post":["Consigne","Réparation de matériel","Filtration d'eau"],
 "pod-hotel":["Capsule de repos","Module de sommeil"],hotel:["Chambre simple","Chambre double","Suite","Chambre familiale"],"orbital-relay":["Cabine standard","Module de sommeil","Amarrage","Recharge énergétique"],brewery:["Bière brune","Hydromel"],"potion-bar":["Élixir pétillant","Tisane"],"food-truck":["Burger maison","Sandwich grillé","Frites"],"fast-food":["Burger maison","Frites","Milkshake"],"oxygen-bar":["Oxygène aromatisé","Boisson ionique"],"fortified-gas-station":["Recharge de batterie","Stationnement protégé","Réparation de matériel"],"shelter-canteen":["Ration chaude","Bouillon clair"],"relay-camp":["Place sous tente","Couchage collectif"]
};

export const comfort:Record<Tavern["standing"],Localized>={
 poor:{fr:"Présentation simple, avec les moyens du bord.",en:"Plain presentation using available resources."},
 modest:{fr:"Présentation sobre et fonctionnelle.",en:"Modest and practical presentation."},
 standard:{fr:"Présentation soignée et régulière.",en:"Careful and consistent presentation."},
 luxury:{fr:"Finition raffinée et attention particulière au confort.",en:"Refined finish and special attention to comfort."}
};
