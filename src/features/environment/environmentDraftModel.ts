export type DraftState={dirty:boolean;busy:boolean};
export type NavigationDecision="allow"|"confirm"|"busy";
export function draftNavigationDecision(states:Iterable<DraftState>,sameDestination=false):NavigationDecision{
 if(sameDestination)return "allow";
 let dirty=false;
 for(const state of states){if(state.busy)return "busy";if(state.dirty)dirty=true;}
 return dirty?"confirm":"allow";
}
