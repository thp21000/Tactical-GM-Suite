import OBR from "@owlbear-rodeo/sdk";

export type ObrReadyState = {
  isAvailable: boolean;
  isReady: boolean;
  modeLabel: string;
};

export function isObrAvailable(): boolean {
  return OBR.isAvailable;
}

export function isObrReady(): boolean {
  return OBR.isReady;
}

export function getObrReadyState(): ObrReadyState {
  const isAvailable = isObrAvailable();
  const isReady = isObrReady();

  return {
    isAvailable,
    isReady,
    modeLabel: !isAvailable
      ? "Mode développement local"
      : isReady
        ? "Owlbear prêt"
        : "Owlbear détecté",
  };
}

export function subscribeToObrReady(onReady: () => void): () => void {
  if (!isObrAvailable() || isObrReady()) {
    return () => undefined;
  }

  let active=true;
  const unsubscribe = (OBR.onReady as (callback: () => void) => void | (() => void))(()=>{
    if(active)onReady();
  });
  return ()=>{
    if(!active)return;
    active=false;
    if(typeof unsubscribe==="function")unsubscribe();
  };
}
