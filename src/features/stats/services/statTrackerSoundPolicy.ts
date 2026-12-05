import type { TokenSoundPolicy } from "./statTokenSoundSettings";
import type { StatTokenType, StatTracker, StatTrackerInput } from "../statTypes";
import { normalizeTrackerNumbers } from "./statTrackerNumbers.ts";

export function trackerSoundEnabled(tracker: {soundOnValueChange?: boolean}):boolean {
  return tracker.soundOnValueChange !== false;
}

// Only the active type's numeric state matters. Configuration-only changes
// (name, visibility, icon, reorder, sound toggle) never trigger the effect.
export function trackerSoundValueChanged(before:StatTrackerInput,after:StatTrackerInput):boolean {
  if(before.visualType!==after.visualType)return false;
  const a=normalizeTrackerNumbers(before), b=normalizeTrackerNumbers(after);
  switch(after.visualType){
    case "bar":
    case "icon":return a.current!==b.current||a.max!==b.max;
    case "counter":
    case "readonly":return a.value!==b.value;
    case "toggle":return a.enabled!==b.enabled;
  }
}

export function shouldPlayTrackerSound(before:StatTracker,after:StatTracker):boolean {
  return trackerSoundEnabled(after)&&trackerSoundValueChanged(before,after);
}

// null means the room policy has not been loaded or could not be read.
export function shouldPlayTokenTrackerSound(type:StatTokenType,before:StatTracker,after:StatTracker,policy:Readonly<TokenSoundPolicy>|null):boolean {
  return policy?.[type] === true && shouldPlayTrackerSound(before,after);
}
