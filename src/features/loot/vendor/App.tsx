import {Package,Plus,ArrowDownUp} from "lucide-react";
import OBR from "@owlbear-rodeo/sdk";
import {readLootLibrary,commitLootLibrary} from "../lootLibraryStorage";
import {lootLibrarySignal,type LootLibraryDocument} from "../lootLibraryModel";
import { useEffect, useRef, useState } from "react";
import type {
  ImportItemsResult,
  ImportMode,
  ItemSortMode,
  GameSystem,
  LootItem,
  LootTable,
  OwlbearContextState,
  OwlbearPlayerRole,
  OwlbearRoomState,
  RollOptions,
  RollResult,
  TableSortMode,
  ValidatedRollSummary,
} from "./types";
import {
  duplicateTable,
  exportSingleTableToCsv,
  exportSingleTableToJson,
  exportTablesToJson,
  importItemsFromCsvFile,
  importSingleTableFromCsv,
  importTablesFromFile,
  loadUIState,
  mergeImportedTables,
  saveUIState,
} from "./utils/storage";
import TableList from "./components/TableList";
import RollDialog from "./components/RollDialog";
import ResultDialog from "./components/ResultDialog";
import ConfirmModal from "./components/ConfirmModal";
import AlertModal from "./components/AlertModal";
import Modal from "./components/Modal";
import { getAvailableCategories, rollLootTable } from "./utils/loot";
import { buttons, colors, controls, layout, typography } from "./styles/ui";
import {
  getOwlbearPlayerName,
  getOwlbearPlayerRole,
  getOwlbearRoomId,
  getRoomState,
  notifyInfo,
  notifySuccess,
  publishValidatedRoll,
  setRoomState,
  subscribeToRoomState,
} from "./owlbear";
import { useI18n } from "./i18n";

function getItemSignature(item: Omit<LootItem, "id"> | LootItem): string {
  return [
    item.name.trim().toLowerCase(),
    item.level,
    item.category,
    item.magic ? "1" : "0",
    item.rarity,
    item.valueAmount,
    item.valueCurrency,
    item.url.trim().toLowerCase(),
  ].join("||");
}

function mergeItemsWithDuplicateFilter(
  existingItems: LootItem[],
  importedItems: LootItem[],
  mode: ImportMode
): ImportItemsResult & { nextItems: LootItem[] } {
  if (mode === "replace") {
    const seen = new Set<string>();
    const dedupedImported: LootItem[] = [];

    for (const item of importedItems) {
      const signature = getItemSignature(item);

      if (seen.has(signature)) {
        continue;
      }

      seen.add(signature);
      dedupedImported.push(item);
    }

    return {
      nextItems: dedupedImported,
      importedCount: dedupedImported.length,
      skippedDuplicatesCount: importedItems.length - dedupedImported.length,
      replaced: true,
    };
  }

  const seen = new Set(existingItems.map((item) => getItemSignature(item)));
  const appended: LootItem[] = [];
  let skippedDuplicatesCount = 0;

  for (const item of importedItems) {
    const signature = getItemSignature(item);

    if (seen.has(signature)) {
      skippedDuplicatesCount += 1;
      continue;
    }

    seen.add(signature);
    appended.push(item);
  }

  return {
    nextItems: [...existingItems, ...appended],
    importedCount: appended.length,
    skippedDuplicatesCount,
    replaced: false,
  };
}

function buildValidatedSummary(
  result: RollResult,
  validatedBy?: string | null
): ValidatedRollSummary {
  return {
    tableId: result.tableId,
    tableName: result.tableName,
    validatedAt: new Date().toISOString(),
    validatedBy: validatedBy ?? null,
    items: result.items.map((item) => ({
      name: item.name,
      url: item.url,
      level: item.level,
      category: item.category,
      magic: item.magic,
      type: item.type,
      rarity: item.rarity,
      valueAmount: item.valueAmount,
      valueCurrency: item.valueCurrency,
    })),
  };
}

function getRoleLabel(
  role: OwlbearPlayerRole,
  t: (key: string) => string
): string {
  if (role === "GM") return t("app.role.gm");
  if (role === "PLAYER") return t("app.role.player");
  return t("app.role.unknown");
}

type TransferAction = "import" | "export";
type TransferScope = "global" | "table" | "new-table";
type TransferFormat = "json" | "csv";

export default function App({currentSystem}:{currentSystem:GameSystem}) {
  const { language, t } = useI18n();
  const [initialUIState] = useState(() => loadUIState(currentSystem));

  const [tables, setTables] = useState<LootTable[]>([]);
  const [libraryReady,setLibraryReady]=useState(false),[libraryBusy,setLibraryBusy]=useState(false),[libraryError,setLibraryError]=useState(false),[libraryReload,setLibraryReload]=useState(0);
  const libraryRef=useRef<LootLibraryDocument|null>(null),saving=useRef(false),libraryGeneration=useRef(0);
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [rollingTableId, setRollingTableId] = useState<string | null>(null);
  const [lastRollTableId, setLastRollTableId] = useState<string | null>(null);
  const [lastRollOptions, setLastRollOptions] = useState<RollOptions>(
    initialUIState.lastRollOptions
  );
  const [rollResult, setRollResult] = useState<RollResult | null>(null);
  const validatingRoll=useRef(false);
  const [rollHistory, setRollHistory] = useState<RollResult[]>([]);
  const [tableIdToDelete, setTableIdToDelete] = useState<string | null>(null);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState(initialUIState.searchTerm);
  const [tableSortMode, setTableSortMode] = useState<TableSortMode>(
    initialUIState.tableSortMode
  );
  const [expandedTableIds, setExpandedTableIds] = useState<string[]>(
    initialUIState.expandedTableIds
  );
  const [itemSortModes, setItemSortModes] = useState<Record<string, ItemSortMode>>(
    initialUIState.itemSortModes
  );

  const [owlbearContext, setOwlbearContext] = useState<OwlbearContextState>({
    isOwlbearReady: false,
    roomId: null,
  });
  const [playerRole, setPlayerRole] = useState<OwlbearPlayerRole>("UNKNOWN");
  const [roomState, setLocalRoomState] = useState<OwlbearRoomState>({});

  const transferFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferAction, setTransferAction] = useState<TransferAction>("import");
  const [transferScope, setTransferScope] = useState<TransferScope>("global");
  const [transferFormat, setTransferFormat] = useState<TransferFormat>("json");
  const [transferTableId, setTransferTableId] = useState<string>("");
  const [transferImportMode, setTransferImportMode] = useState<ImportMode>("append");


  useEffect(()=>{
    let active=true;
    const run=++libraryGeneration.current;
    libraryRef.current=null;setTables([]);setLibraryReady(false);setLibraryError(false);
    setEditingTableId(null);setRollingTableId(null);setRollResult(null);setRollHistory([]);setLastRollTableId(null);setTableIdToDelete(null);setIsTransferModalOpen(false);
    const roomId=owlbearContext.roomId;
    if(playerRole!=="GM"||!roomId)return;
    void readLootLibrary(currentSystem,roomId).then(doc=>{
      if(!active||run!==libraryGeneration.current)return;
      libraryRef.current=doc;setTables(doc.tables);setLibraryReady(true);
    }).catch(error=>{console.warn("[Loot library load]",error);if(active)setLibraryError(true);});
    const changed=(event:StorageEvent)=>{
      if(event.key!==lootLibrarySignal(currentSystem)&&event.key!==null)return;
      // Do not discard an active editor. A stale revision cannot commit.
      if(active){setLibraryError(true);}
    };
    window.addEventListener("storage",changed);
    return()=>{active=false;libraryGeneration.current++;libraryRef.current=null;window.removeEventListener("storage",changed);};
  },[currentSystem,playerRole,owlbearContext.roomId,libraryReload]);

  async function commitTables(change:LootTable[]|((prior:LootTable[])=>LootTable[])):Promise<boolean>{
    const doc=libraryRef.current,roomId=owlbearContext.roomId,run=libraryGeneration.current;
    if(!doc||!roomId||playerRole!=="GM"||saving.current||libraryError)return false;
    saving.current=true;setLibraryBusy(true);
    try{
      const next=await commitLootLibrary(currentSystem,roomId,doc.revision,typeof change==="function"?change(doc.tables):change);
      if(run!==libraryGeneration.current)return false;
      libraryRef.current=next;setTables(next.tables);return true;
    }catch(error){
      console.warn("[Loot library save]",error);
      if(run===libraryGeneration.current){setAlertMessage(t("integration.storageSaveError"));if(error instanceof Error&&error.message==="lootLibraryConflict")setLibraryError(true);}
      return false;
    }finally{saving.current=false;setLibraryBusy(false);}
  }

  useEffect(() => {
    saveUIState({
      currentSystem,
      searchTerm,
      tableSortMode,
      expandedTableIds,
      itemSortModes,
      lastRollOptions,
    });
  }, [currentSystem, searchTerm, tableSortMode, expandedTableIds, itemSortModes, lastRollOptions]);

  useEffect(() => {
    if (tables.length === 0) {
      setTransferTableId("");
      return;
    }

    if (!transferTableId || !tables.some((table) => table.id === transferTableId)) {
      setTransferTableId(tables[0].id);
    }
  }, [tables, transferTableId]);

  useEffect(() => {
    let unsubscribeRoom: (() => void) | null = null;
    let active = true,roleEvent=false;
    const offRole=OBR.player.onChange(player=>{roleEvent=true;if(active){setPlayerRole(player.role);if(player.role!=="GM"){libraryGeneration.current++;libraryRef.current=null;setTables([]);setLibraryReady(false);}}});

    async function initOwlbearContext() {
      const roomId = await getOwlbearRoomId();
      const role = await getOwlbearPlayerRole();
      const currentRoomState = await getRoomState();

      if (!active) return;
      setOwlbearContext({
        isOwlbearReady: true,
        roomId,
      });
      if(!roleEvent)setPlayerRole(role);
      setLocalRoomState(currentRoomState);

      await setRoomState({lastOpenedAt:new Date().toISOString()});
      if(active)setLocalRoomState(await getRoomState());

      if (!active) return;
      unsubscribeRoom = subscribeToRoomState((nextState) => {
        setLocalRoomState(nextState);
      });
    }

    initOwlbearContext().catch((error) => {
      console.error("Initialisation du contexte Owlbear impossible :", error);
    });

    return () => {
      active = false;offRole();
      if (unsubscribeRoom) {
        unsubscribeRoom();
      }
    };
  }, []);


  async function handleCreateTable() {
    const now = new Date().toISOString();

    const newTable: LootTable = {
      id: crypto.randomUUID(),
      name: `${t("app.newTablePrefix")} ${tables.length + 1}`,
      system: currentSystem,
      items: [],
      createdAt: now,
      updatedAt: now,
    };

    if(!await commitTables(prev=>[...prev,newTable]))return;
    setEditingTableId(newTable.id);
  }

  function handleDeleteTable(tableId: string) {
    setTableIdToDelete(tableId);
  }

  async function confirmDeleteTable() {
    if (!tableIdToDelete) {
      return;
    }

    const tableId = tableIdToDelete;

    if(!await commitTables(prev=>prev.filter(table=>table.id!==tableId)))return;

    if (editingTableId === tableId) {
      setEditingTableId(null);
    }

    if (rollingTableId === tableId) {
      setRollingTableId(null);
    }

    if (lastRollTableId === tableId) {
      setLastRollTableId(null);
      setRollResult(null);
    }

    setExpandedTableIds((prev) => prev.filter((id) => id !== tableId));

    setItemSortModes((prev) => {
      const next = { ...prev };
      delete next[tableId];
      return next;
    });

    setTableIdToDelete(null);
  }

  function cancelDeleteTable() {
    setTableIdToDelete(null);
  }

  function handleEditTable(tableId: string) {
    setEditingTableId(tableId);
  }

  function handleRollTable(tableId: string) {
    if (playerRole !== "GM") {
      setAlertMessage(t("app.onlyGmRoll"));
      return;
    }
    setRollingTableId(tableId);
  }

  async function persistLastRollTableId(tableId: string) {
    try {
      await setRoomState({ lastRollTableId: tableId });
    } catch (error) {
      console.error("Impossible de sauvegarder lastRollTableId dans Owlbear :", error);
    }
  }

  function pushHistory(result: RollResult) {
    setRollHistory((prev) => [result, ...prev].slice(0, 10));
  }

  function handleQuickRollTable(tableId: string) {
    if (playerRole !== "GM") {
      setAlertMessage(t("app.onlyGmRoll"));
      return;
    }

    const table = tables.find((entry) => entry.id === tableId);

    if (!table) {
      return;
    }

    const result = rollLootTable(table, lastRollOptions);

    setLastRollTableId(table.id);
    void persistLastRollTableId(table.id);
    setRollResult(result);
    pushHistory(result);
  }

  async function handleDuplicateTable(tableId: string) {
    const table = tables.find((entry) => entry.id === tableId);
    if (!table) return;

    const duplicated = duplicateTable(table);
    if(!await commitTables(prev=>[...prev,duplicated]))return;
    setAlertMessage(t("app.tableDuplicated", { name: duplicated.name }));
  }

  function handleExportSingleTableJson(tableId: string) {
    const table = tables.find((entry) => entry.id === tableId);
    if (!table) return;

    exportSingleTableToJson(table);
    setAlertMessage(t("app.exportJsonReady", { name: table.name }));
  }

  function handleExportSingleTableCsv(tableId: string) {
    const table = tables.find((entry) => entry.id === tableId);
    if (!table) return;

    exportSingleTableToCsv(table);
    setAlertMessage(t("app.exportCsvReady", { name: table.name }));
  }

  async function handleSaveEditedTable(updatedTable: LootTable) {
    if(!await commitTables(prev=>prev.map(table=>table.id===updatedTable.id?updatedTable:table)))return;
    setEditingTableId(null);
    setAlertMessage(t("app.tableSaved", { name: updatedTable.name }));
  }

  function handleCancelEdit() {
    setEditingTableId(null);
  }

  async function importItemsIntoTable(
    tableId: string,
    importedItems: LootItem[],
    mode: ImportMode
  ) {
    const tableToUpdate = tables.find((table) => table.id === tableId);

    if (!tableToUpdate) {
      setAlertMessage(t("app.csvImportTableNotFound"));
      return;
    }

    const importedItemsForTable = importedItems.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
      type: item.type ?? "Aucun",
    }));

    const merged = mergeItemsWithDuplicateFilter(
      tableToUpdate.items,
      importedItemsForTable,
      mode
    );

    if(!await commitTables((prev) =>
      prev.map((table) =>
        table.id === tableId
          ? {
              ...table,
              items: merged.nextItems,
              updatedAt: new Date().toISOString(),
            }
          : table
      )
    ))return;

    const baseMessage = merged.replaced
      ? t("app.importDoneReplace", { count: merged.importedCount })
      : t("app.importDoneAppend", { count: merged.importedCount });

    const duplicateMessage =
      merged.skippedDuplicatesCount > 0
        ? ` ${t("app.importDuplicatesSkipped", {
            count: merged.skippedDuplicatesCount,
          })}`
        : "";

    setAlertMessage(baseMessage + duplicateMessage);
  }

  function handleCloseRollDialog() {
    setRollingTableId(null);
  }

  function handleConfirmRoll(options: RollOptions) {
    const table = tables.find((entry) => entry.id === rollingTableId);

    if (!table) {
      return;
    }

    const result = rollLootTable(table, options);

    setLastRollTableId(table.id);
    void persistLastRollTableId(table.id);
    setLastRollOptions(options);
    setRollResult(result);
    pushHistory(result);
    setRollingTableId(null);
  }

  async function handleValidateRoll() {
    if (playerRole !== "GM") {
      setAlertMessage(t("app.onlyGmValidate"));
      return;
    }

    if (!rollResult) {
      return;
    }

    if(validatingRoll.current)return;
    validatingRoll.current=true;
    try{
      const validatedBy=await getOwlbearPlayerName();
      const summary=buildValidatedSummary(rollResult,validatedBy);
      const result=await publishValidatedRoll(summary);
      await notifySuccess(t("integration.sharedNotification",{name:validatedBy??"",table:summary.tableName}));
      setAlertMessage(t(result.localOpened?"app.rollShared":"integration.localGainError"));
    }catch(error){console.warn("[Loot share]",error);setAlertMessage(t("integration.shareError"));}
    finally{validatingRoll.current=false;}
  }

  function handleCloseResultDialog() {
    setRollResult(null);
  }

  function handleReroll() {
    if (!lastRollTableId) {
      return;
    }

    const table = tables.find((entry) => entry.id === lastRollTableId);

    if (!table) {
      return;
    }

    const result = rollLootTable(table, lastRollOptions);
    setRollResult(result);
    pushHistory(result);
  }

  function handleExportTables() {
    exportTablesToJson(tables);
    setAlertMessage(t("app.globalExportDone"));
  }

  function getAvailableTransferFormats(
    action: TransferAction,
    scope: TransferScope
  ): TransferFormat[] {
    if (action === "export" && scope === "global") {
      return ["json"];
    }

    if (action === "import" && scope === "table") {
      return ["json", "csv"];
    }

    if (action === "import" && scope === "new-table") {
      return ["json", "csv"];
    }

    if (action === "export" && scope === "table") {
      return ["json", "csv"];
    }

    return ["json", "csv"];
  }

  function normalizeTransferFormat(
    action: TransferAction,
    scope: TransferScope,
    format: TransferFormat
  ): TransferFormat {
    const available = getAvailableTransferFormats(action, scope);
    return available.includes(format) ? format : available[0];
  }

  function openTransferModal() {
    setTransferAction("import");
    setTransferScope("global");
    setTransferFormat("json");
    setTransferTableId((prev) => (prev ? prev : tables[0]?.id ?? ""));
    setTransferImportMode("append");
    setIsTransferModalOpen(true);
  }

  function closeTransferModal() {
    setIsTransferModalOpen(false);
  }

  function handleTransferActionChange(action: TransferAction) {
    const nextScope =
      action === "export" && transferScope === "new-table"
        ? "global"
        : transferScope;

    setTransferAction(action);
    setTransferScope(nextScope);
    setTransferFormat((prev) => normalizeTransferFormat(action, nextScope, prev));
  }

  function handleTransferScopeChange(scope: TransferScope) {
    setTransferScope(scope);
    setTransferFormat((prev) => normalizeTransferFormat(transferAction, scope, prev));
  }

  async function handleTransferFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    const importRevision=libraryRef.current?.revision,importGeneration=libraryGeneration.current;
    const stillCurrent=()=>libraryGeneration.current===importGeneration&&libraryRef.current?.revision===importRevision;

    if (files.length === 0) {
      return;
    }

    try {
      if(!libraryReady||libraryBusy||libraryError||playerRole!=="GM")return;
      if(files.reduce((n,file)=>n+file.size,0)>25*1024*1024){setAlertMessage(t("integration.importTooLarge"));return;}
      if (transferFormat === "json" && transferScope === "global") {
        const importedTables = (await Promise.all(files.map((file) => importTablesFromFile(file)))).flat();
        if(!stillCurrent()){setAlertMessage(t("integration.storageLoadError"));return;}
        if(importedTables.some(table=>table.system!==currentSystem)){setAlertMessage(t("integration.systemMismatch"));return;}
        const importedTablesForSystem = importedTables.map((table) => ({
          ...table,
          system: currentSystem,
          items: table.items.map((item) => ({
            ...item,
            type: item.type ?? "Aucun",
          })),
        }));
        if(!await commitTables(prev=>mergeImportedTables(prev,importedTablesForSystem)))return;
        setAlertMessage(t("app.importTablesSuccess", { count: importedTables.length }));
      } else if (transferFormat === "json" && transferScope === "new-table") {
        const importedTables = (await Promise.all(files.map((file) => importTablesFromFile(file)))).flat();
        if(!stillCurrent()){setAlertMessage(t("integration.storageLoadError"));return;}
        if(importedTables.some(table=>table.system!==currentSystem)){setAlertMessage(t("integration.systemMismatch"));return;}

        if (importedTables.length === 0) {
          setAlertMessage(t("app.importNoTableInJson"));
          return;
        }

        const now = new Date().toISOString();
        const newTables: LootTable[] = importedTables.map((table) => ({
          ...table,
          system: currentSystem,
          id: crypto.randomUUID(),
          items: table.items.map((item) => ({
            ...item,
            type: item.type ?? "Aucun",
          })),
          createdAt: now,
          updatedAt: now,
        }));

        if(!await commitTables(prev=>[...prev,...newTables]))return;
        setAlertMessage(
          newTables.length === 1
            ? t("app.importNewTableFromJson", { name: newTables[0].name })
            : t("app.importTablesSuccess", { count: newTables.length })
        );
      } else if (transferFormat === "csv" && transferScope === "global") {
        const importedTables = await Promise.all(
          files.map((file) => importSingleTableFromCsv(file, undefined, currentSystem))
        );
        if(!stillCurrent()){setAlertMessage(t("integration.storageLoadError"));return;}
        if(!await commitTables(prev=>[...prev,...importedTables]))return;
        setAlertMessage(
          importedTables.length === 1
            ? t("app.importCsvTable", { name: importedTables[0].name })
            : t("app.importTablesSuccess", { count: importedTables.length })
        );
      } else if (transferFormat === "csv" && transferScope === "new-table") {
        const importedTables = await Promise.all(
          files.map((file) => importSingleTableFromCsv(file, undefined, currentSystem))
        );
        if(!stillCurrent()){setAlertMessage(t("integration.storageLoadError"));return;}
        if(!await commitTables(prev=>[...prev,...importedTables]))return;
        setAlertMessage(
          importedTables.length === 1
            ? t("app.importNewTableFromCsv", { name: importedTables[0].name })
            : t("app.importTablesSuccess", { count: importedTables.length })
        );
      } else if (transferScope === "table") {
        if (!transferTableId) {
          setAlertMessage(t("app.targetTableRequiredImport"));
          return;
        }

        if (transferFormat === "json") {
          const importedTables = (await Promise.all(files.map((file) => importTablesFromFile(file)))).flat();
        if(!stillCurrent()){setAlertMessage(t("integration.storageLoadError"));return;}
        if(importedTables.some(table=>table.system!==currentSystem)){setAlertMessage(t("integration.systemMismatch"));return;}
          const importedItems = importedTables.flatMap((table) => table.items);

          if (importedItems.length === 0) {
            setAlertMessage(t("app.importNoTableInJson"));
            return;
          }

          await importItemsIntoTable(transferTableId, importedItems, transferImportMode);
        } else {
          const importedItems = (
            await Promise.all(files.map((file) => importItemsFromCsvFile(file, currentSystem)))
          ).flat();
          if(!stillCurrent()){setAlertMessage(t("integration.storageLoadError"));return;}
          await importItemsIntoTable(transferTableId, importedItems, transferImportMode);
        }
      } else {
        setAlertMessage(t("app.transfer.unavailable"));
      }
    } catch (error) {
      console.error(error);
      setAlertMessage(t("app.invalidImportedFile"));
    } finally {
      event.target.value = "";
      setIsTransferModalOpen(false);
    }
  }

  function handleExecuteTransfer() {
    if (transferAction === "export") {
      if (transferScope === "global" && transferFormat === "json") {
        handleExportTables();
        setIsTransferModalOpen(false);
        return;
      }

      if (!transferTableId) {
        setAlertMessage(t("app.targetTableRequiredExport"));
        return;
      }

      if (transferFormat === "json") {
        handleExportSingleTableJson(transferTableId);
      } else {
        handleExportSingleTableCsv(transferTableId);
      }

      setIsTransferModalOpen(false);
      return;
    }

    const input = transferFileInputRef.current;

    if (!input) {
      setAlertMessage(t("app.transfer.openFilePickerError"));
      return;
    }

    input.accept =
      transferFormat === "json" ? ".json,application/json" : ".csv,text/csv";
    input.click();
  }


  const rollingTable =
    rollingTableId === null
      ? null
      : tables.find((table) => table.id === rollingTableId) ?? null;

  const canManageTables = playerRole === "GM"&&libraryReady&&!libraryBusy&&!libraryError;

  return (
    <div className="core-ws loot-app">
      <div className="loot-main">
          <header className="core-ws-heading loot-heading">
            <div className="loot-heading-copy">
              <h1>{t("app.title")}</h1>
              <p>{t("app.subtitle")} ({playerRole==="GM"?tables.length:0})</p>
            </div>
            <Package size={22} aria-hidden="true"/>
          </header>
          {playerRole==="GM"?<p className="core-ws-meta">{t("integration.localLibrary")}</p>:null}
          {playerRole==="GM"&&libraryError?<p role="alert">{t("integration.storageLoadError")} <button type="button" disabled={libraryBusy} style={buttons.secondary} onClick={()=>{if(editingTableId&&!window.confirm(t("integration.discardEditor")))return;setLibraryReload(n=>n+1);}}>{t("integration.reloadLibrary")}</button></p>:null}
          {playerRole==="GM"&&!libraryReady&&!libraryError?<p role="status">{t("integration.libraryLoading")}</p>:null}
          {libraryBusy?<p role="status">{t("integration.librarySaving")}</p>:null}
          {canManageTables ? (
            <div className="tgm-section-tabs loot-top-actions" role="group" aria-label={t("app.title")}>
              <button type="button" onClick={handleCreateTable}>
                <span className="tgm-section-tabs__icon"><Plus size={15} aria-hidden="true"/></span>
                <span className="tgm-section-tabs__label">{t("app.createTable")}</span>
              </button>
              <button type="button" onClick={openTransferModal} aria-haspopup="dialog" aria-expanded={isTransferModalOpen}>
                <span className="tgm-section-tabs__icon"><ArrowDownUp size={15} aria-hidden="true"/></span>
                <span className="tgm-section-tabs__label">{t("app.transfer")}</span>
              </button>
            </div>
          ) : null}

          <input
            ref={transferFileInputRef}
            type="file"
            multiple
            onChange={handleTransferFileChange}
            style={{ display: "none" }}
          />

          <div style={{ width: "100%", maxWidth: "100%", minWidth:0 }}>
            {playerRole==="GM"&&libraryReady?<div aria-busy={libraryBusy} style={{pointerEvents:libraryBusy?"none":undefined}}><TableList
              key={currentSystem}
              tables={tables}
              editingTableId={editingTableId}
              onEdit={handleEditTable}
              onDelete={handleDeleteTable}
              onRoll={handleRollTable}
              onQuickRoll={handleQuickRollTable}
              onDuplicate={handleDuplicateTable}
              onSaveTable={handleSaveEditedTable}
              onCancelEdit={handleCancelEdit}
              onShowAlert={(message) => setAlertMessage(message)}
              searchTerm={searchTerm}
              onSearchTermChange={setSearchTerm}
              tableSortMode={tableSortMode}
              onTableSortModeChange={setTableSortMode}
              expandedTableIds={expandedTableIds}
              onExpandedTableIdsChange={setExpandedTableIds}
              itemSortModes={itemSortModes}
              onItemSortModesChange={setItemSortModes}
              canManageTables={canManageTables}
              currentSystem={currentSystem}
            /></div>:null}

            <div
              style={{
                width: "100%",
                marginTop: "12px",
                paddingTop: "8px",
                borderTop: `1px solid ${colors.borderSoft}`,
                display: "grid",
                gap: "6px",
                color: colors.textMuted,
                fontSize: "11px",
                lineHeight: 1.2,
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "flex-start",
                  gap: "6px 14px",
                }}
              >
                <span>{t("integration.role")}: {getRoleLabel(playerRole, t)}</span>
                <span>
                  {t("app.owlbear.status", {
                    status: owlbearContext.isOwlbearReady
                      ? t("app.owlbear.connected")
                      : t("app.owlbear.initializing"),
                  })}
                </span>
                {owlbearContext.roomId ? (
                  <span style={{ overflowWrap: "anywhere" }}>
                    {t("integration.room")}: {owlbearContext.roomId}
                  </span>
                ) : null}
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "flex-start",
                  gap: "6px 14px",
                }}
              >
                {roomState.lastOpenedAt ? (
                  <span>
                    {t("footer.lastOpened", {
                      date: new Date(roomState.lastOpenedAt).toLocaleString(),
                    })}
                  </span>
                ) : null}
                {roomState.lastValidatedRoll ? (
                  <span>
                    {t("footer.lastGain", {
                      tableName: roomState.lastValidatedRoll.tableName,
                    })}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

      <Modal
        isOpen={playerRole==="GM"&&isTransferModalOpen}
        title={t("app.transfer.title")}
        onClose={closeTransferModal}
        footer={
          <>
            <button onClick={handleExecuteTransfer} style={buttons.primary}>
              {transferAction === "import"
                ? t("app.transfer.chooseFile")
                : t("app.transfer.download")}
            </button>
            <button onClick={closeTransferModal} style={buttons.secondary}>
              {t("common.cancel")}
            </button>
          </>
        }
      >
        <div style={{ display: "grid", gap: "12px" }}>
          <div>
            <label style={typography.label}>{t("app.transfer.action")}</label>
            <select
              value={transferAction}
              onChange={(event) =>
                handleTransferActionChange(event.target.value as TransferAction)
              }
              style={controls.select}
            >
              <option value="import">{t("app.transfer.import")}</option>
              <option value="export">{t("app.transfer.export")}</option>
            </select>
          </div>

          <div>
            <label style={typography.label}>{t("app.transfer.scope")}</label>
            <select
              value={transferScope}
              onChange={(event) =>
                handleTransferScopeChange(event.target.value as TransferScope)
              }
              style={controls.select}
            >
              <option value="global">{t("app.transfer.scope.global")}</option>
              <option value="table">{t("app.transfer.scope.table")}</option>
              {transferAction === "import" ? (
                <option value="new-table">{t("app.transfer.scope.newTable")}</option>
              ) : null}
            </select>
          </div>

          <div>
            <label style={typography.label}>{t("app.transfer.format")}</label>
            <select
              value={transferFormat}
              onChange={(event) => setTransferFormat(event.target.value as TransferFormat)}
              style={controls.select}
            >
              {getAvailableTransferFormats(transferAction, transferScope).map((format) => (
                <option key={format} value={format}>
                  {format.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          {transferScope === "table" ? (
            <div>
              <label style={typography.label}>{t("app.transfer.table")}</label>
              <select
                value={transferTableId}
                onChange={(event) => setTransferTableId(event.target.value)}
                style={controls.select}
              >
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {transferAction === "import" && transferScope === "table" ? (
            <div>
              <label style={typography.label}>{t("app.transfer.importMode")}</label>
              <select
                value={transferImportMode}
                onChange={(event) => setTransferImportMode(event.target.value as ImportMode)}
                style={controls.select}
              >
                <option value="append">{t("app.transfer.mode.append")}</option>
                <option value="replace">{t("app.transfer.mode.replace")}</option>
              </select>
            </div>
          ) : null}
        </div>
      </Modal>

      <RollDialog
        key={currentSystem+"-roll"}
        isOpen={playerRole==="GM"&&rollingTable !== null}
        currentSystem={currentSystem}
        tableName={rollingTable?.name ?? ""}
        tableItems={rollingTable?.items ?? []}
        availableCategories={
          rollingTable ? getAvailableCategories(rollingTable) : []
        }
        initialOptions={lastRollOptions}
        onClose={handleCloseRollDialog}
        onConfirm={handleConfirmRoll}
        onShowAlert={(message) => setAlertMessage(message)}
      />

      <ResultDialog
        key={currentSystem+"-result"}
        isOpen={playerRole==="GM"&&rollResult !== null}
        result={rollResult}
        history={rollHistory}
        onClose={handleCloseResultDialog}
        onReroll={handleReroll}
        onValidate={handleValidateRoll}
        onShowAlert={(message) => setAlertMessage(message)}
        playerRole={playerRole}
      />

      <ConfirmModal
        isOpen={playerRole==="GM"&&tableIdToDelete !== null}
        title={t("app.delete.title")}
        message={t("app.delete.message")}
        confirmLabel={t("app.delete.confirm")}
        cancelLabel={t("common.cancel")}
        onConfirm={confirmDeleteTable}
        onCancel={cancelDeleteTable}
      />

      <AlertModal
        isOpen={alertMessage !== null}
        title={t("app.info.title")}
        message={alertMessage ?? ""}
        onClose={() => setAlertMessage(null)}
      />
    </div>
  );
}