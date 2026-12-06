import {Package,ChevronDown,ChevronRight,Pencil,Copy,Trash2,Zap,Dices} from "lucide-react";
import {safeLootUrl} from "../../lootBroadcastPolicy";
import type { GameSystem, ItemSortMode, LootTable, TableSortMode } from "../types";
import { useEffect, useMemo, useState } from "react";
import LootPagination from "./LootPagination";
import { LOOT_TABLES_PER_PAGE, LOOT_ITEMS_PER_PAGE, lootPageRange } from "../../lootPagination";
import TableEditor from "./TableEditor";
import { buttons, colors, controls, layout, radius, typography } from "../styles/ui";
import { useI18n } from "../i18n";
import { tCategory, tCurrency, tRarity, tType } from "../i18n/gameTerms";

type TableListProps = {
  tables: LootTable[];
  editingTableId: string | null;
  onEdit: (tableId: string) => void;
  onDelete: (tableId: string) => void;
  onRoll: (tableId: string) => void;
  onQuickRoll: (tableId: string) => void;
  onDuplicate: (tableId: string) => void;
  onSaveTable: (updatedTable: LootTable) => void;
  onCancelEdit: () => void;
  onShowAlert: (message: string) => void;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  tableSortMode: TableSortMode;
  onTableSortModeChange: (value: TableSortMode) => void;
  expandedTableIds: string[];
  onExpandedTableIdsChange: (value: string[]) => void;
  itemSortModes: Record<string, ItemSortMode>;
  onItemSortModesChange: (value: Record<string, ItemSortMode>) => void;
  canManageTables: boolean;
  currentSystem: GameSystem;
};

const VIEW_ITEM_MIN_WIDTH = "648px";

const viewItemBlockStyle = {
  width: "fit-content",
  minWidth: VIEW_ITEM_MIN_WIDTH,
  margin: 0,
} as const;

const viewItemRowStyle = {
  width: "fit-content",
  minWidth: VIEW_ITEM_MIN_WIDTH,
  margin: 0,
} as const;

const viewItemNameCellStyle = {
  width: "100%",
  maxWidth: "420px",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;

function getRarityColor(rarity: string): string {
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

function getRarityRank(rarity: string): number {
  if (rarity === "Courant") return 1;
  if (rarity === "Aucun") return 1;
  if (rarity === "Peu courant") return 2;
  if (rarity === "Rare") return 3;
  if (rarity === "Très rare") return 4;
  if (rarity === "Légendaire") return 5;
  return 6;
}

function getValueInCopper(
  valueAmount: number,
  valueCurrency: "pc" | "pa" | "pe" | "po" | "pp"
): number {
  if (valueCurrency === "pc") return valueAmount;
  if (valueCurrency === "pa") return valueAmount * 10;
  if (valueCurrency === "pe") return valueAmount * 50;
  if (valueCurrency === "po") return valueAmount * 100;
  return valueAmount * 1000;
}

function sortTables(tables: LootTable[], mode: TableSortMode): LootTable[] {
  const sorted = [...tables];

  sorted.sort((a, b) => {
    if (mode === "updated-desc") {
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    }

    if (mode === "updated-asc") {
      return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
    }

    if (mode === "name-asc") {
      return a.name.localeCompare(b.name, "fr");
    }

    if (mode === "name-desc") {
      return b.name.localeCompare(a.name, "fr");
    }

    if (mode === "count-desc") {
      return b.items.length - a.items.length;
    }

    return a.items.length - b.items.length;
  });

  return sorted;
}

function sortItems(items: LootTable["items"], mode: ItemSortMode) {
  const sorted = [...items];

  sorted.sort((a, b) => {
    if (mode === "name-asc") {
      return a.name.localeCompare(b.name, "fr");
    }

    if (mode === "name-desc") {
      return b.name.localeCompare(a.name, "fr");
    }

    if (mode === "level-asc") {
      return a.level - b.level;
    }

    if (mode === "level-desc") {
      return b.level - a.level;
    }

    if (mode === "type-asc") {
      return (a.type || "").localeCompare(b.type || "", "fr");
    }

    if (mode === "type-desc") {
      return (b.type || "").localeCompare(a.type || "", "fr");
    }
    
    if (mode === "category-asc") {
      return a.category.localeCompare(b.category, "fr");
    }

    if (mode === "category-desc") {
      return b.category.localeCompare(a.category, "fr");
    }

    if (mode === "rarity-asc") {
      return getRarityRank(a.rarity) - getRarityRank(b.rarity);
    }

    if (mode === "rarity-desc") {
      return getRarityRank(b.rarity) - getRarityRank(a.rarity);
    }

    if (mode === "value-asc") {
      return (
        getValueInCopper(a.valueAmount, a.valueCurrency) -
        getValueInCopper(b.valueAmount, b.valueCurrency)
      );
    }

    return (
      getValueInCopper(b.valueAmount, b.valueCurrency) -
      getValueInCopper(a.valueAmount, a.valueCurrency)
    );
  });

  return sorted;
}


const toAdaptiveWidth = (
    values: string[],
    minWidth: number,
    maxWidth: number,
    characterWidth = 8
  ) => {
    const longest = values.reduce((max, value) => Math.max(max, value.trim().length), 0);
    const computed = longest * characterWidth + 36;
    return `${Math.max(minWidth, Math.min(maxWidth, computed))}px`;
  };

type PreviewProps={table:LootTable;currentSystem:GameSystem;sortMode:ItemSortMode;onSortModeChange:(mode:ItemSortMode)=>void};
function ExpandedLootItems({table,currentSystem,sortMode,onSortModeChange}:PreviewProps){
  const {t,language:currentLanguage}=useI18n();
  const [page,setPage]=useState(0);
  const sortedItems=useMemo(()=>sortItems(table.items,sortMode),[table.items,sortMode]);
  const range=lootPageRange(sortedItems.length,page,LOOT_ITEMS_PER_PAGE);
  const visibleItems=sortedItems.slice(range.start,range.end);
  useEffect(()=>{setPage(p=>lootPageRange(sortedItems.length,p,LOOT_ITEMS_PER_PAGE).page);},[sortedItems.length]);
  // Use the entire table for stable column widths, once per data/locale change.
  const viewItemGridTemplate=useMemo(()=>{
    const nameColumnWidth=toAdaptiveWidth([t("column.name"),...table.items.map(item=>item.name)],180,420);
    const categoryColumnWidth=toAdaptiveWidth([t("column.category"),...table.items.map(item=>tCategory(item.category,currentLanguage))],140,280);
    return currentSystem==="DND5E"
      ? `minmax(${nameColumnWidth}, max-content) 72px minmax(${categoryColumnWidth}, max-content) 128px 118px 108px`
      : `minmax(${nameColumnWidth}, max-content) 72px 72px minmax(${categoryColumnWidth}, max-content) 86px 118px 118px 108px`;
  },[table.items,t,currentLanguage,currentSystem]);
  return (
    <>
      <LootPagination kind="items" total={sortedItems.length} page={range.page} size={LOOT_ITEMS_PER_PAGE} onChange={setPage} />
      <div className="loot-grid-scroll" tabIndex={0} aria-label={table.name}
                          style={{
                            marginTop: "4px",
                            borderTop: `1px solid ${colors.borderSoft}`,
                            paddingTop: "8px",
                            overflowX: "auto",
                          }}
                        >
                          {table.items.length === 0 ? (
                            <p
                              style={{
                                margin: 0,
                                color: colors.textMuted,
                                textAlign: "center",
                              }}
                            >
                              {t("table.emptyItems")}
                            </p>
                          ) : (
                            <div style={viewItemBlockStyle}>
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "flex-end",
                                  marginBottom: "10px",
                                  width: "100%",
                                }}
                              >
                                <div style={{ width: "220px" }}>
                                <label style={typography.label}>{t("table.sortItems")}</label>
                                  <select
                                    value={sortMode}
                                    onChange={(event) =>
                                      { setPage(0); onSortModeChange(event.target.value as ItemSortMode); }
                                    }
                                    style={controls.select}
                                  >
                                    {currentSystem === "PF2E" ? (
                                      <>
                                        <option value="level-asc">{t("table.itemSort.levelAsc")}</option>
                                        <option value="level-desc">{t("table.itemSort.levelDesc")}</option>
                                      </>
                                    ) : (
                                      <>
                                        <option value="type-asc">{t("table.itemSort.typeAsc")}</option>
                                        <option value="type-desc">{t("table.itemSort.typeDesc")}</option>
                                      </>
                                    )}
                                    <option value="name-asc">{t("table.itemSort.nameAsc")}</option>
                                    <option value="name-desc">{t("table.itemSort.nameDesc")}</option>
                                    <option value="category-asc">{t("table.itemSort.categoryAsc")}</option>
                                    <option value="category-desc">{t("table.itemSort.categoryDesc")}</option>
                                    <option value="rarity-asc">{t("table.itemSort.rarityAsc")}</option>
                                    <option value="rarity-desc">{t("table.itemSort.rarityDesc")}</option>
                                    <option value="value-asc">{t("table.itemSort.valueAsc")}</option>
                                    <option value="value-desc">{t("table.itemSort.valueDesc")}</option>
                                  </select>
                                </div>
                              </div>

                              <div
                                style={{
                                  display: "grid",
                                  gridTemplateColumns: viewItemGridTemplate,
                                  gap: "8px",
                                  alignItems: "center",
                                  padding: "8px",
                                  marginBottom: "8px",
                                  fontWeight: "bold",
                                  color: colors.textSoft,
                                  textAlign: "left",
                                  ...viewItemRowStyle,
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
                              </div>

                              <div style={{ display: "grid", gap: "8px" }}>
                                {visibleItems.map((item) => (
                                  <div
                                    key={item.id}
                                    style={{
                                      display: "grid",
                                      gridTemplateColumns: viewItemGridTemplate,
                                      gap: "8px",
                                      alignItems: "center",
                                      padding: "10px",
                                      border: `1px solid ${colors.borderSoft}`,
                                      borderRadius: radius.md,
                                      background: colors.cardBgAlt,
                                      textAlign: "left",
                                      ...viewItemRowStyle,
                                    }}
                                  >
                                    <div style={viewItemNameCellStyle} title={item.name || t("common.unnamed")}>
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
                                    <div>{tCategory(item.category, currentLanguage)}</div>
                                    {currentSystem === "PF2E" ? <div>{item.magic ? t("common.yes") : t("common.no")}</div> : null}
                                    {currentSystem === "DND5E" ? (
                                      <div>{tType(item.type || "Aucun", currentLanguage)}</div>
                                    ) : null}
                                    <div
                                      style={{
                                        color: getRarityColor(item.rarity),
                                        fontWeight: 700,
                                      }}
                                    >
                                      {tRarity(item.rarity, currentLanguage)}
                                    </div>
                                    <div>
                                      {item.valueAmount} {tCurrency(item.valueCurrency, currentLanguage)}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
      <LootPagination kind="items" total={sortedItems.length} page={range.page} size={LOOT_ITEMS_PER_PAGE} onChange={setPage} />
    </>
  );
}

export default function TableList({
  tables,
  editingTableId,
  onEdit,
  onDelete,
  onRoll,
  onQuickRoll,
  onDuplicate,
  onSaveTable,
  onCancelEdit,
  onShowAlert,
  searchTerm,
  onSearchTermChange,
  tableSortMode,
  onTableSortModeChange,
  expandedTableIds,
  onExpandedTableIdsChange,
  itemSortModes,
  onItemSortModesChange,
  canManageTables,
  currentSystem,
}: TableListProps) {
  const { t } = useI18n();
  const [page,setPage]=useState(0);
  function toggleExpanded(tableId: string) {
    onExpandedTableIdsChange(
      expandedTableIds.includes(tableId)
        ? expandedTableIds.filter((id) => id !== tableId)
        : [...expandedTableIds, tableId]
    );
  }

  function getItemSortMode(tableId: string): ItemSortMode {
    return itemSortModes[tableId] ?? (currentSystem === "DND5E" ? "type-asc" : "level-asc");
  }

  function setItemSortMode(tableId: string, mode: ItemSortMode) {
    onItemSortModesChange({
      ...itemSortModes,
      [tableId]: mode,
    });
  }

  const filteredAndSortedTables = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    const filtered =
      normalizedSearch.length === 0
        ? tables
        : tables.filter((table) =>
            table.name.toLowerCase().includes(normalizedSearch)
          );

    return sortTables(filtered, tableSortMode);
  }, [tables, searchTerm, tableSortMode]);

  const range=lootPageRange(filteredAndSortedTables.length,page,LOOT_TABLES_PER_PAGE);
  const visibleTables=filteredAndSortedTables.slice(range.start,range.end);
  useEffect(()=>{setPage(p=>lootPageRange(filteredAndSortedTables.length,p,LOOT_TABLES_PER_PAGE).page);},[filteredAndSortedTables.length]);
  // Editing stays mounted regardless of search, sorting or list pagination.
  const editingTable=canManageTables&&editingTableId?tables.find(table=>table.id===editingTableId):undefined;
  if(editingTable){
    return <div className="core-ws-surface loot-table-card">
      <TableEditor key={editingTable.id} table={editingTable} currentSystem={currentSystem}
        onSave={onSaveTable} onCancel={onCancelEdit} onShowAlert={onShowAlert} />
    </div>;
  }

  if (tables.length === 0) {
    return <p style={typography.pageSubtitle}>{t("table.none")}</p>;
  }

  return (
    <section className="loot-table-list core-ws-section">
      <div
        style={{
          ...layout.toolbarCard,
          width: "100%",
          maxWidth: "100%",
        }}
      >
        <div className="loot-filter-field" style={{flex:"2 1 180px",minWidth:0}}>
          <label style={typography.label}>{t("table.search")}</label>
          <input
            type="search"
            aria-label={t("table.search")}
            value={searchTerm}
            onChange={(event) => {setPage(0);onSearchTermChange(event.target.value);}}
            placeholder={t("table.searchPlaceholder")}
            style={controls.input}
          />
        </div>

        <div className="loot-filter-field" style={{flex:"1 1 140px",minWidth:0}}>
          <label style={typography.label}>{t("table.sort")}</label>
          <select
            aria-label={t("table.sort")}
            value={tableSortMode}
            onChange={(event) =>
              {setPage(0);onTableSortModeChange(event.target.value as TableSortMode);}
            }
            style={controls.select}
          >
            <option value="updated-desc">{t("table.sort.updatedDesc")}</option>
            <option value="updated-asc">{t("table.sort.updatedAsc")}</option>
            <option value="name-asc">{t("table.sort.nameAsc")}</option>
            <option value="name-desc">{t("table.sort.nameDesc")}</option>
            <option value="count-desc">{t("table.sort.countDesc")}</option>
            <option value="count-asc">{t("table.sort.countAsc")}</option>
          </select>
        </div>
      </div>

      <LootPagination kind="tables" total={filteredAndSortedTables.length} page={range.page} size={LOOT_TABLES_PER_PAGE} onChange={setPage} />
      {filteredAndSortedTables.length === 0 ? (
        <p style={typography.pageSubtitle}>{t("table.searchNoMatch")}</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns:"minmax(0,1fr)", gap: "8px", width: "100%" }}>
          {visibleTables.map((table) => {
            const isExpanded = expandedTableIds.includes(table.id);
            return (
              <article key={table.id} className="core-ws-surface loot-table-card">
                <div className="loot-card-header">
                  <span className="loot-card-icon"><Package size={20} aria-hidden="true"/></span>
                  <button type="button" className="loot-card-disclosure" aria-expanded={isExpanded} onClick={()=>toggleExpanded(table.id)} title={isExpanded?t("table.toggleItemsHide"):t("table.toggleItemsShow")}>
                    <span><strong>{table.name}</strong><small>{t("table.itemCount",{count:table.items.length})}</small></span>
                    {isExpanded?<ChevronDown size={16} aria-hidden="true"/>:<ChevronRight size={16} aria-hidden="true"/>}
                  </button>
                  {canManageTables?<div className="loot-card-rolls">
                    <button type="button" className="loot-quick-roll" onClick={()=>onQuickRoll(table.id)} title={t("table.action.quickRollTitle")} aria-label={t("table.action.quickRollTitle")} style={buttons.icon}><Zap size={17} aria-hidden="true"/></button>
                    <button type="button" className="loot-primary" onClick={()=>onRoll(table.id)} title={t("table.action.rollTitle")} aria-label={t("table.action.rollTitle")} style={buttons.launch}><Dices size={17} aria-hidden="true"/><span>{t("table.action.rollTitle")}</span></button>
                  </div>:null}
                </div>
                {canManageTables?<div className="loot-card-actions">
                  <button type="button" style={buttons.secondary} onClick={()=>onEdit(table.id)}><Pencil size={14} aria-hidden="true"/>{t("table.action.edit")}</button>
                  <button type="button" style={buttons.secondary} onClick={()=>onDuplicate(table.id)}><Copy size={14} aria-hidden="true"/>{t("table.action.duplicate")}</button>
                  <button type="button" style={buttons.danger} onClick={()=>onDelete(table.id)}><Trash2 size={14} aria-hidden="true"/>{t("table.action.delete")}</button>
                </div>:null}
                {isExpanded && (
                  <ExpandedLootItems table={table} currentSystem={currentSystem} sortMode={getItemSortMode(table.id)} onSortModeChange={mode=>setItemSortMode(table.id,mode)}/>
                )}
              </article>
            );
          })}
        </div>
      )}
      <LootPagination kind="tables" total={filteredAndSortedTables.length} page={range.page} size={LOOT_TABLES_PER_PAGE} onChange={setPage} />
    </section>
  );
}