// Ephemeral audio messages contain only catalog identifiers, never URLs,
// token names, values, or any other profile information.
export const TRACKER_SOUND_CHANNEL = "com.tactical-gm-suite.stats.sound.v1";
export type TrackerSoundEvent = { version: 1; id: string; iconId: string; variant: number };
export type SoundCatalog = Readonly<Record<string, readonly string[]>>;

export function decodeTrackerSoundEvent(data:unknown,catalog:SoundCatalog):TrackerSoundEvent|null {
  if(!data || typeof data!=="object")return null;
  const event=data as Partial<TrackerSoundEvent>;
  if(event.version!==1 || typeof event.id!=="string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(event.id) ||
    typeof event.iconId!=="string" || !Object.prototype.hasOwnProperty.call(catalog,event.iconId) ||
    typeof event.variant!=="number" || !Number.isInteger(event.variant) || event.variant<0 ||
    event.variant>=catalog[event.iconId].length) return null;
  return {version:1,id:event.id,iconId:event.iconId,variant:event.variant};
}

// Bounded, per-receiver deduplication. No persistent replay or room metadata.
export function createTrackerSoundReceiver(catalog:SoundCatalog,play:(event:TrackerSoundEvent)=>void) {
  const seen=new Set<string>();
  return (data:unknown,connectionId:string):boolean=>{
    const event=decodeTrackerSoundEvent(data,catalog);
    if(!event)return false;
    const key=JSON.stringify([connectionId,event.id]);
    if(seen.has(key))return false;
    seen.add(key);
    if(seen.size>512){const oldest=seen.values().next().value;if(oldest!==undefined)seen.delete(oldest);}
    play(event);
    return true;
  };
}
