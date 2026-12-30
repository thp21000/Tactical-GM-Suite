import OBR from "@owlbear-rodeo/sdk";
import {ARCHITECTURE_KEY,parseArchitecture} from "./architectureModel";
import {writeArchitecture} from "./architectureService";
import {planSmokeMigration,verifiedSmokeSources,isSmokeObstacle} from "./smokeArchitectureMigrationModel";
import {smokeGeneratedLocal,renderedVisionProviderItems,smokeSharedRecoveryAction,SMOKE_PREFIX} from "./visionProviderModel";
const validGM=async(current:()=>boolean)=>current()&&await OBR.scene.isReady()&&current()&&await OBR.player.getRole()==="GM"&&current();
export async function scanSmokeArchitecture(current:()=>boolean){
 if(!await validGM(current))return null;
 const [meta,items]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems()]);
 if(!current())return null;
 const scene=parseArchitecture(meta[ARCHITECTURE_KEY]);if(!scene)return null;
 const sharedBlockers=renderedVisionProviderItems(SMOKE_PREFIX,items,[]).map(b=>items.find(i=>i.id===b.item.id)!).filter(Boolean);
 return {scene,meta,items:items.filter(isSmokeObstacle),sharedBlockers,plan:planSmokeMigration(scene,items,meta)};
}
export type SmokeScan=NonNullable<Awaited<ReturnType<typeof scanSmokeArchitecture>>>;
export async function migrateSmokeArchitecture(scan:SmokeScan,current:()=>boolean){
 const fresh=await scanSmokeArchitecture(current);
 if(!fresh||JSON.stringify(fresh.items)!==JSON.stringify(scan.items)||JSON.stringify(fresh.scene)!==JSON.stringify(scan.scene)||JSON.stringify(fresh.plan)!==JSON.stringify(scan.plan)||!fresh.plan.next||!fresh.plan.ready.length)return null;
 const saved=await writeArchitecture(current,old=>JSON.stringify(old)===JSON.stringify(fresh.scene)?fresh.plan.next:null);
 if(!saved||!await validGM(current))return null;
 const [meta,items]=await Promise.all([OBR.scene.getMetadata(),OBR.scene.items.getItems()]);
 const actual=parseArchitecture(meta[ARCHITECTURE_KEY]);
 if(!actual||!current())return null;
 const ids=verifiedSmokeSources(fresh.plan,actual,items,meta);
 // All converted paths must be confirmed before removing any original.
 // If a concurrent edit or storage failure occurs, leave originals in place.
 if(ids.length!==fresh.plan.ready.length||!await validGM(current))return {copied:fresh.plan.ready.length,removed:0,skipped:fresh.plan.skipped.length};
 await OBR.scene.items.deleteItems(ids);
 if(!current())return null;
 const remaining=await OBR.scene.items.getItems(ids);
 return current()?{copied:fresh.plan.ready.length,removed:ids.length-remaining.length,skipped:fresh.plan.skipped.length}:null;
}
export async function clearResidualSmoke(current:()=>boolean){
 if(!await validGM(current))return null;
 const [shared,local]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.local.getItems()]);
 if(!current())return null;
 // Don't interfere with an existing external architecture or shared renderer.
 if(renderedVisionProviderItems(SMOKE_PREFIX,shared,[]).length)return {removed:0,remaining:renderedVisionProviderItems(SMOKE_PREFIX,shared,local).length,blocked:true};
 const sharedIds=new Set(shared.map(i=>i.id)),ids=local.filter(i=>!sharedIds.has(i.id)&&smokeGeneratedLocal(i)).map(i=>i.id);
 if(!await validGM(current))return null;
 if(ids.length)await OBR.scene.local.deleteItems(ids);
 if(!current())return null;
 const [afterShared,afterLocal]=await Promise.all([OBR.scene.items.getItems(),OBR.scene.local.getItems()]);
 return current()?{removed:ids.filter(id=>!afterLocal.some(i=>i.id===id)).length,remaining:renderedVisionProviderItems(SMOKE_PREFIX,afterShared,afterLocal).length,blocked:false}:null;
}

/** Explicitly selected, backed-up shared blockers only. Keep the migration
 * separate: discard is never an implicit fallback for failed conversion. */
export async function recoverSharedSmokeItems(scan:SmokeScan,selected:readonly string[],current:()=>boolean){
 if(!await validGM(current)||!selected.length)return null;
 const originals=scan.sharedBlockers.filter(i=>selected.includes(i.id));
 if(originals.length!==new Set(selected).size)return null;
 const fresh=await OBR.scene.items.getItems();
 if(!current())return null;
 const unchanged=(i:typeof fresh[number])=>originals.some(o=>o.id===i.id&&JSON.stringify(o)===JSON.stringify(i));
 const items=fresh.filter(i=>unchanged(i)&&smokeSharedRecoveryAction(i)!=="review");
 if(items.length!==originals.length)return null;
 const remove=items.filter(i=>smokeSharedRecoveryAction(i)!=="detach"),detach=items.filter(i=>smokeSharedRecoveryAction(i)==="detach");
 // Deleting an item could cascade to attached shared objects; refuse those.
 if(remove.some(i=>fresh.some(child=>child.attachedTo===i.id)))return {removed:0,detached:0,remaining:items.length,attachments:true};
 if(!await validGM(current))return null;
 if(detach.length){
  await OBR.scene.items.updateItems(detach.map(i=>i.id),drafts=>{
   for(const draft of drafts){
    if(!current()||!unchanged(draft)||smokeSharedRecoveryAction(draft)!=="detach")continue;
    for(const key of Object.keys(draft.metadata))if(key.startsWith(SMOKE_PREFIX))delete draft.metadata[key];
   }
  });
 }
 if(remove.length){
  // Recheck the originals and attachment graph immediately before deletion.
  const latest=await OBR.scene.items.getItems();
  if(!current()||!await validGM(current))return null;
  const ids=remove.filter(i=>latest.some(x=>x.id===i.id&&unchanged(x)&&smokeSharedRecoveryAction(x)!=="review"&&smokeSharedRecoveryAction(x)!=="detach")&&!latest.some(child=>child.attachedTo===i.id)).map(i=>i.id);
  if(ids.length)await OBR.scene.items.deleteItems(ids);
 }
 if(!current())return null;
 const after=await OBR.scene.items.getItems();
 if(!current())return null;
 const removed=remove.filter(i=>!after.some(x=>x.id===i.id)).length;
 const detached=detach.filter(i=>after.some(x=>x.id===i.id&&!Object.keys(x.metadata).some(k=>k.startsWith(SMOKE_PREFIX)))).length;
 return {removed,detached,remaining:items.length-removed-detached,attachments:false};
}
