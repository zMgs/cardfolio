// Three-way merge: card identity and position are independent. Fail closed on ambiguity.
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function mergeLibrary(base,local,remote){
 const conflicts=[];
 const pick=(b,l,r,path)=>{if(equal(l,r))return l;if(equal(b,l))return r;if(equal(b,r))return l;conflicts.push(path);return r;};
 const fields=(b,l,r,path)=>Object.fromEntries([...new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])].map(k=>[k,pick(b[k],l[k],r[k],path+'.'+k)]));
 try{
 const index=x=>{const binders=new Map(),cards=new Map();for(const b of x.binders){if(!b.id||binders.has(b.id)||!Array.isArray(b.slots))throw Error('Fichários ambíguos');const {slots,...meta}=b;binders.set(b.id,{meta,length:slots.length});slots.forEach((c,i)=>{if(!c)return;if(!c.id||cards.has(c.id))throw Error('IDs de cartas duplicados');cards.set(c.id,{card:c,pos:[b.id,i]});});}return {binders,cards};};
 const [B,L,R]=[base,local,remote].map(index);
 const layout=b=>[b.gridSize||3,b.slots.length];
 for(const b of base.binders){const l=local.binders.find(x=>x.id===b.id),r=remote.binders.find(x=>x.id===b.id);if(!l||!r)continue;const lc=!equal(layout(b),layout(l)),rc=!equal(layout(b),layout(r));if((lc&&!equal(b.slots,r.slots)||rc&&!equal(b.slots,l.slots)||lc&&rc&&!equal(layout(l),layout(r)))&&!equal(l,r))return {conflicts:[b.id+'.estrutura de páginas alterada simultaneamente']};}
 const ids=x=>[...x.binders.keys()];
 const order=pick(ids(B),ids(L),ids(R),'estrutura dos fichários');
 const out=new Map();for(const id of order){const b=B.binders.get(id),l=L.binders.get(id),r=R.binders.get(id);let v;if(b&&l&&r)v={meta:fields(b.meta,l.meta,r.meta,id),length:pick(b.length,l.length,r.length,id+'.páginas')};else v=pick(b,l,r,id);if(v)out.set(id,{...v.meta,slots:Array(v.length).fill(null)});}
 for(const id of new Set([...B.cards.keys(),...L.cards.keys(),...R.cards.keys()])){const b=B.cards.get(id),l=L.cards.get(id),r=R.cards.get(id);let v;if(b&&l&&r)v={card:fields(b.card,l.card,r.card,id),pos:pick(b.pos,l.pos,r.pos,id+'.posição')};else v=pick(b,l,r,id);if(!v)continue;const [bid,i]=v.pos, dest=out.get(bid);if(!dest||i>=dest.slots.length||dest.slots[i]){conflicts.push(id+'.espaço ocupado ou removido');continue;}dest.slots[i]=v.card;}
 if(!out.size)conflicts.push('coleção vazia');
 return conflicts.length?{conflicts}:{library:{version:Math.max(base.version||1,local.version||1,remote.version||1),activeBinderId:out.has(local.activeBinderId)?local.activeBinderId:order[0],binders:[...out.values()]},conflicts:[]};
 }catch(e){return {conflicts:[e.message]};}
}
