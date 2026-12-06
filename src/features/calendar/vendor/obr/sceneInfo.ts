import {subscribeSceneReady,subscribeSceneMetadata} from "../../../../core/obr/sdkEvents";
import OBR from "@owlbear-rodeo/sdk";
import {SCENE_WEATHER_METADATA_KEY} from "./sceneWeatherMetadata";

export type ObrSceneInfo = {
  id: string;
  name?: string;
};

const CURRENT_SCENE_FALLBACK_ID = "current-obr-scene";

const onObrReady = async <T>(callback: () => Promise<T> | T, fallback: T): Promise<T> => {
  if (!OBR.isAvailable) return fallback;
  return new Promise((resolve) => {
    OBR.onReady(async () => {
      try {
        resolve(await callback());
      } catch {
        resolve(fallback);
      }
    });
  });
};

/**
 * SDK 3.1 exposes scene readiness and scene metadata, but not the scene name.
 * Return a stable current-scene placeholder id without inventing a GM/player name.
 * Metadata itself remains per active scene, so scene-weather assignment is still
 * stored on the actual OBR scene.
 */
export const getCurrentObrSceneInfo = async (): Promise<ObrSceneInfo | undefined> =>
  onObrReady(async () => {
    const ready = await OBR.scene.isReady();
    if (!ready) return undefined;
    return { id: CURRENT_SCENE_FALLBACK_ID };
  }, undefined);

export type ObrSceneChangeReason = "ready" | "metadata" | "poll";

export const subscribeToObrSceneChange = (callback: (reason: ObrSceneChangeReason) => void): (() => void) => {
  if (!OBR.isAvailable) return () => undefined;
  let cleanupReady: (() => void) | undefined;
  let cleanupMetadata: (() => void) | undefined;
  let active=true;
  let previous:string|undefined;
  OBR.onReady(() => {
    if(!active)return;
    cleanupReady = subscribeSceneReady((ready) => {
      previous=undefined;if (ready) callback("ready");
    });
    cleanupMetadata=subscribeSceneMetadata(metadata=>{
      const signature=JSON.stringify(metadata[SCENE_WEATHER_METADATA_KEY]??null);
      if(signature!==previous){previous=signature;callback("metadata");}
    });
  });
  return () => {
    active=false;cleanupReady?.();
    cleanupMetadata?.();
  };
};