// Keep independent Owlbear visibility and Stat Tracker data restrictions.
export function visionRosterVisibility(token:{visible:boolean}){return token.visible?"rosterVisible":"rosterMasked";}
export function visionSceneReady(setup:{walls:boolean;playerVision:boolean;filled:boolean|null}|null|undefined){return !!setup?.walls&&setup.playerVision&&setup.filled===true;}
