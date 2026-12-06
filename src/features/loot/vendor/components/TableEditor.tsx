import {Pencil,Check,Trash2,Copy,ArrowUp,Plus} from "lucide-react";
import {safeLootUrl} from "../../lootBroadcastPolicy";
import { useEffect, useState } from "react";
import LootPagination from "./LootPagination";
import { LOOT_ITEMS_PER_PAGE, lootPageRange } from "../../lootPagination";
import type {
  GameSystem,
  LootCategory,
  LootCurrency,
  LootItem,
  LootRarity,
  LootTable,
} from "../types";
import { buttons, colors, controls, layout, radius, typography } from "../styles/ui";
import { useI18n } from "../i18n";
import { getCurrencyOptions, tCategory, tCurrency, tRarity, tType } from "../i18n/gameTerms";

type TableEditorProps = {
  table: LootTable;
  currentSystem: GameSystem;
  onSave: (updatedTable: LootTable) => void;
  onCancel: () => void;
  onShowAlert: (message: string) => void;
};

type EditableLootItem = LootItem & {
  isEditing: boolean;
  isNew?: boolean;
};
// Ces constantes restent dans la langue canonique des données.
// L’affichage est localisé via tCategory/tRarity/tType dans le rendu.

const PF2E_CATEGORY_OPTIONS: LootCategory[] = [
  "Armes",
  "Armures",
  "Consommable",
  "Contenant",
  "Equipement",
  "Trésor",
  "Autre",
];

const PF2E_RARITY_OPTIONS: LootRarity[] = [
  "Courant",
  "Peu courant",
  "Rare",
  "Unique",
];

const DND5E_CATEGORY_OPTIONS: LootCategory[] = [
  "Armes",
  "Armures",
  "Équipement d'aventurier",
  "Outils",
  "Montures et véhicules",
  "Marchandises",
  "Objets magiques",
  "Poisons",
  "Herbes",
];

const DND5E_TYPE_OPTIONS = [
  "Aucun",
  "Anneau",
  "Arme",
  "Armure",
  "Baguette",
  "Bâton",
  "Objets merveilleux",
  "Parchemin",
  "Potion",
  "Sceptre",
  "Plante",
  "Venin",
  "Toxine",
  "Mixture",
  "Altérant",
  "Antipoison",
  "Curatif",
  "Dopant",
  "Fortifiant",
] as const;

const DND5E_RARITY_OPTIONS: LootRarity[] = [
  "Aucun",
  "Courant",
  "Peu courant",
  "Rare",
  "Très rare",
  "Légendaire",
  "Artéfact",
];

const EDITOR_ITEM_GRID_TEMPLATE_PF2E =
  "minmax(170px,1.6fr) minmax(140px,1.2fr) 60px minmax(112px,1fr) 70px minmax(100px,0.8fr) 132px 130px";
const EDITOR_ITEM_GRID_TEMPLATE_DND5E =
  "minmax(170px,1.6fr) minmax(140px,1.2fr) minmax(112px,1fr) minmax(112px,1fr) minmax(100px,0.8fr) 132px 130px";
const EDITOR_ITEM_MIN_WIDTH = "980px";

function createEmptyItem(): EditableLootItem {
  return {
    id: crypto.randomUUID(),
    name: "",
    url: "",
    level: 0,
    category: "Autre",
    magic: false,
    type: "Aucun",
    rarity: "Courant",
    valueAmount: 0,
    valueCurrency: "pc",
    isEditing: true,
    isNew: true,
  };
}

function getRarityColor(rarity: LootRarity): string {
  if (rarity === "Aucun") return "#9ca3af";
  if (rarity === "Courant") return "#9ca3af";
  if (rarity === "Peu courant") return "#f59e0b";
  if (rarity === "Rare") return "#60a5fa";
  if (rarity === "Très rare") return "#2c68b1";
  if (rarity === "Légendaire") return "#00ff00";
  if (rarity === "Unique") return "#a78bfa";
  if (rarity === "Artéfact") return "#a78bfa";
  return "#a78bfa";
}

function normalizePastedCategory(value: string): LootCategory {
    const normalized = value.trim().toLowerCase();

  if (normalized === "arme" || normalized === "armes" || normalized === "weapon" || normalized === "weapons") {
    return "Armes";
  }
  if (normalized === "armure" || normalized === "armures" || normalized === "armor" || normalized === "armors") {
    return "Armures";
  }
  if (normalized === "consommable" || normalized === "consumable") return "Consommable";
  if (normalized === "contenant" || normalized === "container") return "Contenant";
  if (normalized === "equipement" || normalized === "équipement" || normalized === "equipment") return "Equipement";
  if (normalized === "trésor" || normalized === "tresor" || normalized === "treasure") return "Trésor";
  if (normalized === "équipement d'aventurier" || normalized === "equipement d'aventurier" || normalized === "adventuring gear") {
    return "Équipement d'aventurier";
  }
  if (normalized === "outils" || normalized === "tools") return "Outils";
  if (normalized === "montures et véhicules" || normalized === "mounts & vehicles") return "Montures et véhicules";
  if (normalized === "marchandises" || normalized === "trade goods") return "Marchandises";
  if (normalized === "objets magiques" || normalized === "magic items") return "Objets magiques";
  if (normalized === "poisons" || normalized === "poison") return "Poisons";
  if (normalized === "herbes" || normalized === "herbs") return "Herbes";
  
  return "Autre";
}

function normalizePastedRarity(value: string): LootRarity {
  const normalized = value.trim().toLowerCase();

  if (normalized === "aucun" || normalized === "none") return "Aucun";
  if (normalized === "courant" || normalized === "common" || normalized === "common (lvl 1)" || normalized === "commun (niv 1)") {
    return "Courant";
  }
  if (normalized === "peu courant" || normalized === "uncommon" || normalized === "uncommon (lvl 1)" || normalized === "peu commun (niv 1)") {
    return "Peu courant";
  }
   if (normalized === "rare") return "Rare";
  if (normalized === "très rare" || normalized === "tres rare" || normalized === "very rare" || normalized === "very rare (lvl 11)" || normalized === "très rare (niv 11)" || normalized === "tres rare (niv 11)") {
    return "Très rare";
  }
  if (normalized === "légendaire" || normalized === "legendaire" || normalized === "legendary" || normalized === "legendary (lvl 17)" || normalized === "légendaire (niv 17)" || normalized === "legendaire (niv 17)") {
    return "Légendaire";
  }
  if (normalized === "artéfact" || normalized === "artefact" || normalized === "artifact") return "Artéfact";
  if (normalized === "unique") return "Unique";
  return "Courant";
}

function normalizePastedCurrency(value: string): LootCurrency {
  const normalized = value.trim().toLowerCase();

  if (normalized === "pc" || normalized === "cp") return "pc";
  if (normalized === "pa" || normalized === "sp") return "pa";
  if (normalized === "pe" || normalized === "ep") return "pe";
  if (normalized === "po" || normalized === "gp") return "po";
  if (normalized === "pp") return "pp";

  return "pc";
}

function parsePastedRows(text: string): LootItem[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [];
  }

  return lines.map((line) => {
    const parts = (() => {
      if (line.includes("\t")) {
        return line.split("\t");
      }

      if (line.includes(";")) {
        return line.split(";");
      }

      if (line.includes(",")) {
        return line.split(",");
      }

      return [line];
    })();

    return {
      id: crypto.randomUUID(),
      name: (parts[0] ?? "").trim(),
      url: safeLootUrl(parts[1] ?? ""),
      level: Number(parts[2]) || 0,
      category: normalizePastedCategory((parts[3] ?? "").trim()),
      magic: false,
      type: "Aucun",
      rarity: normalizePastedRarity((parts[4] ?? "").trim()),
      valueAmount: Number(parts[5]) || 0,
      valueCurrency: normalizePastedCurrency((parts[6] ?? "").trim()),
    };
  });
}

export default function TableEditor({
  table,
  currentSystem,
  onSave,
  onCancel,
  onShowAlert,
}: TableEditorProps) {
  const { t, language } = useI18n();
  const categoryOptions =
    currentSystem === "DND5E" ? DND5E_CATEGORY_OPTIONS : PF2E_CATEGORY_OPTIONS;
  const rarityOptions =
    currentSystem === "DND5E" ? DND5E_RARITY_OPTIONS : PF2E_RARITY_OPTIONS;
  const currencyOptions = getCurrencyOptions(currentSystem);
  const editorItemGridTemplate =
    currentSystem === "DND5E"
      ? EDITOR_ITEM_GRID_TEMPLATE_DND5E
      : EDITOR_ITEM_GRID_TEMPLATE_PF2E;
  const [name, setName] = useState(table.name);
  const [isEditingName, setIsEditingName] = useState(false);
  const [items, setItems] = useState<EditableLootItem[]>([]);
  const [page,setPage]=useState(0);
  const range=lootPageRange(items.length,page,LOOT_ITEMS_PER_PAGE);
  const visibleItems=items.slice(range.start,range.end);
  const pendingIndex=items.findIndex(item=>item.isEditing);
  useEffect(()=>{setPage(p=>lootPageRange(items.length,p,LOOT_ITEMS_PER_PAGE).page);},[items.length]);
  const [pasteArea, setPasteArea] = useState("");
  const [isPasteAreaOpen, setIsPasteAreaOpen] = useState(false);

  useEffect(() => {
    setPage(0);
    setName(table.name);
    setIsEditingName(false);
    setPasteArea("");
    setIsPasteAreaOpen(false);
    setItems(
      table.items.map((item) => ({
        ...item,
        isEditing: false,
      }))
    );
  }, [table]);

  function handleAddItem() {
    setPage(Math.floor(items.length/LOOT_ITEMS_PER_PAGE));
    setItems((prev) => [...prev, createEmptyItem()]);
  }

  function handleDeleteItem(itemId: string) {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  }

  function handleDuplicateItem(itemId: string) {
    const item = items.find((entry) => entry.id === itemId);
    if (!item) return;

    const duplicated: EditableLootItem = {
      ...item,
      id: crypto.randomUUID(),
      name: `${item.name} (copie)`,
      isEditing: false,
      isNew: false,
    };

    setPage(Math.floor(items.length/LOOT_ITEMS_PER_PAGE));
    setItems((prev) => [...prev, duplicated]);
  }

  function handleEditItem(itemId: string) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, isEditing: true } : item
      )
    );
  }

  function handleValidateItem(itemId: string) {
    const item = items.find((entry) => entry.id === itemId);

    if (!item) return;

    if (!item.name.trim()) {
      onShowAlert("Le nom de l’objet est obligatoire.");
      return;
    }

    if (item.level < 0 || Number.isNaN(item.level)) {
      onShowAlert(t("editor.error.levelNumber"));
      return;
    }

    if (item.valueAmount < 0 || Number.isNaN(item.valueAmount)) {
      onShowAlert(t("editor.error.valueNumber"));
      return;
    }

    setItems((prev) =>
      prev.map((entry) =>
        entry.id === itemId
          ? {
              ...entry,
              name: entry.name.trim(),
              url: safeLootUrl(entry.url),
              level: Number(entry.level) || 0,
              valueAmount: Number(entry.valueAmount) || 0,
              isEditing: false,
              isNew: false,
            }
          : entry
      )
    );
  }

  function handleItemChange<K extends keyof EditableLootItem>(
    itemId: string,
    field: K,
    value: EditableLootItem[K]
  ) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              [field]: value,
            }
          : item
      )
    );
  }

  function handlePasteImport() {
    const importedItems = parsePastedRows(pasteArea).filter(
      (item) => item.name.trim() !== ""
    );

    if (importedItems.length === 0) {
      onShowAlert(t("editor.error.noPasteData"));
      return;
    }

    const importedEditableItems: EditableLootItem[] = importedItems.map(
      (item) => ({
        ...item,
        isEditing: false,
        isNew: false,
      })
    );

    setPage(Math.floor(items.length/LOOT_ITEMS_PER_PAGE));
    setItems((prev) => [...prev, ...importedEditableItems]);
    setPasteArea("");
    setIsPasteAreaOpen(false);
    onShowAlert(t("editor.pasteImported", { count: importedEditableItems.length }));
  }

  function handleSaveTable() {
    const cleanedName = name.trim();

    if (!cleanedName) {
      onShowAlert("Le nom de la table est obligatoire.");
      return;
    }

    const hasEditingRow = items.some((item) => item.isEditing);
    if (hasEditingRow) {
      onShowAlert(
        "Il reste au moins une ligne d’objet en cours de modification. Valide ou supprime cette ligne avant d’enregistrer la table."
      );
      return;
    }

    const cleanedItems: LootItem[] = items.map((item) => ({
      id: item.id,
      name: item.name.trim(),
      url: safeLootUrl(item.url),
      level: Number(item.level) || 0,
      category: item.category,
      magic: Boolean(item.magic),
      type: item.type || "Aucun",
      rarity: item.rarity,
      valueAmount: Number(item.valueAmount) || 0,
      valueCurrency: item.valueCurrency,
    }));

    const updatedTable: LootTable = {
      ...table,
      name: cleanedName,
      items: cleanedItems,
      updatedAt: new Date().toISOString(),
    };

    onSave(updatedTable);
  }

  function handleScrollToTop() {
    const content=document.querySelector<HTMLElement>(".app-shell--loot .content");
    if(content)content.scrollTo({top:0,behavior:"smooth"});
    else window.scrollTo({top:0,behavior:"smooth"});
  }

  return (
    <div style={{ width: "100%", minWidth:0, overflow: "visible" }}>
      <div className="loot-editor-heading" style={{marginBottom:"8px"}}>
        {!isEditingName ? (
          <div style={{ ...layout.rowWrap }}>
            <h2 style={{ ...typography.cardTitle, margin: 0 }}>{name}</h2>
            <button
              onClick={() => setIsEditingName(true)}
              title={t("editor.alt.edit")} aria-label={t("editor.alt.edit")}
              style={buttons.icon}
            >
              <Pencil size={15} aria-hidden="true"/>
            </button>
          </div>
        ) : (
          <div style={layout.centerRow}>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              style={{ ...controls.input, minWidth: 0, maxWidth: "min(420px,100%)" }}
            />
            <button type="button" aria-label={t("editor.saveTable")} onClick={() => setIsEditingName(false)} style={buttons.primary}>
              <Check size={16} aria-hidden="true"/>
            </button>
          </div>
        )}
      </div>

      <div className="core-ws-actions" style={{marginBottom:"8px"}}>
        <button type="button" className="loot-primary" onClick={handleAddItem} style={buttons.primary}>
        <Plus size={15} aria-hidden="true"/>{t("editor.addRow")}
        </button>
      </div>

      <div style={{ ...layout.sectionCard, marginBottom: "8px" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <button
            onClick={() => setIsPasteAreaOpen((prev) => !prev)}
            style={buttons.secondary}
          >
            {isPasteAreaOpen
              ? t("editor.pasteToggleHide")
              : t("editor.pasteToggleShow")}
          </button>
        </div>

        {isPasteAreaOpen && (
          <div style={{ marginTop: "12px" }}>
            <h3 style={typography.cardTitle}>{t("editor.pasteTitle")}</h3>
            <p style={{ ...typography.pageSubtitle, marginBottom: "12px" }}>
            {t("editor.pasteHelp")}
            </p>

            <textarea
              value={pasteArea}
              onChange={(event) => setPasteArea(event.target.value)}
              rows={6}
              style={controls.textarea}
            />

            <div style={{ marginTop: "10px", textAlign: "center" }}>
              <button onClick={handlePasteImport} style={buttons.primary}>
              {t("editor.pasteImport")}
              </button>
            </div>
          </div>
        )}
      </div>

      {pendingIndex>=0 && <div style={{...layout.centerRow,margin:"8px 0"}}>
        <button type="button" style={buttons.secondary} onClick={()=>setPage(Math.floor(pendingIndex/LOOT_ITEMS_PER_PAGE))}>{t("pagination.pending")}</button>
      </div>}
      <LootPagination kind="items" total={items.length} page={range.page} size={LOOT_ITEMS_PER_PAGE} onChange={setPage} />
      <div className="loot-grid-scroll" tabIndex={0} aria-label={name}>
      <div className="loot-editor-grid" style={{minWidth:EDITOR_ITEM_MIN_WIDTH}}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: editorItemGridTemplate,
          gap: "6px",
          alignItems: "center",
          padding: "8px",
          border: "1px solid transparent",
          marginBottom: "6px",
          fontWeight: "bold",
          color: colors.textSoft,
          width: "100%",
          minWidth: 0,
          textAlign: "center",
        }}
      >
        <div>{t("column.name")}</div>
        <div>{t("column.sheet")}</div>
        {currentSystem === "PF2E" ? <div>{t("column.level")}</div> : null}
        <div>{t("column.category")}</div>
        {currentSystem === "PF2E" ? <div>{t("column.magic")}</div> : null}
        {currentSystem === "DND5E" ? <div>{t("column.type")}</div> : null}
        <div>{t("column.rarity")}</div>
        <div>{t("column.amount")}</div>
        <div>{t("column.actions")}</div>
      </div>

      <div style={{ display: "grid", gap: "8px" }}>
        {visibleItems.map((item) => {
          if (item.isEditing) {
            return (
              <div
                key={item.id}
                className="loot-editor-row"
                style={{
                  display: "grid",
                  gridTemplateColumns: editorItemGridTemplate,
                  gap: "6px",
                  alignItems: "center",
                  padding: "8px",
                  border: `1px solid ${colors.borderSoft}`,
                  borderRadius: radius.md,
                  background: colors.cardBgAlt,
                  width: "100%",
          minWidth: 0,
                }}
              >
                <input
                  placeholder={t("editor.placeholder.name")}
                  value={item.name}
                  onChange={(event) =>
                    handleItemChange(item.id, "name", event.target.value)
                  }
                  style={{ ...controls.input, textAlign: "center" }}
                />

                <input
                  placeholder={t("editor.placeholder.url")}
                  value={item.url}
                  onChange={(event) =>
                    handleItemChange(item.id, "url", event.target.value)
                  }
                  style={{ ...controls.input, textAlign: "center" }}
                />

                {currentSystem === "PF2E" ? (
                  <input
                    type="number"
                    min="0"
                    value={item.level}
                    onChange={(event) =>
                      handleItemChange(
                        item.id,
                        "level",
                        Number(event.target.value)
                      )
                    }
                    style={{ ...controls.input, textAlign: "center" }}
                  />
                ) : null}

                <select
                  value={item.category}
                  onChange={(event) =>
                    handleItemChange(
                      item.id,
                      "category",
                      event.target.value as LootCategory
                    )
                  }
                  style={{ ...controls.select, textAlign: "center" }}
                >
                  {categoryOptions.map((option) => (
                    <option key={option} value={option}>
                      {tCategory(option, language)}
                    </option>
                  ))}
                </select>

                {currentSystem === "PF2E" ? (
                  <select
                    value={item.magic ? "yes" : "no"}
                    onChange={(event) =>
                      handleItemChange(item.id, "magic", event.target.value === "yes")
                    }
                    style={{ ...controls.select, textAlign: "center" }}
                  >
                    <option value="no">{t("common.no")}</option>
                    <option value="yes">{t("common.yes")}</option>
                  </select>
                ) : null}

                {currentSystem === "DND5E" ? (
                  <select
                    value={item.type || "Aucun"}
                    onChange={(event) =>
                      handleItemChange(item.id, "type", event.target.value)
                    }
                    style={{ ...controls.select, textAlign: "center" }}
                  >
                    {DND5E_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {tType(option, language)}
                      </option>
                    ))}
                  </select>
                ) : null}

                <select
                  value={item.rarity}
                  onChange={(event) =>
                    handleItemChange(
                      item.id,
                      "rarity",
                      event.target.value as LootRarity
                    )
                  }
                  style={{ ...controls.select, textAlign: "center" }}
                >
                  {rarityOptions.map((option) => (
                    <option key={option} value={option}>
                      {tRarity(option, language)}
                    </option>
                  ))}
                </select>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 72px", gap: "6px" }}>
                  <input
                    type="number"
                    min="0"
                    value={item.valueAmount}
                    onChange={(event) =>
                      handleItemChange(
                        item.id,
                        "valueAmount",
                        Number(event.target.value)
                      )
                    }
                    style={{ ...controls.input, textAlign: "center" }}
                  />

                  <select
                    value={item.valueCurrency}
                    onChange={(event) =>
                      handleItemChange(
                        item.id,
                        "valueCurrency",
                        event.target.value as LootCurrency
                      )
                    }
                    style={{ ...controls.select, textAlign: "center" }}
                  >
                    {currencyOptions.map((option) => (
                      <option key={option} value={option}>
                        {tCurrency(option, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={layout.centerRow}>
                  <button
                    title={t("common.save")}
                    aria-label={t("common.save")}
                    onClick={() => handleValidateItem(item.id)}
                    style={buttons.primary}
                  >
                    <Check size={16} aria-hidden="true"/>
                  </button>
                  <button
                    title={t("editor.alt.delete")}
                    aria-label={t("editor.alt.delete")}
                    onClick={() => handleDeleteItem(item.id)}
                    style={buttons.danger}
                  >
                    <Trash2 size={15} aria-hidden="true"/>
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={item.id}
              className="loot-editor-row"
              style={{
                display: "grid",
                gridTemplateColumns: editorItemGridTemplate,
                gap: "6px",
                alignItems: "center",
                padding: "8px",
                border: `1px solid ${colors.borderSoft}`,
                borderRadius: radius.md,
                background: colors.cardBgAlt,
                width: "100%",
          minWidth: 0,
                textAlign: "center",
              }}
            >
              <div>
                <strong>{item.name || t("common.unnamed")}</strong>
              </div>

              <div>
                {safeLootUrl(item.url) ? (
                  <a
                    href={safeLootUrl(item.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: colors.primary }}
                  >
                    {t("column.sheet")}
                  </a>
                ) : (
                  "—"
                )}
              </div>

              {currentSystem === "PF2E" ? <div>{t("common.levelShort")} {item.level}</div> : null}
                <div>{tCategory(item.category, language)}</div>
              {currentSystem === "PF2E" ? <div>{item.magic ? t("common.yes") : t("common.no")}</div> : null}
              {currentSystem === "DND5E" ? <div>{tType(item.type || "Aucun", language)}</div> : null}
                <div style={{ color: getRarityColor(item.rarity), fontWeight: 700 }}>
                {tRarity(item.rarity, language)}
              </div>
              <div>
                {item.valueAmount} {tCurrency(item.valueCurrency, language)}
              </div>

              <div style={layout.centerRow}>
                <button title={t("editor.alt.edit")} aria-label={t("editor.alt.edit")} onClick={() => handleEditItem(item.id)} style={buttons.icon}>
                  <Pencil size={15} aria-hidden="true"/>
                </button>
                <button title={t("editor.alt.duplicate")} aria-label={t("editor.alt.duplicate")} onClick={() => handleDuplicateItem(item.id)} style={buttons.icon}>
                  <Copy size={15} aria-hidden="true"/>
                </button>
                <button title={t("editor.alt.delete")} aria-label={t("editor.alt.delete")} onClick={() => handleDeleteItem(item.id)} style={buttons.icon}>
                  <Trash2 size={15} aria-hidden="true"/>
                </button>
              </div>
            </div>
          );
        })}
      </div>
      </div>
      </div>
      <LootPagination kind="items" total={items.length} page={range.page} size={LOOT_ITEMS_PER_PAGE} onChange={setPage} />

      <div
        style={{
          position: "sticky",
          bottom: 0,
          zIndex: 2,
          display: "flex",
          gap: "8px",
          alignItems: "center",
          flexWrap: "wrap",
          justifyContent: "flex-end",
          minWidth: 0,
          maxWidth: "100%",
          padding: "8px",
          borderRadius: radius.lg,
          border: `1px solid ${colors.border}`,
          background: colors.panelBg,
          boxShadow: "0 10px 28px rgba(0, 0, 0, 0.35)",
          backdropFilter: "blur(3px)",
        }}
      >
        <button type="button" className="loot-primary" onClick={handleSaveTable} style={buttons.primary}>
        {t("editor.saveTable")}
        </button>
        <button onClick={onCancel} style={buttons.secondary}>
        {t("editor.cancel")}
        </button>
        <button
          type="button"
          onClick={handleScrollToTop}
          style={buttons.icon}
          title={t("editor.scrollTop")}
          aria-label={t("editor.scrollTop")}
        >
          <ArrowUp size={16} aria-hidden="true"/>
        </button>
      </div>
    </div>
  );
}