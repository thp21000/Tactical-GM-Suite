// Index by the exact ownership signature, never by id alone. A signature
// is only a candidate lookup: the complete property check is mandatory.
// Preserve input order, first matching item, duplicate cleanup and foreign
// ownership isolation exactly as in the original sequential reconciliation.
export function bucketBy<T,K>(items:readonly T[],key:(item:T)=>K){
 const buckets=new Map<K,T[]>();
 for(const item of items){const k=key(item),bucket=buckets.get(k);if(bucket)bucket.push(item);else buckets.set(k,[item]);}
 return buckets;
}
export function reconcileIndexed<I extends {id:string;metadata:Record<string,unknown>},P extends {signature:string}>(items:readonly I[],plans:readonly P[],owner:string,owns:(item:I)=>boolean,matches:(item:I,plan:P)=>unknown){
 const owned=items.filter(owns),bySignature=bucketBy(owned,i=>i.metadata[owner]),keep=new Set<string>(),add:P[]=[];
 for(const p of plans){
  const match=bySignature.get(p.signature)?.find(i=>!keep.has(i.id)&&matches(i,p));
  if(match)keep.add(match.id);else add.push(p);
 }
 return {add,remove:owned.filter(i=>!keep.has(i.id)).map(i=>i.id)};
}
