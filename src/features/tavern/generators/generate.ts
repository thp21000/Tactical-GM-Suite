// Compatibility entry point for tests and external consumers. Runtime UI imports domains directly.
export {contextualIdentity} from "./identityGenerator.ts";
export {contextualPerson} from "./personGenerator.ts";
export {contextualRumor,contextualQuest,contextualLinkedQuest} from "./narrativeGenerator.ts";
export {contextualMenuItem} from "./menuGenerator.ts";
