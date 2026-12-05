import { useCallback, useEffect, useMemo, useState } from "react";
import type {Item} from "@owlbear-rodeo/sdk";
import {useRememberedText} from "../../../shared/hooks/useRememberedUi";
import {itemsToTrackedItems} from "../services/rangeItemSelection";
import {currentRangeSelection,decodeRangeSelection,encodeRangeSelection} from "../services/rangeSelectionMemory";
import type { RangeDistanceUnit, RangeMeasurementMode, RangePreferences, RangeTrackedItem } from "../rangeTypes";
import { createMeasurement } from "../services/rangeGeometry";
import { createRangePreset, defaultRangePresets } from "../services/rangePresets";
import { readRangePreferences, resetRangePreferences, writeRangePreferences } from "../services/rangeStorage";
import type { RangeGridInfo } from "../rangeTypes";

export function useRangeState(gridInfo: RangeGridInfo, items:Item[], itemsReady:boolean) {
  const [originId,setOriginId]=useRememberedText("range/origin");
  const [targetMemory,setTargetMemory]=useRememberedText("range/targets","[]");
  const targetIds=useMemo(()=>decodeRangeSelection(targetMemory),[targetMemory]);
  const [resolved,setResolved]=useState<RangeTrackedItem[]>([]);
  const [resolving,setResolving]=useState(false);
  const selection=useMemo(()=>currentRangeSelection(itemsReady?items:[],originId,targetIds),[items,itemsReady,originId,targetIds]);
  useEffect(()=>{
    let active=true;
    const selected=[...(selection.origin?[selection.origin]:[]),...selection.targets];
    const unique=[...new Map(selected.map(item=>[item.id,item])).values()];
    if(!unique.length){setResolved([]);setResolving(false);return;}
    setResolving(true);
    void itemsToTrackedItems(unique).then(next=>{if(active)setResolved(next);}).catch(()=>{if(active)setResolved([]);}).finally(()=>{if(active)setResolving(false);});
    return()=>{active=false;};
  },[selection]);
  const resolvedById=useMemo(()=>new Map(resolved.map(item=>[item.itemId,item])),[resolved]);
  const origin=selection.origin?resolvedById.get(selection.origin.id):undefined;
  const targets=useMemo(()=>selection.targets.flatMap(item=>{const value=resolvedById.get(item.id);return value?[value]:[];}),[selection,resolvedById]);
  const setOrigin=useCallback((item:RangeTrackedItem)=>setOriginId(item.itemId),[setOriginId]);
  const [preferences, setPreferences] = useState<RangePreferences>(() => readRangePreferences());

  useEffect(() => {
    writeRangePreferences(preferences);
  }, [preferences]);

  const measurements = useMemo(() => {
    if (!origin) return [];
    return targets.map((target) => createMeasurement(origin, target, gridInfo, preferences));
  }, [gridInfo, origin, preferences, targets]);

  const addTargets = useCallback((nextTargets: RangeTrackedItem[]) => {
    setTargetMemory(current=>encodeRangeSelection([...decodeRangeSelection(current),...nextTargets.map(target=>target.itemId)]));
  },[setTargetMemory]);
  const selectOrigin=useCallback((id:string)=>setOriginId(id),[setOriginId]);
  const addTargetId=useCallback((id:string)=>setTargetMemory(current=>encodeRangeSelection([...decodeRangeSelection(current),id])),[setTargetMemory]);
  const removeTarget=useCallback((id:string)=>setTargetMemory(current=>encodeRangeSelection(decodeRangeSelection(current).filter(x=>x!==id))),[setTargetMemory]);
  const clearTargets=useCallback(()=>setTargetMemory("[]"),[setTargetMemory]);
  const clearOrigin=useCallback(()=>setOriginId(""),[setOriginId]);

  const setMeasurementMode = useCallback((measurementMode: RangeMeasurementMode) => {
    setPreferences((current) => ({ ...current, measurementMode }));
  }, []);

  const setDefaultUnit = useCallback((defaultUnit: RangeDistanceUnit) => {
    setPreferences((current) => ({ ...current, defaultUnit }));
  }, []);

  const setSelectedPresetId = useCallback((selectedPresetId: string) => {
    setPreferences((current) => ({ ...current, selectedPresetId,rangeOverride:undefined }));
  }, []);

  const addPreset = useCallback((name: string, value: number, unit: RangeDistanceUnit) => {
    if(!name.trim()||!Number.isFinite(value)||value<0)return;
    const preset = createRangePreset(name, value, unit);
    setPreferences((current) => ({ ...current, selectedPresetId: preset.id,rangeOverride:undefined, presets: [...current.presets, preset] }));
  }, []);

  const removePreset = useCallback((presetId: string) => {
    setPreferences((current) => {
      const presets = current.presets.filter((preset) => preset.isDefault || preset.id !== presetId);
      return { ...current, presets, selectedPresetId: current.selectedPresetId === presetId ? presets[0]?.id : current.selectedPresetId };
    });
  }, []);

  const resetPresets = useCallback(() => {
    setPreferences((current) => ({ ...current, presets: defaultRangePresets, selectedPresetId: defaultRangePresets[0]?.id,rangeOverride:undefined }));
  }, []);

  const resetPreferences = useCallback(() => {
    setPreferences(resetRangePreferences());
  }, []);

  const updatePreferences=useCallback((patch:Partial<RangePreferences>)=>setPreferences(current=>({...current,...patch})),[]);
  return { originId,targetIds,selectOrigin,addTargetId,removeTarget,resolving,updatePreferences, addPreset, addTargets, clearOrigin, clearTargets, measurements, origin, preferences, removePreset, resetPreferences, resetPresets, setDefaultUnit, setMeasurementMode, setOrigin, setSelectedPresetId, targets };
}
