import {uiMemory} from "../../../../../core/storage/uiMemory";
import { useState, type CSSProperties } from "react";
import type { CalendarProject, SceneWeatherProfile, WeatherState, WeatherTrendKind, WindDirection } from "../../domain/types";
import { isSceneWeatherProfileEmpty, createDefaultSceneWeatherProfile } from "../../calendar/sceneWeather";
import { addMissingDefaultSceneWeatherProfiles, getMissingDefaultSceneWeatherProfiles } from "../../calendar/sceneWeatherDefaults";
import { WEATHER_BIOME_DEFINITIONS } from "../../calendar/weather/biomes";
import { t } from "../../i18n/messages";
import { WEATHER_STATES } from "../../calendar/weatherStates";
import { getWeatherStateLabel, getWeatherTrendLabel } from "../../calendar/weatherAdvancedSettings";
import { CollapsibleSection } from "../CollapsibleSection";

const weatherStates = WEATHER_STATES;
const trendKinds: WeatherTrendKind[] = ["cold", "warm", "wet", "dry", "windy", "calm", "stormy", "stable", "unstable"];
const windDirections: WindDirection[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

const smallHelp = (help: string) => <span title={help} style={{ color: "#93c5fd", cursor: "help", marginLeft: 4 }}>ⓘ</span>;
const parseOptionalNumber = (value: string): number | undefined => {
  const normalized = value.trim().replace(",", ".");
  if (!normalized || normalized === "-" || normalized === "." || normalized === "-.") return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const FieldLabel = ({ label, help }: { label: string; help: string }) => <div style={{ fontSize: 12 }}>{label}{smallHelp(help)}</div>;

const NumericInput = ({ label, help, value, onChange, inputStyle }: { label: string; help: string; value: number | undefined; onChange: (value: number | undefined) => void; inputStyle: CSSProperties }) => (
  <label style={{ display: "block" }}>
    <FieldLabel label={label} help={help} />
    <input inputMode="decimal" value={value ?? ""} onChange={(event) => onChange(parseOptionalNumber(event.target.value))} style={inputStyle} />
  </label>
);

const patchProfile = (project: CalendarProject, profileId: string, patch: Partial<SceneWeatherProfile>): CalendarProject => ({
  ...project,
  sceneWeatherProfiles: (project.sceneWeatherProfiles ?? []).map((profile) => profile.id === profileId ? { ...profile, ...patch } : profile)
});

const patchOverride = (project: CalendarProject, profile: SceneWeatherProfile, patch: Partial<SceneWeatherProfile["override"]>): CalendarProject =>
  patchProfile(project, profile.id, { override: { ...(profile.override ?? {}), ...patch } });

export const SceneWeatherProfilesSettingsSection = ({ project, onProjectUpdate, inputStyle }: { project: CalendarProject; onProjectUpdate: (project: CalendarProject) => void; inputStyle: CSSProperties }) => {
  const profiles = project.sceneWeatherProfiles ?? [];
  const [defaultProfilesMessage, setDefaultProfilesMessage] = useState<string | null>(null);
  const [expandedProfileIds, setExpandedProfileIds] = useState<Record<string, boolean>>({});
  const profileKey=(id:string)=>"calendar/sceneProfile/"+id;
  const profileOpen=(id:string)=>expandedProfileIds[id]??(uiMemory.read(profileKey(id))===true);
  const setProfileOpen = (profileId: string, open: boolean) => {uiMemory.write(profileKey(profileId),open);setExpandedProfileIds(current=>({...current,[profileId]:open}));};
  const toggleProfile = (profileId: string) => setProfileOpen(profileId,!profileOpen(profileId));
  const addProfile = () => {
    const nextProfile = createDefaultSceneWeatherProfile(project);
    onProjectUpdate({ ...project, sceneWeatherProfiles: [...profiles, nextProfile] });
    setProfileOpen(nextProfile.id, true);
  };
  const addMissingDefaults = () => {
    const missingCount = getMissingDefaultSceneWeatherProfiles(profiles).length;
    if (missingCount === 0) {
      setDefaultProfilesMessage(t(project.locale, "sceneWeather.defaultProfilesAlreadyPresent"));
      return;
    }
    onProjectUpdate(addMissingDefaultSceneWeatherProfiles(project));
    setDefaultProfilesMessage(t(project.locale, "sceneWeather.defaultProfilesAdded"));
  };
  const duplicateProfile = (profile: SceneWeatherProfile) => {
    const duplicatedProfile = { ...profile, id: `scene-weather-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: `${profile.name} ${project.locale === "fr" ? "(copie)" : "(copy)"}` };
    onProjectUpdate({
      ...project,
      sceneWeatherProfiles: [...profiles, duplicatedProfile]
    });
    setProfileOpen(duplicatedProfile.id, true);
  };

  return <div style={{ display: "grid", gap: 8 }}>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <button type="button" onClick={addProfile} style={buttonStyle}>{t(project.locale, "sceneWeather.addProfile")}</button>
      <button type="button" onClick={addMissingDefaults} style={buttonStyle}>{t(project.locale, "sceneWeather.addMissingDefaults")}</button>
    </div>
    {defaultProfilesMessage ? <div style={{ fontSize: 12, color: "#a7f3d0" }}>{defaultProfilesMessage}</div> : null}
    {profiles.length === 0 ? <div style={{ fontSize: 12, color: "#9ca3af" }}>{t(project.locale, "common.empty")}</div> : null}
    {profiles.map((profile) => {
      const isProfileOpen = profileOpen(profile.id);
      return <div key={profile.id} style={profileCardStyle}>
        <div style={profileHeaderStyle}>
          <button type="button" onClick={() => toggleProfile(profile.id)} style={profileHeaderButtonStyle}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0 }}>
              <span aria-hidden="true">{profile.icon ?? "🎬"}</span>
              <strong style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{profile.name}</strong>
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <span style={profileStatusStyle(profile.enabled)}>{profile.enabled ? t(project.locale, "sceneWeather.enabled") : t(project.locale, "sceneWeather.disabled")}</span>
              <span aria-hidden="true">{isProfileOpen ? "▾" : "▸"}</span>
            </span>
          </button>
          <label style={profileEnabledLabelStyle} title={t(project.locale, "sceneWeather.help.enabled")}><input type="checkbox" checked={profile.enabled} onChange={(event) => onProjectUpdate(patchProfile(project, profile.id, { enabled: event.target.checked }))} />{t(project.locale, "sceneWeather.enabled")}</label>
        </div>
        {isProfileOpen ? <div style={profileContentStyle}>
      {isSceneWeatherProfileEmpty(profile) ? <div style={{ color: "#fbbf24", fontSize: 12, marginBottom: 6 }}>{t(project.locale, "sceneWeather.emptyProfileWarning")}</div> : null}
      <CollapsibleSection title={t(project.locale, "sceneWeather.generalSection")} storageKey={`sceneWeather.generalSection.${profile.id}`}>
        <label style={{ display: "block" }}><FieldLabel label={t(project.locale, "seasons.name")} help={t(project.locale, "sceneWeather.help.name")} /><input value={profile.name} onChange={(event) => onProjectUpdate(patchProfile(project, profile.id, { name: event.target.value }))} style={inputStyle} /></label>
        <label style={{ display: "block" }}><FieldLabel label={t(project.locale, "seasons.icon")} help={t(project.locale, "sceneWeather.help.icon")} /><input value={profile.icon ?? ""} onChange={(event) => onProjectUpdate(patchProfile(project, profile.id, { icon: event.target.value || undefined }))} style={inputStyle} /></label>
        <NumericInput label={t(project.locale, "sceneWeather.transitionMinutes")} help={t(project.locale, "sceneWeather.help.transitionMinutes")} value={profile.transitionMinutes} onChange={(value) => onProjectUpdate(patchProfile(project, profile.id, { transitionMinutes: value }))} inputStyle={inputStyle} />
      </CollapsibleSection>
      <CollapsibleSection title={t(project.locale, "sceneWeather.biomeSection")} storageKey={`sceneWeather.biomeSection.${profile.id}`}>
        <label style={{ display: "block" }}><FieldLabel label={t(project.locale, "sceneWeather.forceBiome")} help={t(project.locale, "sceneWeather.help.forceBiome")} />
          <select value={profile.forceBiomeId ?? ""} onChange={(event) => onProjectUpdate(patchProfile(project, profile.id, { forceBiomeId: (event.target.value || undefined) as SceneWeatherProfile["forceBiomeId"] }))} style={inputStyle}>
            <option value="">{t(project.locale, "sceneWeather.noBiomeOverride")}</option>
            {WEATHER_BIOME_DEFINITIONS.map((biome) => <option key={biome.id} value={biome.id}>{biome.icon} {t(project.locale, biome.nameKey)}</option>)}
          </select>
        </label>
      </CollapsibleSection>
      <CollapsibleSection title={t(project.locale, "sceneWeather.skySection")} storageKey={`sceneWeather.skySection.${profile.id}`}>
        <label style={{ display: "block" }}><FieldLabel label={t(project.locale, "weatherOverride.state")} help={t(project.locale, "sceneWeather.help.state")} /><select value={profile.override.state ?? ""} onChange={(event) => onProjectUpdate(patchOverride(project, profile, { state: (event.target.value || undefined) as WeatherState | undefined }))} style={inputStyle}><option value="" />{weatherStates.map((state) => <option key={state} value={state}>{getWeatherStateLabel(project, state)}</option>)}</select></label>
        <label style={{ display: "block" }}><FieldLabel label={t(project.locale, "weatherOverride.dominantState")} help={t(project.locale, "sceneWeather.help.dominantState")} /><select value={profile.override.dominantState ?? ""} onChange={(event) => onProjectUpdate(patchOverride(project, profile, { dominantState: (event.target.value || undefined) as WeatherState | undefined }))} style={inputStyle}><option value="" />{weatherStates.map((state) => <option key={state} value={state}>{getWeatherStateLabel(project, state)}</option>)}</select></label>
        <label style={{ display: "block" }}><FieldLabel label={t(project.locale, "weather.trend")} help={t(project.locale, "sceneWeather.help.trend")} /><select value={profile.override.trendKind ?? ""} onChange={(event) => onProjectUpdate(patchOverride(project, profile, { trendKind: (event.target.value || undefined) as WeatherTrendKind | undefined }))} style={inputStyle}><option value="" />{trendKinds.map((trend) => <option key={trend} value={trend}>{getWeatherTrendLabel(project, trend)}</option>)}</select></label>
      </CollapsibleSection>
      <CollapsibleSection title={t(project.locale, "sceneWeather.temperatureSection")} storageKey={`sceneWeather.temperatureSection.${profile.id}`}>
        <NumericInput label={t(project.locale, "weatherOverride.temperature")} help={t(project.locale, "sceneWeather.help.temperature")} value={profile.override.temperature} onChange={(value) => onProjectUpdate(patchOverride(project, profile, { temperature: value }))} inputStyle={inputStyle} />
        <NumericInput label={t(project.locale, "sceneWeather.dailyMinTemperature")} help={t(project.locale, "sceneWeather.help.dailyMinTemperature")} value={profile.override.dailyMinTemperature} onChange={(value) => onProjectUpdate(patchOverride(project, profile, { dailyMinTemperature: value }))} inputStyle={inputStyle} />
        <NumericInput label={t(project.locale, "sceneWeather.dailyMaxTemperature")} help={t(project.locale, "sceneWeather.help.dailyMaxTemperature")} value={profile.override.dailyMaxTemperature} onChange={(value) => onProjectUpdate(patchOverride(project, profile, { dailyMaxTemperature: value }))} inputStyle={inputStyle} />
      </CollapsibleSection>
      <CollapsibleSection title={t(project.locale, "sceneWeather.rainSection")} storageKey={`sceneWeather.rainSection.${profile.id}`}>
        <NumericInput label={t(project.locale, "weatherOverride.rain")} help={t(project.locale, "sceneWeather.help.rain")} value={profile.override.rain} onChange={(value) => onProjectUpdate(patchOverride(project, profile, { rain: value }))} inputStyle={inputStyle} />
        <NumericInput label={t(project.locale, "sceneWeather.dailyRainTotal")} help={t(project.locale, "sceneWeather.help.dailyRainTotal")} value={profile.override.dailyRainTotal} onChange={(value) => onProjectUpdate(patchOverride(project, profile, { dailyRainTotal: value }))} inputStyle={inputStyle} />
      </CollapsibleSection>
      <CollapsibleSection title={t(project.locale, "sceneWeather.windSection")} storageKey={`sceneWeather.windSection.${profile.id}`}>
        <NumericInput label={t(project.locale, "weatherOverride.wind")} help={t(project.locale, "sceneWeather.help.windSpeed")} value={profile.override.windSpeed} onChange={(value) => onProjectUpdate(patchOverride(project, profile, { windSpeed: value }))} inputStyle={inputStyle} />
        <label style={{ display: "block" }}><FieldLabel label={t(project.locale, "weatherOverride.windDirection")} help={t(project.locale, "sceneWeather.help.windDirection")} /><select value={profile.override.windDirection ?? ""} onChange={(event) => onProjectUpdate(patchOverride(project, profile, { windDirection: (event.target.value || undefined) as WindDirection | undefined }))} style={inputStyle}><option value="" />{windDirections.map((direction) => <option key={direction} value={direction}>{direction}</option>)}</select></label>
      </CollapsibleSection>
      <CollapsibleSection title={t(project.locale, "sceneWeather.noteSection")} storageKey={`sceneWeather.noteSection.${profile.id}`}>
        <label style={{ display: "block" }}><FieldLabel label={t(project.locale, "weatherOverride.gmNote")} help={t(project.locale, "sceneWeather.help.gmNote")} /><textarea value={profile.override.gmNote ?? ""} onChange={(event) => onProjectUpdate(patchOverride(project, profile, { gmNote: event.target.value || undefined }))} style={{ ...inputStyle, minHeight: 56 }} /></label>
      </CollapsibleSection>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
        <button type="button" onClick={() => duplicateProfile(profile)} style={buttonStyle}>{t(project.locale, "sceneWeather.duplicateProfile")}</button>
        <button type="button" onClick={() => { if (confirm(t(project.locale, "sceneWeather.confirmDelete"))) onProjectUpdate({ ...project, sceneWeatherProfiles: profiles.filter((item) => item.id !== profile.id) }); }} style={dangerButtonStyle}>{t(project.locale, "sceneWeather.deleteProfile")}</button>
      </div>
        </div> : null}
      </div>;
    })}
  </div>;
};

const profileCardStyle: CSSProperties = { border: "1px solid #374151", borderRadius: 8, overflow: "hidden", background: "#111827" };
const profileHeaderStyle: CSSProperties = { display: "flex", alignItems: "stretch", gap: 0, background: "#161b2b" };
const profileHeaderButtonStyle: CSSProperties = { flex: 1, minWidth: 0, border: 0, background: "transparent", color: "#e5e7eb", padding: "8px 10px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, textAlign: "left" };
const profileEnabledLabelStyle: CSSProperties = { display: "flex", gap: 4, alignItems: "center", fontSize: 12, padding: "0 10px", borderLeft: "1px solid #374151", color: "#d1d5db", flexShrink: 0 };
const profileContentStyle: CSSProperties = { padding: 8, background: "#10131a" };
const profileStatusStyle = (enabled: boolean): CSSProperties => ({ border: `1px solid ${enabled ? "#14532d" : "#4b5563"}`, borderRadius: 999, color: enabled ? "#bbf7d0" : "#d1d5db", background: enabled ? "#052e16" : "#1f2937", padding: "2px 6px", fontSize: 11, fontWeight: 700 });
const buttonStyle: CSSProperties = { border: "1px solid #374151", borderRadius: 6, background: "#1f2937", color: "#e5e7eb", padding: "6px 10px", cursor: "pointer" };
const dangerButtonStyle: CSSProperties = { ...buttonStyle, borderColor: "#7f1d1d", color: "#fecaca" };