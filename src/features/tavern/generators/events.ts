import type {Tavern,TavernEra} from "../tavernModel.ts";
import type {Crowd} from "../tavernLifeModel.ts";
import type {EventCategory,EventRarity} from "../tavernEventModel.ts";
export const contextualEvents=[
  {
    "id": "lost-phone",
    "era": "modern",
    "category": "social",
    "rarity": "common",
    "title": {
      "fr": "Un téléphone oublié",
      "en": "A forgotten phone"
    },
    "text": {
      "fr": "Un client revient chercher son téléphone.",
      "en": "A customer returns for a phone."
    },
    "secret": {
      "fr": "Décidez qui a trouvé le téléphone.",
      "en": "Decide who found the phone."
    }
  },
  {
    "id": "inspection",
    "era": "modern",
    "category": "trade",
    "rarity": "uncommon",
    "title": {
      "fr": "Une inspection surprise",
      "en": "A surprise inspection"
    },
    "text": {
      "fr": "Une visite de contrôle interrompt le service.",
      "en": "An inspection interrupts service."
    },
    "secret": {
      "fr": "Définissez l’objet du contrôle et ses conséquences.",
      "en": "Define the purpose and consequences of the inspection."
    }
  },
  {
    "id": "informant",
    "era": "modern",
    "category": "quest",
    "rarity": "rare",
    "title": {
      "fr": "Un informateur inquiet",
      "en": "A worried informant"
    },
    "text": {
      "fr": "Un inconnu demande un rendez-vous discret.",
      "en": "A stranger asks for a discreet meeting."
    },
    "secret": {
      "fr": "Choisissez ce que l’informateur sait.",
      "en": "Choose what the informant knows."
    }
  },
  {
    "id": "airlock",
    "era": "scifi",
    "category": "conflict",
    "rarity": "common",
    "title": {
      "fr": "Un sas en panne",
      "en": "A faulty airlock"
    },
    "text": {
      "fr": "Une panne retarde les arrivées.",
      "en": "A malfunction delays arrivals."
    },
    "secret": {
      "fr": "Choisissez la cause et une intervention appropriée.",
      "en": "Choose the cause and an appropriate response."
    }
  },
  {
    "id": "alien-guest",
    "era": "scifi",
    "category": "social",
    "rarity": "uncommon",
    "title": {
      "fr": "Une délégation inattendue",
      "en": "An unexpected delegation"
    },
    "text": {
      "fr": "Des voyageurs d’une culture inconnue demandent l’hospitalité.",
      "en": "Travelers from an unfamiliar culture request hospitality."
    },
    "secret": {
      "fr": "Déterminez les usages et les besoins des visiteurs.",
      "en": "Define the visitors' customs and needs."
    }
  },
  {
    "id": "distress",
    "era": "scifi",
    "category": "quest",
    "rarity": "rare",
    "title": {
      "fr": "Un appel de détresse",
      "en": "A distress call"
    },
    "text": {
      "fr": "Le terminal reçoit un signal de secours.",
      "en": "The terminal receives a rescue signal."
    },
    "secret": {
      "fr": "Définissez l’origine et les enjeux.",
      "en": "Define the origin and stakes."
    }
  },
  {
    "id": "water",
    "era": "postapo",
    "category": "trade",
    "rarity": "common",
    "title": {
      "fr": "Un échange d’eau",
      "en": "A water exchange"
    },
    "text": {
      "fr": "Des voyageurs proposent de troquer des réserves.",
      "en": "Travelers offer to barter supplies."
    },
    "secret": {
      "fr": "Déterminez la qualité et le prix du troc.",
      "en": "Determine quality and barter price."
    }
  },
  {
    "id": "generator",
    "era": "postapo",
    "category": "conflict",
    "rarity": "uncommon",
    "title": {
      "fr": "Le générateur tousse",
      "en": "The generator sputters"
    },
    "text": {
      "fr": "L’éclairage vacille et le personnel cherche de l’aide.",
      "en": "Lights flicker and staff seek help."
    },
    "secret": {
      "fr": "Choisissez une panne et les ressources nécessaires.",
      "en": "Choose a fault and required resources."
    }
  },
  {
    "id": "survivor",
    "era": "postapo",
    "category": "quest",
    "rarity": "rare",
    "title": {
      "fr": "Un survivant à la porte",
      "en": "A survivor at the door"
    },
    "text": {
      "fr": "Une personne épuisée demande refuge et assistance.",
      "en": "An exhausted person requests shelter and help."
    },
    "secret": {
      "fr": "Définissez son histoire et ses besoins.",
      "en": "Define their story and needs."
    }
  },
  {
    "id": "ward",
    "era": "fantasy",
    "category": "mystery",
    "rarity": "uncommon",
    "title": {
      "fr": "Une lueur enchantée",
      "en": "An enchanted glow"
    },
    "text": {
      "fr": "Une lumière inhabituelle apparaît près d’un objet ancien.",
      "en": "An unusual light appears near an old object."
    },
    "secret": {
      "fr": "Décidez de l’origine et des effets éventuels.",
      "en": "Decide its origin and possible effects."
    }
  },
  {
    "id": "guild",
    "era": "fantasy",
    "category": "quest",
    "rarity": "common",
    "title": {
      "fr": "Un émissaire de guilde",
      "en": "A guild envoy"
    },
    "text": {
      "fr": "Un émissaire cherche des voyageurs pour une tâche.",
      "en": "An envoy seeks travelers for a task."
    },
    "secret": {
      "fr": "Définissez la guilde et les conditions.",
      "en": "Define the guild and terms."
    }
  }
] as const;
export const originalEventText={
  "toast": {
    "title": {
      "fr": "Une tournée générale",
      "en": "A round for everyone"
    },
    "text": {
      "fr": "Un client célèbre une bonne nouvelle et offre une tournée aux personnes présentes.",
      "en": "A customer celebrates good news and offers everyone a round."
    },
    "secret": {
      "fr": "Le MJ choisit la raison de la fête et qui souhaite engager la conversation.",
      "en": "Choose the reason for the celebration and who wants to start a conversation."
    }
  },
  "stranger": {
    "title": {
      "fr": "Une proposition discrète",
      "en": "A discreet proposal"
    },
    "text": {
      "fr": "Un voyageur demande à parler à des aventuriers loin des oreilles indiscrètes.",
      "en": "A traveler asks to speak to adventurers away from prying ears."
    },
    "secret": {
      "fr": "Préparez un objectif, une récompense et la véritable motivation du commanditaire.",
      "en": "Prepare an objective, a reward and the patron's real motive."
    }
  },
  "quarrel": {
    "title": {
      "fr": "Une dispute éclate",
      "en": "An argument breaks out"
    },
    "text": {
      "fr": "Deux clients s’accusent mutuellement de tricherie. Les voix montent.",
      "en": "Two customers accuse each other of cheating. Voices rise."
    },
    "secret": {
      "fr": "Laissez les PJ désamorcer le conflit. Si nécessaire, lancez Initiative manuellement.",
      "en": "Let the PCs defuse the conflict. Start Initiative manually if needed."
    }
  },
  "song": {
    "title": {
      "fr": "Le barde itinérant",
      "en": "The wandering bard"
    },
    "text": {
      "fr": "Un musicien demande l’autorisation de jouer une chanson locale.",
      "en": "A musician asks permission to perform a local song."
    },
    "secret": {
      "fr": "Le refrain peut introduire une rumeur ou une piste de quête.",
      "en": "The chorus may introduce a rumor or quest hook."
    }
  },
  "delivery": {
    "title": {
      "fr": "Une livraison inattendue",
      "en": "An unexpected delivery"
    },
    "text": {
      "fr": "Un fournisseur arrive avec des marchandises inhabituelles et cherche un acheteur.",
      "en": "A supplier arrives with unusual goods and seeks a buyer."
    },
    "secret": {
      "fr": "Définissez la marchandise et les conditions de vente. Aucun stock n’est modifié automatiquement.",
      "en": "Define the goods and terms. No inventory is changed automatically."
    }
  },
  "theft": {
    "title": {
      "fr": "Une bourse a disparu",
      "en": "A missing purse"
    },
    "text": {
      "fr": "Un client constate que sa bourse a disparu et demande de l’aide.",
      "en": "A customer discovers their purse is missing and asks for help."
    },
    "secret": {
      "fr": "Déterminez si la bourse a été perdue, volée ou cachée. Ne désignez pas automatiquement un PJ.",
      "en": "Decide whether it was lost, stolen or hidden. Do not automatically blame a PC."
    }
  },
  "noble": {
    "title": {
      "fr": "Un invité de marque",
      "en": "A distinguished guest"
    },
    "text": {
      "fr": "Une personnalité arrive accompagnée de serviteurs et réserve une table à l’écart.",
      "en": "A distinguished guest arrives with attendants and reserves a secluded table."
    },
    "secret": {
      "fr": "Définissez son identité et ses liens politiques ; elle peut proposer une audience.",
      "en": "Define their identity and political ties; they may offer an audience."
    }
  },
  "brewer": {
    "title": {
      "fr": "La nouvelle cuvée",
      "en": "The new brew"
    },
    "text": {
      "fr": "Le brasseur présente une nouvelle recette et sollicite des avis.",
      "en": "The brewer presents a new recipe and asks for opinions."
    },
    "secret": {
      "fr": "Les réactions peuvent inspirer une recette ou un concours. Aucun effet de boisson automatique.",
      "en": "Reactions may inspire a recipe or contest. No automatic drink effects."
    }
  },
  "courier": {
    "title": {
      "fr": "Un messager essoufflé",
      "en": "A breathless messenger"
    },
    "text": {
      "fr": "Un messager arrive, demande de l’eau et cherche quelqu’un pour transmettre une nouvelle urgente.",
      "en": "A messenger arrives, asks for water and seeks someone to deliver urgent news."
    },
    "secret": {
      "fr": "Choisissez le destinataire et la nature de la nouvelle selon votre campagne.",
      "en": "Choose the recipient and news to suit your campaign."
    }
  },
  "knock": {
    "title": {
      "fr": "On frappe à la porte",
      "en": "A knock at the door"
    },
    "text": {
      "fr": "Des coups résonnent à l’entrée alors que la salle est silencieuse.",
      "en": "Knocking echoes at the entrance while the room is quiet."
    },
    "secret": {
      "fr": "Décidez si le visiteur cherche un refuge, un rendez-vous ou cache autre chose.",
      "en": "Decide whether the visitor seeks shelter, a meeting or something else."
    }
  },
  "fog": {
    "title": {
      "fr": "Un étrange visiteur",
      "en": "A strange visitor"
    },
    "text": {
      "fr": "Un inconnu laisse un objet sur une table et repart sans explication.",
      "en": "A stranger leaves an object on a table and departs without explanation."
    },
    "secret": {
      "fr": "Choisissez l’objet et son origine ; il peut être inoffensif ou lié à une intrigue.",
      "en": "Choose the object and its origin; it may be harmless or linked to a plot."
    }
  },
  "challenge": {
    "title": {
      "fr": "Un défi amical",
      "en": "A friendly challenge"
    },
    "text": {
      "fr": "Un habitué invite les clients à participer à un concours improvisé.",
      "en": "A regular invites customers to join an improvised contest."
    },
    "secret": {
      "fr": "Choisissez les règles et les récompenses. Résolvez les jets manuellement.",
      "en": "Choose rules and rewards. Resolve rolls manually."
    }
  },
  "breakfast": {
    "title": {
      "fr": "Un petit-déjeuner animé",
      "en": "A lively breakfast"
    },
    "text": {
      "fr": "Des voyageurs échangent des nouvelles autour du premier repas de la journée.",
      "en": "Travelers exchange news over the first meal of the day."
    },
    "secret": {
      "fr": "Introduisez une rumeur récente ou une rencontre de voyage.",
      "en": "Introduce a recent rumor or travel encounter."
    }
  },
  "debt": {
    "title": {
      "fr": "Une addition contestée",
      "en": "A disputed bill"
    },
    "text": {
      "fr": "Un client discute vivement le montant de son addition avec le personnel.",
      "en": "A customer heatedly disputes their bill with the staff."
    },
    "secret": {
      "fr": "Déterminez les faits et laissez le groupe négocier. Aucun débit automatique.",
      "en": "Determine the facts and let the group negotiate. No automatic debit."
    }
  },
  "caravan": {
    "title": {
      "fr": "Une caravane au relais",
      "en": "A caravan at the inn"
    },
    "text": {
      "fr": "Une caravane de voyageurs s’arrête pour se ravitailler et échanger des informations.",
      "en": "A traveling caravan stops to resupply and exchange information."
    },
    "secret": {
      "fr": "Choisissez l’itinéraire et une occasion commerciale ou une mission d’escorte.",
      "en": "Choose the route and a trade opportunity or escort mission."
    }
  },
  "letter": {
    "title": {
      "fr": "Une lettre cachetée",
      "en": "A sealed letter"
    },
    "text": {
      "fr": "Le personnel découvre une lettre cachetée, laissée à l’attention des prochains aventuriers.",
      "en": "The staff discovers a sealed letter addressed to the next adventurers."
    },
    "secret": {
      "fr": "Définissez l’auteur, le contenu et la raison pour laquelle la lettre a été laissée ici.",
      "en": "Define the author, contents and why the letter was left here."
    }
  }
} as const;

export type EventTemplate={id:string;era?:TavernEra;category:EventCategory;rarity:EventRarity;kinds?:readonly Tavern["kind"][];standings?:readonly Tavern["standing"][];crowds?:readonly Crowd[];hours?:readonly [number,number]};
const busy=["lively","full"] as const;
const occupied=["quiet","lively","full"] as const;
const quiet=["empty","quiet"] as const;
export const eventTemplates:readonly EventTemplate[]=[
 {id:"toast",category:"social",rarity:"common",crowds:occupied},
 {id:"stranger",category:"quest",rarity:"uncommon"},
 {id:"quarrel",category:"conflict",rarity:"common",crowds:busy,standings:["poor","modest","standard"]},
 {id:"song",era:"fantasy",category:"festive",rarity:"common",crowds:occupied,hours:[16,24]},
 {id:"delivery",category:"trade",rarity:"common",hours:[6,19]},
 {id:"theft",era:"fantasy",category:"conflict",rarity:"uncommon",crowds:busy},
 {id:"noble",era:"fantasy",category:"social",rarity:"rare",standings:["luxury"],crowds:occupied},
 {id:"brewer",category:"trade",rarity:"common",kinds:["brewery","tavern"],crowds:occupied},
 {id:"courier",category:"quest",rarity:"common",kinds:["inn","relay","tavern"]},
 {id:"knock",category:"mystery",rarity:"uncommon",crowds:quiet,hours:[21,5]},
 {id:"fog",category:"mystery",rarity:"rare",hours:[20,5]},
 {id:"challenge",category:"festive",rarity:"uncommon",crowds:busy},
 {id:"breakfast",category:"social",rarity:"common",kinds:["inn","relay","tavern","brewery"],crowds:occupied,hours:[5,11]},
 {id:"debt",category:"conflict",rarity:"common",crowds:occupied},
 {id:"caravan",category:"trade",rarity:"uncommon",kinds:["relay","inn"],hours:[6,20]},
 {id:"letter",category:"quest",rarity:"rare"},
 ...contextualEvents.map(({id,category,rarity,era})=>({id,category,rarity,era}))
];
