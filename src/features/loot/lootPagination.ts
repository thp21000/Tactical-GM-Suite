// Display-only paging: never truncate the library, editor draft or roll inputs.
export const LOOT_TABLES_PER_PAGE=12;
export const LOOT_ITEMS_PER_PAGE=40;
export function lootPageRange(total:number,requested:number,size:number){
  const pages=Math.max(1,Math.ceil(total/size));
  const page=Math.min(pages-1,Math.max(0,Number.isFinite(requested)?Math.floor(requested):0));
  const start=page*size;
  return {page,pages,start,end:Math.min(total,start+size)};
}
