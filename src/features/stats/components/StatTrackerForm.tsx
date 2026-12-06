import {trackerDisplayName} from "../services/statPresetNames";
import {allowedTrackerRoles,normalizeTrackerRole} from "../services/statTrackerRoles";
import {useI18n} from "../../../i18n";
import { ChevronDown, X } from "lucide-react";
import { FormEvent, useEffect, useId, useState } from "react";
import { Button } from "../../../shared/components/Button";
import { Toggle } from "../../../shared/components/Toggle";
import {
  STAT_TRACKER_VISIBILITY_OPTIONS,
  STAT_TRACKER_VISUAL_TYPE_OPTIONS,
} from "../services/statLabels";
import {
  getDefaultTrackerIconId,
  normalizeTrackerIconId,
} from "../services/statTrackerIcons";
import type {
  StatTrackerInput,
  StatTrackerRole,
  StatTrackerVisibility,
  StatTrackerVisualType,
} from "../statTypes";
import { boundedCurrent, finiteNumber, normalizeIconMax } from "../services/statTrackerNumbers";
import { StatTrackerIconPicker } from "./StatTrackerIconPicker";

type Props = {
  tracker?: StatTrackerInput;
  onCancel: () => void;
  onSubmit: (input: StatTrackerInput) => void;
};

function toNumber(value: string): number {
  return finiteNumber(Number(value));
}

export function StatTrackerForm({ onCancel, onSubmit, tracker }: Props) {
  const titleId = useId();
  const {t,ui}=useI18n();
  const roles:Record<StatTrackerRole,string>={none:t("ui.role.none"),hp:t("ui.role.hp"),ac:t("ui.role.ac"),tempHp:t("ui.role.tempHp")};
  const [initialName]=useState(()=>tracker?trackerDisplayName(tracker,t):"");
  const [name, setName] = useState(initialName);
  const [visualType, setVisualType] = useState<StatTrackerVisualType>(
    tracker?.visualType ?? "counter",
  );
  const [semanticRole,setSemanticRole]=useState<StatTrackerRole>(normalizeTrackerRole(tracker?.visualType??"counter",tracker?.semanticRole));
  const [iconId, setIconId] = useState(
    normalizeTrackerIconId(tracker?.iconId ?? getDefaultTrackerIconId()),
  );
  const [current, setCurrent] = useState(String(tracker?.current ?? 0));
  const [max, setMax] = useState(String(tracker?.max ?? 1));
  const [value, setValue] = useState(String(tracker?.value ?? 0));
  const [enabled, setEnabled] = useState(tracker?.enabled ?? false);
  const [visibility, setVisibility] = useState<StatTrackerVisibility>(
    tracker?.visibility ?? "gm",
  );
  const [canPlayerEdit, setCanPlayerEdit] = useState(
    tracker?.canPlayerEdit ?? false,
  );
  const [showOnToken, setShowOnToken] = useState(tracker?.showOnToken ?? false);
  const [showTitleOnToken, setShowTitleOnToken] = useState(tracker?.showTitleOnToken !== false);
  const [soundOnValueChange, setSoundOnValueChange] = useState(tracker?.soundOnValueChange !== false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const iconMax = normalizeIconMax(toNumber(max));
    const iconCurrent = boundedCurrent(toNumber(current), iconMax, true);

    onSubmit({
      name:tracker&&name===initialName?tracker.name:name,
      nameKey:tracker&&name===initialName?tracker.nameKey:undefined,
      visualType,
      semanticRole:normalizeTrackerRole(visualType,semanticRole),
      iconId,
      current:
        visualType === "bar"
          ? toNumber(current)
          : visualType === "icon"
            ? iconCurrent
            : undefined,
      max:
        visualType === "bar"
          ? toNumber(max)
          : visualType === "icon"
            ? iconMax
            : undefined,
      value:
        visualType === "counter" || visualType === "readonly"
          ? toNumber(value)
          : undefined,
      enabled: visualType === "toggle" ? enabled : undefined,
      visibility,
      canPlayerEdit,
      showOnToken,
      showTitleOnToken,
      soundOnValueChange,
    });
  }

  return (
    <div
      className="stat-tracker-modal__backdrop"
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onCancel();
      }}
    >
      <section
        aria-labelledby={titleId}
        aria-modal="true"
        className="stat-tracker-modal"
        role="dialog"
      >
        <header className="stat-tracker-modal__header">
          <div>
            <h2 id={titleId}>{tracker ? t("ui.modifier.le.tracker") : t("ui.ajouter.un.tracker")}</h2>
            <p>{t("ui.configurez.son.affichage.et.les.droits.d.acces")}</p>
          </div>

          <button
            aria-label={t("ui.fermer")}
            className="stat-tracker-modal__close"
            onClick={onCancel}
            title={t("ui.fermer")}
            type="button"
          >
            <X aria-hidden size={18} />
          </button>
        </header>

        <form className="stat-form stat-tracker-modal__form" onSubmit={submit}>
          <label>
            {t("ui.nom")}
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("ui.nom.du.tracker")}
              required
            />
          </label>

          <label>
            {t("ui.type.visuel")}
            <span className="stat-select-wrap">
              <select
                value={visualType}
                onChange={(event) =>
                  {const type=event.target.value as StatTrackerVisualType;setVisualType(type);setSemanticRole(role=>normalizeTrackerRole(type,role));}
                }
              >
                {STAT_TRACKER_VISUAL_TYPE_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {ui(item.label)}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden size={15} />
            </span>
          </label>

          {allowedTrackerRoles(visualType).length>0?<label className="stat-form__wide">
            {t("ui.role.consider")}
            <span className="stat-select-wrap">
              <select value={normalizeTrackerRole(visualType,semanticRole)} onChange={event=>setSemanticRole(normalizeTrackerRole(visualType,event.target.value))}>
                {allowedTrackerRoles(visualType).map(role=><option key={role} value={role}>{roles[role]}</option>)}
              </select><ChevronDown aria-hidden size={15}/>
            </span>
            <small>{t("ui.role.help")}</small>
          </label>:null}

          {visualType === "bar" || visualType === "icon" ? (
            <>
              <label>
                {visualType === "icon" ? t("ui.icones.actives") : t("ui.valeur.actuelle")}
                <input
                  value={current}
                  min={visualType === "icon" ? 0 : undefined}
                  max={visualType === "icon" ? normalizeIconMax(toNumber(max)) : undefined}
                  onChange={(event) => setCurrent(event.target.value)}
                  type="number"
                />
              </label>

              <label>
                {visualType === "icon" ? t("ui.nombre.d.icones.max.6") : t("ui.valeur.max")}
                <input
                  value={max}
                  min={visualType === "icon" ? 1 : undefined}
                  max={visualType === "icon" ? 6 : undefined}
                  onChange={(event) => setMax(event.target.value)}
                  type="number"
                />
              </label>
            </>
          ) : null}

          {visualType === "counter" || visualType === "readonly" ? (
            <label className="stat-tracker-modal__half-field">
              {t("ui.valeur")}
              <input
                value={value}
                onChange={(event) => setValue(event.target.value)}
                type="number"
              />
            </label>
          ) : null}

          {visualType === "toggle" ? (
            <div className="stat-tracker-modal__half-field stat-setting-row">
              <div>
                <strong>{t("ui.etat.initial")}</strong>
                <span>{enabled ? t("ui.actif") : t("ui.inactif")}</span>
              </div>
              <Toggle checked={enabled} label={t("ui.etat.active")} onChange={setEnabled} />
            </div>
          ) : null}

          <section className="stat-tracker-modal__section stat-form__wide">
            <div className="stat-tracker-modal__section-title">
              <strong>{t("ui.icone")}</strong>
              <span>{t("ui.cliquez.sur.une.icone.pour.la.selectionner.et.ecouter.son.effet.sonore")}</span>
            </div>
            <StatTrackerIconPicker value={iconId} onChange={setIconId} />
            <div className="stat-setting-row">
              <div><strong>{t("ui.son.lors.d.un.changement.de.valeur")}</strong><span>{t("ui.diffuser.le.son.lors.d.un.changement.de.valeur.ou.d.etat.si.le.type.de.token.est.autorise.dans.les.reglages.de.la.salle")}</span></div>
              <Toggle checked={soundOnValueChange} label={t("ui.son.lors.d.un.changement.de.valeur")} onChange={setSoundOnValueChange}/>
            </div>
          </section>

          <section className="stat-tracker-modal__section stat-form__wide">
            <div className="stat-tracker-modal__section-title">
              <strong>{t("ui.acces.affichage")}</strong>
              <span>{t("ui.controlez.qui.voit.et.qui.peut.modifier.ce.tracker")}</span>
            </div>

            <div className="stat-tracker-modal__access-grid">
              <label>
                {t("ui.visibilite")}
                <span className="stat-select-wrap">
                  <select
                    value={visibility}
                    onChange={(event) =>
                      setVisibility(event.target.value as StatTrackerVisibility)
                    }
                  >
                    {STAT_TRACKER_VISIBILITY_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {ui(item.label)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden size={15} />
                </span>
              </label>

              <div className="stat-setting-row">
                <div>
                  <strong>{t("ui.modification.joueur.autorisee")}</strong>
                  <span>{t("ui.autoriser.les.changements.rapides.si.les.droits.le.permettent")}</span>
                </div>
                <Toggle
                  checked={canPlayerEdit}
                  label={t("ui.modification.joueur.autorisee")}
                  onChange={setCanPlayerEdit}
                />
              </div>

              <div className="stat-setting-row">
                <div>
                  <strong>{t("ui.afficher.sur.le.token")}</strong>
                  <span>{t("ui.inclure.ce.tracker.dans.l.affichage.au.dessus.du.token")}</span>
                </div>
                <Toggle
                  checked={showOnToken}
                  label={t("ui.afficher.sur.token")}
                  onChange={setShowOnToken}
                />
              </div>
              {visualType !== "icon" ? (
                <div className="stat-setting-row">
                  <div>
                    <strong>{t("ui.afficher.le.titre.sur.le.token")}</strong>
                    <span>{t("ui.masquer.uniquement.le.nom.dans.le.bloc.stats.sans.masquer.le.tracker")}</span>
                  </div>
                  <Toggle
                    checked={showTitleOnToken}
                    label={t("ui.afficher.le.titre.sur.le.token")}
                    onChange={setShowTitleOnToken}
                  />
                </div>
              ) : null}
            </div>
          </section>

          <footer className="stat-form__actions stat-tracker-modal__footer">
            <Button className="stat-tracker-modal__cancel" onClick={onCancel}>
              {t("ui.annuler")}
            </Button>
            <Button className="stat-tracker-modal__primary" type="submit">
              {tracker ? t("ui.enregistrer") : t("ui.ajouter")}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}
