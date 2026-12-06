import type {GameSystemPreference} from "../../core/config/appOptions";
export type DndZeroPolicy="auto"|"keep"|"dead";
import type {StatTokenType} from "../stats/statTypes";

// Legacy aliases remain accepted when reading saved encounters.
export type InitiativeParticipantType = StatTokenType | "creature" | "hazard" | "unknown";

export type InitiativeParticipant = {
  id: string;
  sourceItemId?: string;
  name: string;
  type: InitiativeParticipantType;
  initiative: number;
  groupId?: string;
  groupName?: string;
  tieBreaker?: number;
  dndTieOrder?: number;
  dndZeroPolicy?: DndZeroPolicy;
  isActive: boolean;
  isDefeated: boolean;
  isHiddenFromPlayers: boolean;
  conditions: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type InitiativeEncounterState = {
  id: string;
  name: string;
  round: number;
  rulesSystem?: GameSystemPreference;
  currentTurnIndex: number;
  /** Once a turn has advanced, sorting preserves the active participant. */
  hasStarted?: boolean;
  combatActive?: boolean;
  /** Temporary map controls; never copied to token profiles. */
  turnRange?: {key:string;sourceItemId:string;arrows?:boolean;circles?:boolean;reachId?:string|null};
  participants: InitiativeParticipant[];
  createdAt: string;
  updatedAt: string;
};

export type InitiativeParticipantInput = {
  name: string;
  type: InitiativeParticipantType;
  initiative: number;
  groupId?: string;
  groupName?: string;
  isActive?: boolean;
  isHiddenFromPlayers?: boolean;
  tieBreaker?: number;
  dndTieOrder?: number;
  dndZeroPolicy?: DndZeroPolicy;
  conditions: string[];
  notes?: string;
  sourceItemId?: string;
};
