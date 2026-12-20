// Search is a view-only operation. No room or scene data is changed.
export function normalizeCatalogText(value:string){
 return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/œ/g,"oe").replace(/æ/g,"ae").trim();
}
export function catalogMatches(query:string,...fields:string[]){
 const terms=normalizeCatalogText(query).split(/\s+/).filter(Boolean);
 const searchable=normalizeCatalogText(fields.join(" "));
 return terms.every(term=>searchable.includes(term));
}
