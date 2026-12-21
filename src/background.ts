import {setupVisionRosterContextMenu} from "./features/environment/visionRosterContextMenu";
import {setupDetectionMapCleanup} from "./features/environment/detectionMapService";
import {setupRenderTelemetry} from "./features/environment/renderTelemetry";
import {setupNativeVisionPilotBackground} from "./features/environment/nativeVisionPilotBackground";
import {setupVisionPreviewBackground} from "./features/environment/visionPreviewBackground";
import {setupContextAmbienceBackground} from "./features/environment/contextAmbienceBackground";
import {setupEnvironmentFxBackground} from "./features/environment/environmentFxBackground";
import {setupNativePlayerVisionBackground} from "./features/environment/nativePlayerVisionBackground";
import {setupArchitectureCollisionBackground} from "./features/environment/architectureCollisionBackground";
import {setupNativeArchitectureBackground} from "./features/environment/nativeArchitectureBackground";
import {setupEnvironmentArchitectureTool} from "./features/environment/environmentArchitectureTool";
import {setupEnvironmentLightTool} from "./features/environment/environmentLightTool";
import {setupZoneMapAnchorBackground} from "./features/environment/zoneMapAnchorBackground";
import {setupEnvironmentZoneTool} from "./features/environment/environmentZoneTool";
import {setupEnvironmentSolarBackground} from "./features/environment/environmentSolarBackground";
import {setupEnvironmentCalendarSync} from "./features/environment/environmentCalendarSync";
import {setupEnvironmentBackground} from "./features/environment/environmentBackground";
import {setupTavernBackground} from "./features/tavern/tavernBackground";
import {setupBossBackground} from "./features/boss/bossBackground";
import {setupAutomaticBackup} from "./core/backup/automaticBackup";
import {setupLootBackground} from "./features/loot/setupLootBackground";
import {setupCalendarBackground} from "./features/calendar/setupCalendarBackground";
import {setupRangeOverlayBackground} from "./features/range/services/rangeOverlayBackground";
import {setupInitiativeTurnPresentation} from "./features/initiative/services/initiativeTurnPresentation";
import {setupInitiativeContextMenu} from "./features/initiative/hooks/useInitiativeContextMenu";
import { setupStatBackground } from "./features/stats/background/setupStatBackground";
import { setupTokenToolsBackground } from "./features/token-tools/setupTokenToolsBackground";

// Dedicated Owlbear background entrypoint.
// Loaded by manifest.background_url as soon as the extension is enabled in a room,
// independently from opening the Tactical GM Suite action popover.
// All persistent scene/context-menu integrations must be registered here.
setupStatBackground();
setupTokenToolsBackground();

setupInitiativeContextMenu();

setupInitiativeTurnPresentation();

setupRangeOverlayBackground();

setupCalendarBackground();

setupLootBackground();

setupAutomaticBackup();

setupBossBackground();

setupTavernBackground();

setupRenderTelemetry();
setupEnvironmentBackground();
setupEnvironmentCalendarSync();

setupEnvironmentSolarBackground();

setupEnvironmentZoneTool();
setupZoneMapAnchorBackground();

setupEnvironmentLightTool();
setupEnvironmentArchitectureTool();
setupNativeArchitectureBackground();
setupArchitectureCollisionBackground();
setupNativePlayerVisionBackground();

setupEnvironmentFxBackground();

setupContextAmbienceBackground();

setupVisionPreviewBackground();
setupNativeVisionPilotBackground();

setupDetectionMapCleanup();

setupVisionRosterContextMenu();
