import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_STAT_ROOM_SETTINGS,
  getStatRoomSettings,
  setStatRoomSettings,
  subscribeToStatRoomSettings,
  type StatRoomSettings,
  type StatRoomSettingsPatch,
  type StatTokenDockPosition,
} from "../services/statRoomSettings";

export function useStatRoomSettings(enabled: boolean) {
  const [settings, setSettings] = useState<StatRoomSettings>(DEFAULT_STAT_ROOM_SETTINGS);
  const [loading, setLoading] = useState(enabled);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setSettings(DEFAULT_STAT_ROOM_SETTINGS);
      setLoading(false);
      setError(null);
      return undefined;
    }

    let mounted = true;
    let observedSettings=false;
    setLoading(true);

    void getStatRoomSettings()
      .then((next) => {
        if (!mounted||observedSettings) return;
        setSettings(next);
        setError(null);
      })
      .catch(() => {
        if (mounted&&!observedSettings) setError("Unable to read Stats room settings.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const unsubscribe = subscribeToStatRoomSettings((next) => {
      if (!mounted) return;
      observedSettings=true;
      setSettings(next);
      setError(null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [enabled]);

  const savePatch = useCallback(async (
    patch: StatRoomSettingsPatch,
  ) => {
    setSaving(true);
    setError(null);
    try {
      const next = await setStatRoomSettings(patch);
      setSettings(next);
      return next;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update Stats room settings.");
      throw cause;
    } finally {
      setSaving(false);
    }
  }, []);

  const setAllowPlayerConditions = useCallback(
    (enabledForPlayers: boolean) => savePatch({ allowPlayerConditions: enabledForPlayers }),
    [savePatch],
  );

  const setTokenStatsPosition = useCallback(
    (position: StatTokenDockPosition) => savePatch({ tokenStatsPosition: position }),
    [savePatch],
  );

  return {
    settings,
    loading,
    saving,
    error,
    setAllowPlayerConditions,
    setTokenStatsPosition,
    savePatch,
  };
}
