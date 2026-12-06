import {updateEmbeddedStatToken} from "../services/statEmbeddedProfileActions";
import {replaceTokenTrackers} from "../services/statBulkTrackers";
import {subscribeSceneReady} from "../../../core/obr/sdkEvents";
import {useAppPreferences} from "../../../core/preferences/AppPreferencesProvider";
import {presetsForSystem,withSystemPresets,createDndStatTrackerPresets} from "../services/statPresets";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import OBR, { type Item } from "@owlbear-rodeo/sdk";
import type {
  StatTokenInput,
  StatTokenType,
  StatTrackedToken,
  StatTracker,
  StatTrackerInput,
  StatTrackerState,
} from "../statTypes";
import {
  addTrackerToPreset,
  updateTrackerInPreset,
  createTrackersFromPreset,
  removeTrackerFromPreset as removeTrackerInputFromPreset,
  resetAllStatPresets,
  resetPresetForTokenType,
} from "../services/statPresets";
import {
  changeTrackerValue as changeValue,
  createTracker,
  setTrackerValue as setValue,
  toggleTracker as toggleValue,
  updateTracker as patchTracker,
} from "../services/statTrackers";
import {
  addTrackerToToken,
  createEmptyStatTrackerState,
  createTrackedToken,
  getDisplayGroups,
  removeTrackerFromToken,
  updateTokenTracker,
  updateTrackedToken,
} from "../services/statTokens";
import { moveTrackerInToken, type TrackerMoveDirection } from "../services/statTrackerOrder";
import { preserveRecordOrder } from "../services/statUiStability";
import { getTokenDisplayItems } from "../services/statTokenDisplay";
import {
  clearCurrentSceneStatTokenMetadata,
  getEmbeddedStatTokens,
  getLinkedStatTokenId,
  readEmbeddedStatToken,
} from "../services/statTokenSceneLinks";
import {
  readStatTrackerState,
  resetStatTrackerState,
  subscribeToStatTrackerState,
  writeStatTrackerState,
} from "../services/statStorage";

function touch(state: StatTrackerState): StatTrackerState {
  return { ...state, updatedAt: new Date().toISOString() };
}

function now(): string {
  return new Date().toISOString();
}

function timeValue(value: string | undefined): number {
  const parsed = value ? Date.parse(value) : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

function markItemProfileDirty(token: StatTrackedToken): StatTrackedToken {
  return token.sourceItemId
    ? { ...token, isItemMetadataSynced: false }
    : token;
}

function tokenRuntimeKey(token: StatTrackedToken): string {
  return [
    token.id,
    token.sourceItemId ?? "manual",
    token.updatedAt,
    token.isTracked === false ? "off" : "on",
    token.isItemMetadataSynced === true
      ? "synced"
      : token.isItemMetadataSynced === false
        ? "dirty"
        : "manual",
  ].join("|");
}

function mergeRoomState(
  current: StatTrackerState,
  incoming: StatTrackerState,
): StatTrackerState {
  const tokenById = new Map(incoming.tokens.map((token) => [token.id, token]));

  for (const token of current.tokens) {
    if (!token.sourceItemId) continue;

    const roomToken = tokenById.get(token.id);
    if (
      !roomToken ||
      token.isItemMetadataSynced === true ||
      timeValue(token.updatedAt) >= timeValue(roomToken.updatedAt)
    ) {
      tokenById.set(token.id, token);
    }
  }

  const next = { ...incoming, tokens: preserveRecordOrder(current.tokens, [...tokenById.values()]) };
  return JSON.stringify(next) === JSON.stringify(current) ? current : next;
}

function createPresetTrackers(
  tokenType: StatTokenInput["tokenType"],
  state: StatTrackerState,system:string,
): StatTracker[] {
  return createTrackersFromPreset(tokenType, presetsForSystem(state,system)).map(createTracker);
}

function createTokenWithPreset(
  input: StatTokenInput,
  state: StatTrackerState,system:string,
): StatTrackedToken {
  const token = createTrackedToken(input);

  return {
    ...token,
    trackers: createPresetTrackers(input.tokenType, state,system),
    isItemMetadataSynced: input.sourceItemId ? false : undefined,
  };
}

function createTokenFromObrItemWithPreset(
  item: Item,
  state: StatTrackerState,system:string,
): StatTrackedToken {
  return createTokenWithPreset(
    {
      sourceItemId: item.id,
      name: item.name || "Token",
      tokenType: "enemy",
    },
    state,system,
  );
}

export function useStatTrackerState(isObrReady: boolean) {
  const {gameSystem:system}=useAppPreferences();
  const [model,setModel]=useState(()=>({state:createEmptyStatTrackerState(),edit:0,pfEdit:0,dndEdit:0}));
  const {state,edit,pfEdit,dndEdit}=model;
  const [storageError,setStorageError]=useState(false);
  const storageFailed=useRef(false);storageFailed.current=storageError;
  const [storageReady,setStorageReady]=useState(false);
  const [retryStorage,setRetryStorage]=useState(0);
  const savedPresets=useRef({pf:0,dnd:0});
  const hasLoaded=useRef(false);
  const savedEdit=useRef(0);
  const setState=useCallback((update:StatTrackerState|((s:StatTrackerState)=>StatTrackerState))=>{
    setModel(current=>{
      const next=typeof update==="function"?update(current.state):update;
      return next===current.state?current:{...current,state:next};
    });
  },[]);
  const setEditedState=useCallback((update:(s:StatTrackerState)=>StatTrackerState,presetSystem?:string)=>{
    setModel(current=>{
      if(!hasLoaded.current||storageFailed.current)return current;
      const next=update(current.state);
      return next===current.state?current:{...current,state:next,edit:current.edit+(presetSystem?0:1),pfEdit:current.pfEdit+(presetSystem&&presetSystem!=="DND5E"?1:0),dndEdit:current.dndEdit+(presetSystem==="DND5E"?1:0)};
    });
  },[]);

  useEffect(() => {
    if (OBR.isAvailable && !isObrReady) {
      hasLoaded.current = false;
      return undefined;
    }

    let mounted = true;
    hasLoaded.current = false;setStorageReady(false);setStorageError(false);

    void readStatTrackerState()
      .then((next) => {
        if (!mounted) return;
        hasLoaded.current = true;setStorageReady(true);setStorageError(false);
        setState((current) => mergeRoomState(current, next));
      })
      .catch(() => {
        if(mounted){setStorageError(true);setStorageReady(false);}
        // Keep the in-memory state and never enable writes after a failed read.
      });

    const unsubscribe = subscribeToStatTrackerState((next) => {
      if (!mounted) return;
      if(!hasLoaded.current)return;
      setState((current) => mergeRoomState(current, next));
    },()=>{if(mounted)setStorageError(true);});

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isObrReady,retryStorage]);

  useEffect(() => {
    if(!hasLoaded.current||storageError)return;
    const shared=savedEdit.current!==edit,systems:string[]=[];
    if(savedPresets.current.pf!==pfEdit)systems.push("PF2E");
    if(savedPresets.current.dnd!==dndEdit)systems.push("DND5E");
    if(!shared&&!systems.length)return;
    if(OBR.isAvailable&&!isObrReady)return;
    savedEdit.current=edit;savedPresets.current={pf:pfEdit,dnd:dndEdit};
    void writeStatTrackerState(state,{shared,systems}).catch(error=>{console.warn("[Stats storage]",error);setStorageError(true);});
  },[isObrReady,state,edit,pfEdit,dndEdit,storageError]);

  const tokens = state.tokens;
  const groups = state.groups;
  const presets = useMemo(()=>presetsForSystem(state,system),[state.presets,state.dndPresets,system]);

  const hydrateSceneItems = useCallback((items: Item[]) => {
    const embeddedTokens = getEmbeddedStatTokens(items);
    const embeddedById = new Map<string, StatTrackedToken>();

    for (const token of embeddedTokens) {
      const existing = embeddedById.get(token.id);
      if (!existing || timeValue(token.updatedAt) > timeValue(existing.updatedAt)) {
        embeddedById.set(token.id, token);
      }
    }

    setState((current) => {
      const currentById = new Map(current.tokens.map((token) => [token.id, token]));
      const nextTokens = current.tokens.filter((token) => {
        if (!token.sourceItemId) return true;
        if (embeddedById.has(token.id)) return false;
        return token.isItemMetadataSynced !== true;
      });

      for (const embedded of embeddedById.values()) {
        const currentToken = currentById.get(embedded.id);
        let nextToken = embedded;

        if (
          currentToken && currentToken.isItemMetadataSynced===false &&
          timeValue(currentToken.updatedAt) > timeValue(embedded.updatedAt)
        ) {
          nextToken = {
            ...currentToken,
            sourceItemId: embedded.sourceItemId,
            isItemMetadataSynced: false,
          };
        }

        nextTokens.push(nextToken);
      }

      const orderedTokens = preserveRecordOrder(current.tokens, nextTokens);
      const changed =
        orderedTokens.length !== current.tokens.length ||
        orderedTokens.some(
          (token, index) =>
            tokenRuntimeKey(token) !== tokenRuntimeKey(current.tokens[index]) ||
            JSON.stringify(token)!==JSON.stringify(current.tokens[index]),
        );

      return changed ? touch({ ...current, tokens: orderedTokens }) : current;
    });
  }, []);

  const addToken = useCallback((input: StatTokenInput) => {
    setEditedState((current) =>
      touch({
        ...current,
        tokens: [...current.tokens, createTokenWithPreset(input, current,system)],
      }),
    );
  }, [system]);

  const addItems = useCallback((items: Item[]) => {
    setEditedState((current) => {
      const nextTokens = [...current.tokens];
      let changed = false;

      for (const item of items) {
        const linkedTokenId = getLinkedStatTokenId(item);
        const embedded = readEmbeddedStatToken(item);
        const existingIndex = nextTokens.findIndex(
          (token) =>
            token.sourceItemId === item.id ||
            (linkedTokenId !== undefined && token.id === linkedTokenId) ||
            (embedded !== undefined && token.id === embedded.id),
        );

        if (existingIndex >= 0) {
          const existing = nextTokens[existingIndex];
          if (existing && existing.isTracked === false) {
            nextTokens[existingIndex] = {
              ...existing,
              isTracked: true,
              isItemMetadataSynced: existing.sourceItemId ? false : undefined,
              updatedAt: now(),
            };
            changed = true;
          }
          continue;
        }

        if (embedded) {
          nextTokens.push({
            ...embedded,
            sourceItemId: item.id,
            isTracked: true,
            isItemMetadataSynced: false,
            updatedAt: now(),
          });
          changed = true;
          continue;
        }

        const created = createTokenFromObrItemWithPreset(item, current,system);
        if (linkedTokenId) created.id = linkedTokenId;
        nextTokens.push(created);
        changed = true;
      }

      return changed ? touch({ ...current, tokens: nextTokens }) : current;
    });
  }, [system]);

  const removeItems = useCallback((items: Item[]) => {
    setEditedState((current) => {
      const sourceItemIds = new Set(items.map((item) => item.id));
      const linkedTokenIds = new Set(
        items
          .map(getLinkedStatTokenId)
          .filter((tokenId): tokenId is string => Boolean(tokenId)),
      );
      let changed = false;

      const nextTokens = current.tokens.map((token) => {
        const matches =
          linkedTokenIds.has(token.id) ||
          (token.sourceItemId !== undefined && sourceItemIds.has(token.sourceItemId));
        if (!matches || token.isTracked === false) return token;

        changed = true;
        return {
          ...token,
          isTracked: false,
          isItemMetadataSynced: token.sourceItemId ? false : undefined,
          updatedAt: now(),
        };
      });

      return changed ? touch({ ...current, tokens: nextTokens }) : current;
    });
  }, []);

  const updateToken = useCallback(
    (tokenId: string, patch: Partial<StatTokenInput>) => {
      setEditedState((current) =>
        touch({
          ...current,
          tokens: current.tokens.map((token) =>
            token.id === tokenId
              ? markItemProfileDirty(updateTrackedToken(token, patch))
              : token,
          ),
        }),
      );
    },
    [],
  );

  const removeToken = useCallback((tokenId: string) => {
    setEditedState((current) => {
      let changed = false;
      const nextTokens = current.tokens.map((token) => {
        if (token.id !== tokenId || token.isTracked === false) return token;
        changed = true;
        return {
          ...token,
          isTracked: false,
          isItemMetadataSynced: token.sourceItemId ? false : undefined,
          updatedAt: now(),
        };
      });

      return changed ? touch({ ...current, tokens: nextTokens }) : current;
    });
  }, []);

  const mapToken = useCallback(
    (tokenId: string, update: (token: StatTrackedToken) => StatTrackedToken) => {
      setEditedState((current) =>
        touch({
          ...current,
          tokens: current.tokens.map((token) =>
            token.id === tokenId ? markItemProfileDirty(update(token)) : token,
          ),
        }),
      );
    },
    [],
  );

  const addTracker = useCallback(
    (tokenId: string, input: StatTrackerInput) => {
      mapToken(tokenId, (token) => addTrackerToToken(token, createTracker(input)));
    },
    [mapToken],
  );

  const changeAllTrackers = useCallback(async (target:StatTrackedToken,mode:"clear"|"preset")=>{
    if(!hasLoaded.current||storageFailed.current)throw Error("statsStorageUnavailable");
    // A linked token is a physical scene instance. Do not edit every copy
    // of a canonical ID or publish a stale profile to the room.
    if(OBR.isAvailable&&target.sourceItemId){
      const roomId=OBR.room.id;
      let changed=false;
      const off=subscribeSceneReady(()=>{changed=true;});
      const assertCurrent=()=>{if(changed||OBR.room.id!==roomId)throw Error("statsSceneChanged");};
      try{
        if(await OBR.player.getRole()!=="GM"||!await OBR.scene.isReady())throw Error("statsPermission");
        assertCurrent();
        const latest=mode==="preset"?await readStatTrackerState():undefined;
        assertCurrent();
        const updated=await updateEmbeddedStatToken(target.sourceItemId,current=>{
          assertCurrent();
          if(current.id!==target.id||current.isTracked===false)throw Error("statsTokenChanged");
          return replaceTokenTrackers(current,latest?createPresetTrackers(current.tokenType,latest,system):[]);
        });
        if(!updated)throw Error("statsTokenChanged");
      }finally{off();}
      return;
    }
    setEditedState(current=>{
      let changed=false;
      const tokens=current.tokens.map(token=>{
        if(token.id!==target.id||token.sourceItemId!==target.sourceItemId)return token;
        const next=replaceTokenTrackers(token,mode==="preset"?createPresetTrackers(token.tokenType,current,system):[]);
        if(next!==token)changed=true;
        return next;
      });
      return changed?touch({...current,tokens}):current;
    });
  },[system,setEditedState]);

  const updateTracker = useCallback(
    (
      tokenId: string,
      trackerId: string,
      patch: Partial<StatTrackerInput>,
    ) => {
      mapToken(tokenId, (token) =>
        updateTokenTracker(token, trackerId, (tracker) =>
          patchTracker(tracker, patch),
        ),
      );
    },
    [mapToken],
  );

  const moveTracker = useCallback(
    (tokenId: string, trackerId: string, direction: TrackerMoveDirection) => {
      setEditedState(current => {
        let changed = false;
        const tokens = current.tokens.map(token => {
          if (token.id !== tokenId) return token;
          const next = moveTrackerInToken(token, trackerId, direction);
          if (next !== token) changed = true;
          return next;
        });
        return changed ? touch({ ...current, tokens }) : current;
      });
    }, [],
  );

  const removeTracker = useCallback(
    (tokenId: string, trackerId: string) => {
      mapToken(tokenId, (token) => removeTrackerFromToken(token, trackerId));
    },
    [mapToken],
  );

  const changeTrackerValue = useCallback(
    (tokenId: string, trackerId: string, delta: number) => {
      mapToken(tokenId, (token) =>
        updateTokenTracker(token, trackerId, (tracker) =>
          changeValue(tracker, delta),
        ),
      );
    },
    [mapToken],
  );

  const setTrackerValue = useCallback(
    (tokenId: string, trackerId: string, value: number) => {
      mapToken(tokenId, (token) =>
        updateTokenTracker(token, trackerId, (tracker) =>
          setValue(tracker, value),
        ),
      );
    },
    [mapToken],
  );

  const toggleTracker = useCallback(
    (tokenId: string, trackerId: string) => {
      mapToken(tokenId, (token) =>
        updateTokenTracker(token, trackerId, toggleValue),
      );
    },
    [mapToken],
  );

  const addTrackerToPresetForType=useCallback((tokenType:StatTokenType,input:StatTrackerInput)=>{
    setEditedState(current=>touch(withSystemPresets(current,system,addTrackerToPreset(presetsForSystem(current,system),tokenType,input))),system);
  },[system]);
  const updateTrackerInPresetForType=useCallback((tokenType:StatTokenType,index:number,input:StatTrackerInput)=>{
    setEditedState(current=>touch(withSystemPresets(current,system,updateTrackerInPreset(presetsForSystem(current,system),tokenType,index,input))),system);
  },[system]);
  const removeTrackerFromPresetForType=useCallback((tokenType:StatTokenType,index:number)=>{
    setEditedState(current=>touch(withSystemPresets(current,system,removeTrackerInputFromPreset(presetsForSystem(current,system),tokenType,index))),system);
  },[system]);
  const resetPreset=useCallback((tokenType:StatTokenType)=>{
    setEditedState(current=>touch(withSystemPresets(current,system,system==="DND5E"?{...presetsForSystem(current,system),[tokenType]:createDndStatTrackerPresets()[tokenType]}:resetPresetForTokenType(current.presets,tokenType))),system);
  },[system]);
  const resetPresets=useCallback(()=>{
    setEditedState(current=>touch(withSystemPresets(current,system,system==="DND5E"?createDndStatTrackerPresets():resetAllStatPresets())),system);
  },[system]);

  const resetTracker = useCallback(() => {
    void (async () => {
      if(!hasLoaded.current)return;
      if (OBR.isAvailable && isObrReady) {
        if(await OBR.player.getRole()!=="GM")return;
        await clearCurrentSceneStatTokenMetadata().catch(() => undefined);
      }
      const next = await resetStatTrackerState();
      hasLoaded.current = true;
      setState(next);
    })().catch(error=>{console.warn("[Stats reset]",error);setStorageError(true);});
  }, [isObrReady]);

  const displayGroups = useMemo(() => getDisplayGroups(state), [state]);
  const trackedTokens = useMemo(
    () => tokens.filter((token) => token.isTracked !== false),
    [tokens],
  );

  const summary = useMemo(() => {
    const trackerCount = trackedTokens.reduce(
      (total, token) => total + token.trackers.length,
      0,
    );
    const visibleOnTokenCount = trackedTokens.reduce(
      (total, token) => total + getTokenDisplayItems(token).length,
      0,
    );

    return {
      tokenCount: trackedTokens.length,
      trackerCount,
      groupCount: groups.filter((group) =>
        group.tokenIds.some((tokenId) =>
          trackedTokens.some((token) => token.id === tokenId),
        ),
      ).length,
      visibleOnTokenCount,
    };
  }, [groups, trackedTokens]);

  return {
    storageError,storageReady,retryStorage:()=>setRetryStorage(n=>n+1),
    addItems,
    addToken,
    addTracker,
    addTrackerToPreset: addTrackerToPresetForType,
    updateTrackerInPreset: updateTrackerInPresetForType,
    changeAllTrackers,
    changeTrackerValue,
    displayGroups,
    groups,
    hydrateSceneItems,
    presets,
    removeItems,
    removeToken,
    removeTracker,
    moveTracker,
    removeTrackerFromPreset: removeTrackerFromPresetForType,
    resetPreset,
    resetPresets,
    resetTracker,
    setTrackerValue,
    state,
    summary,
    toggleTracker,
    tokens,
    updateToken,
    updateTracker,
  };
}
