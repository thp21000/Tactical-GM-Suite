export type StatTokenType =
  | "pc"
  | "npc"
  | "enemy"
  | "mount"
  | "object"
  | "trap"
  | "familiar"
  | "other";

export type StatTrackerVisualType = "icon" | "bar" | "counter" | "readonly" | "toggle";

export type StatTrackerRole = "none" | "hp" | "ac" | "tempHp";

export type StatTrackerVisibility = "gm" | "private" | "public";

/** @deprecated Conservé uniquement pour lire les anciennes données. */
export type StatTrackerSkinId =
  | "neutral"
  | "red"
  | "blue"
  | "purple"
  | "gold"
  | "green"
  | "orange"
  | "steel"
  | "dark";

export type StatTrackerIconCategory = "body" | "arcane" | "resource" | "object";

export type StatTrackerIcon = {
  id: string;
  label: string;
  category: StatTrackerIconCategory;
  src?: string;
  symbol: string;
};

export type StatConditionSeverity = "none" | "value" | "staged";

export type StatConditionDurationType =
  | "manual"
  | "rounds"
  | "encounter"
  | "rest";

export type StatConditionTokenDisplayMode =
  | "badge"
  | "icon"
  | "hidden";

export type StatConditionDerivationMode = "while-active" | "on-apply";

export type StatConditionDerivationSource = {
  conditionId: string;
  mode: StatConditionDerivationMode;
};

export type StatConditionEffectTarget =
  | "armor-class"
  | "attack-roll"
  | "saving-throw"
  | "skill-check"
  | "perception"
  | "speed"
  | "actions"
  | "reactions"
  | "visibility"
  | "flat-check"
  | "initiative"
  | "other";

export type StatConditionEffectMode =
  | "status-penalty"
  | "circumstance-penalty"
  | "status-bonus"
  | "circumstance-bonus"
  | "set"
  | "disable"
  | "informational";

export type StatConditionCategory =
  | "physical"
  | "mental"
  | "sensory"
  | "magical"
  | "movement"
  | "combat"
  | "other";

export type StatConditionDefinition = {
  id: string;
  label: string;
  shortLabel: string;
  description?: string;
  severityType: StatConditionSeverity;
  iconId: string;
  category: StatConditionCategory;
  effects?: StatConditionEffect[];
};

export type StatConditionEffect = {
  id: string;
  label: string;
  shortLabel: string;
  target: StatConditionEffectTarget;
  mode: StatConditionEffectMode;
  value?: number;
  scalesWithConditionValue?: boolean;
  description?: string;
};

export type StatTokenCondition = {
  id: string;
  conditionId: string;
  label: string;
  shortLabel: string;
  iconId: string;
  value?: number;
  durationType?: StatConditionDurationType;
  durationValue?: number;
  remainingRounds?: number;
  /** Rencontre d'initiative qui pilote une durée en rounds ou "Rencontre". */
  initiativeEncounterId?: string;
  /** Round où une durée en rounds a été (re)configurée. */
  initiativeStartRound?: number;
  /** Round d'expiration absolu utilisé pour calculer les rounds restants. */
  initiativeExpiresAtRound?: number;
  source?: string;
  note?: string;
  /** Reference to local GM-only legacy condition text. */
  privateTextRef?: {version:1;id:string};
  showOnToken?: boolean;
  tokenDisplayMode?: StatConditionTokenDisplayMode;
  tokenDisplayPriority?: number;
  visibility?: StatTrackerVisibility;
  /**
   * True/undefined = la condition a été appliquée explicitement par un utilisateur.
   * False = elle existe uniquement comme conséquence automatique d'une autre condition.
   */
  isExplicit?: boolean;
  /** Sources automatiques qui maintiennent ou ont initialement appliqué cette condition. */
  derivedFrom?: StatConditionDerivationSource[];
  createdAt: string;
  updatedAt: string;
};

export type StatTracker = {
  id: string;
  name: string;
  /** Optional built-in label key; custom names remain literal. */
  nameKey?: string;
  visualType: StatTrackerVisualType;
  /** Explicit semantic role; independent of name, icon and visibility. */
  semanticRole?: StatTrackerRole;
  iconId: string;
  /** @deprecated Anciennes sauvegardes uniquement. Le style vient maintenant de l'icône. */
  skinId?: StatTrackerSkinId;
  current?: number;
  max?: number;
  value?: number;
  enabled?: boolean;
  visibility: StatTrackerVisibility;
  canPlayerEdit: boolean;
  showOnToken: boolean;
  /** False hides only the name in the scene Stat Dock. Legacy undefined = true. */
  showTitleOnToken?: boolean;
  /** Play the icon SFX on a value change; legacy undefined = enabled. */
  soundOnValueChange?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StatTrackedToken = {
  id: string;
  sourceItemId?: string;
  name: string;
  tokenType: StatTokenType;
  trackers: StatTracker[];
  conditions: StatTokenCondition[];
  groupId?: string;
  assignedPlayerId?: string;
  assignedPlayerName?: string;
  notes?: string;
  /** Runtime reference to the local GM note; text is not part of this reference. */
  privateNoteRef?: {version:1;id:string};
  isHiddenFromPlayers: boolean;
  /** Display the profile name independently of the visible trackers. */
  showNameOnToken?: boolean;
  /** False = profil conservé dans le token Owlbear mais non affiché dans le Stat Tracker. */
  isTracked?: boolean;
  /**
   * État runtime uniquement. True signifie que la version courante du profil a
   * bien été écrite dans les métadonnées du token Owlbear de la scène active.
   * Cette propriété n'est jamais sérialisée dans le token ni dans la room.
   */
  isItemMetadataSynced?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StatTokenGroup = {
  id: string;
  name: string;
  tokenIds: string[];
  primaryTokenId?: string;
  isCollapsed: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StatTrackerInput = {
  name: string;
  /** Optional built-in label key; custom names remain literal. */
  nameKey?: string;
  visualType: StatTrackerVisualType;
  /** Explicit semantic role; independent of name, icon and visibility. */
  semanticRole?: StatTrackerRole;
  iconId: string;
  /** @deprecated Ignoré lors de la création/modification. */
  skinId?: StatTrackerSkinId;
  current?: number;
  max?: number;
  value?: number;
  enabled?: boolean;
  visibility?: StatTrackerVisibility;
  canPlayerEdit?: boolean;
  showOnToken?: boolean;
  showTitleOnToken?: boolean;
  /** Play the icon SFX on a value change; legacy undefined = enabled. */
  soundOnValueChange?: boolean;
};

export type StatTrackerPreset = {
  id: string;
  label: string;
  tokenType: StatTokenType;
  trackers: StatTrackerInput[];
  createdAt?: string;
  updatedAt?: string;
};

export type StatTrackerPresetMap = Record<StatTokenType, StatTrackerPreset>;

export type StatTrackerState = {
  id: string;
  tokens: StatTrackedToken[];
  groups: StatTokenGroup[];
  presets: StatTrackerPresetMap;
  dndPresets?: StatTrackerPresetMap;
  selectedTokenId?: string;
  createdAt: string;
  updatedAt: string;
};

export type StatTokenInput = {
  sourceItemId?: string;
  name: string;
  tokenType: StatTokenType;
  assignedPlayerId?: string;
  assignedPlayerName?: string;
  notes?: string;
  isHiddenFromPlayers?: boolean;
  showNameOnToken?: boolean;
};

export type StatTrackerSummary = {
  tokenCount: number;
  trackerCount: number;
  groupCount: number;
  visibleOnTokenCount: number;
};

export type StatDisplayGroup = {
  id: string;
  name: string;
  tokens: StatTrackedToken[];
  isGroup: boolean;
  isCollapsed: boolean;
};
