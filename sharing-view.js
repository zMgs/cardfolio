// No private app/auth imports, cookies, local storage, or write endpoints.
const $=id=>document.getElementById(id);
const tokenPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hosts=new Set(['cards.scryfall.io','assets.tcgdex.net','images.ygoprodeck.com','images.apitcg.com','tcgplayer-cdn.tcgplayer.com','product-images.tcgplayer.com','optcgapi.com','www.optcgapi.com','world.digimoncard.com','images.digimoncard.io','cdn.lorcana-api.com','api.lorcana-api.com','lorcana-api.com','en.onepiece-cardgame.com','www.onepiece-cardgame.com','onepiece-cardgame.com']);
// Public catalog URLs are deliberately narrower than general private image inputs.
// Keep the SBrauble directory rule in sync with SQL 052 and the public CSP.
export function safeCatalogImage(v){
 if(typeof v!=='string'||v.length>512||v.includes('..')||/[\s\\]/.test(v))return '';
 try{
  const u=new URL(v);
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash)return '';
  if(u.hostname==='img.cardcorpus.com')return u.href===v&&/^\/s1\/(?:240|480|960)\/[a-f0-9]{32}\.avif$/.test(u.pathname)?v:'';
  if(u.hostname==='cmsassets.rgpub.io')return u.href===v&&/^\/sanity\/images\/dsfx7636\/game_data_live\/[a-f0-9]{40}-[0-9]+x[0-9]+\.(?:png|jpg|webp)$/.test(u.pathname)?v:'';
  if(u.hostname==='images.pokemontcg.io')return u.href===v&&/^\/(?:mcd19\/6|mcd21\/25)(?:_hires)?\.png$/.test(u.pathname)?v:'';
  if(u.hostname==='img.mypcards.com')return u.href===v&&(/^\/img\/[1-9][0-9]{0,2}\/[0-9]+\/([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+){0,2})\/(?:\1_(?:pt|en|ja|jp|es|fr|de|it|ko|zh|zhs|zht)(?:-[0-9]{9,12})?|[0-9]+_in_1000x1000)\.(?:jpg|jpeg|png|webp)$/.test(u.pathname)||/^\/produtos\/[1-9][0-9]{0,9}_(?:pt|en)\.(?:jpg|jpeg|png|webp)$/.test(u.pathname))?v:'';
  if(u.hostname==='repositorio.sbrauble.com'){
   return u.href===v&&/^\/arquivos\/in\/(?:pokemon_bkp\/cd|onepiece)\/[0-9]+\/[A-Za-z0-9_-]+\.(?:[Jj][Pp][Ee]?[Gg]|[Pp][Nn][Gg]|[Ww][Ee][Bb][Pp])$/.test(u.pathname)?u.href:'';
  }
  return hosts.has(u.hostname)&&/^\/[A-Za-z0-9_./-]+\.(jpg|jpeg|png|webp)$/.test(u.pathname)?u.href:'';
 }catch{return '';}
}
export function safeCoverPreview(v){return typeof v==='string'&&v.length>=16&&v.length<=32000&&v.length%4===0&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(v)?'data:image/jpeg;base64,'+v:'';}
export function parseShareHash(hash){const q=new URLSearchParams(hash.slice(1));const entries=[...q];if(entries.length!==1)return null;const [[k,token]]=entries;return ['p','f'].includes(k)&&tokenPattern.test(token)?{kind:k==='p'?'profile':'binder',token}:null;}
export function pageRange(page,mode,count){const start=Math.max(0,Math.min(Math.floor(page/mode)*mode,Math.floor((count-1)/mode)*mode));return {start,end:Math.min(count,start+mode)};}
export function normalize(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
const price=c=>typeof c?.price==='number'&&Number.isFinite(c.price)&&['USD','BRL'].includes(c.currency)?new Intl.NumberFormat('pt-BR',{style:'currency',currency:c.currency}).format(c.price):'';
const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;};
const money=(v,currency)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency}).format(v);
const validTotal=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function shelfPrice(b){
 if(b.showPrices!==true)return null;
 const p=b.priceSummary;
 if(!p||typeof p!=='object')return 'Sem referência de preço';
 const parts=[];
 if(validTotal(p.brl))parts.push(money(p.brl,'BRL'));
 if(validTotal(p.usd))parts.push(money(p.usd,'USD'));
 const unknown=Number.isInteger(p.unknown)&&p.unknown>0?p.unknown:0;
 return (parts.length?parts.join(' + '):'Sem referência de preço')+(unknown?' · '+unknown+' sem preço':'');
}
function shelfCard(b){
 const name=b.name||'Fichário',a=make('a',null,'public-shelf-card');a.href='#f='+b.token;
 const cover=make('div',null,'public-shelf-cover');cover.setAttribute('aria-hidden','true');cover.style.setProperty('--shelf-color',/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#6750bf');
 const book=make('div',null,'public-closed-book'),window=make('div',null,'public-cover-window');
 const fallback=make('span','CF','public-cover-monogram');window.append(fallback);
 const src=safeCatalogImage(b.previewImage);if(src){const im=make('img');im.alt='';im.loading='lazy';im.referrerPolicy='no-referrer';im.onerror=()=>im.remove();im.src=src;window.append(im);}
 book.append(window,make('span','CARDFÓLIO','public-cover-brand'));
 const custom=safeCoverPreview(b.coverPreview);if(custom){const im=make('img',null,'public-custom-cover');im.alt='';im.loading='lazy';im.decoding='async';im.onerror=()=>im.remove();im.src=custom;book.append(im);}
 cover.append(book);
 const info=make('div',null,'public-shelf-info');info.append(make('h2',name));
 const meta=make('div',null,'public-shelf-meta');
 if(Number.isInteger(b.cardCount)&&b.cardCount>=0)meta.append(make('span',b.cardCount+' '+(b.cardCount===1?'carta':'cartas')));
 if(Number.isInteger(b.pageCount)&&b.pageCount>0)meta.append(make('span',b.pageCount+' '+(b.pageCount===1?'página':'páginas')));
 if([1,2,3,4].includes(b.gridSize))meta.append(make('span',b.gridSize+'×'+b.gridSize));
 if(meta.children.length)info.append(meta);
 const value=shelfPrice(b);if(value!==null){const cost=make('div',null,'public-shelf-price');cost.append(make('span','Valor de referência','public-caption'),make('strong',value));info.append(cost);}
 info.append(make('span','Abrir fichário ›','public-shelf-open'));a.append(cover,info);return a;
}
let data=null,page=0,mode=2,generation=0,controller=null,loading=false;
function clear(){data=null;$('publicProfile').hidden=true;$('publicBinder').hidden=true;$('publicBook').replaceChildren();$('publicProfileList').replaceChildren();$('publicResults').replaceChildren();$('publicResults').hidden=true;$('publicSearch').value='';$('publicDetailImage').removeAttribute('src');$('publicDetailImage').hidden=true;$('publicDetailName').textContent='';$('publicDetailPrice').textContent='';$('publicDetailFields').replaceChildren();if($('publicDetail').open)$('publicDetail').close();}
function cardDetail(c){if(!c)return;$('publicDetailName').textContent=c.name||'Carta';const im=$('publicDetailImage');const src=safeCoverPreview(c.cardPreview)||safeCatalogImage(c.image);im.hidden=!src;im.removeAttribute('src');if(src){im.src=src;im.alt=c.name||'Carta';}const p=$('publicDetailPrice');p.hidden=!data.showPrices||!price(c);p.textContent=p.hidden?'':price(c)+' · '+(c.priceSource||'Referência');const fields=$('publicDetailFields');fields.replaceChildren(...[['TCG',c.game],['Coleção',c.setName],['Código',c.setCode],['Número',c.collectorNumber],['Raridade',c.rarity],['Idioma',c.language],['Conservação',c.condition],['Acabamento',c.foil?'Foil':'Normal']].map(([k,v])=>{const box=make('div');box.append(make('dt',k),make('dd',v||'—'));return box;}));if(!$('publicDetail').open)$('publicDetail').showModal();}
function render(){if(!data||data.kind!=='binder')return;const n=data.gridSize,per=n*n,count=data.slots.length/per,{start,end}=pageRange(page,mode,count);page=start;const book=$('publicBook');book.style.setProperty('--pages',end-start);book.style.setProperty('--grid',n);book.style.setProperty('--cover',/^#[0-9a-f]{6}$/i.test(data.color)?data.color:'#6750bf');book.replaceChildren();for(let p=start;p<end;p++){const sheet=make('div',null,'public-page');for(let i=p*per;i<(p+1)*per;i++){const c=data.slots[i],b=make('button',null,'public-card');b.type='button';b.disabled=!c;b.append(make('span',c?.name||'Espaço vazio'));if(c){b.setAttribute('aria-label',c.name||'Carta');const src=safeCoverPreview(c.cardPreview)||safeCatalogImage(c.image);if(src){const im=make('img');im.alt=c.name||'Carta';im.loading='lazy';im.referrerPolicy='no-referrer';im.onerror=()=>im.remove();im.src=src;b.append(im);}b.onclick=()=>cardDetail(c);}sheet.append(b);}book.append(sheet);}$('publicPageLabel').textContent=`Página${end-start>1?'s':''} ${start+1}${end-start>1?'–'+end:''} de ${count}`;$('publicPrev').disabled=start===0;$('publicNext').disabled=end>=count;$('publicJump').value=start+1;$('publicJump').max=count;}
function search(){const q=normalize($('publicSearch').value.trim()),r=$('publicResults');r.replaceChildren();r.hidden=!q;if(!q||!data)return;let count=0;data.slots.forEach((c,i)=>{if(c&&normalize([c.name,c.game,c.setName,c.setCode,c.collectorNumber,c.rarity,c.condition,c.language].join(' ')).includes(q)){count++;if(count>100)return;const b=make('button',`${c.name} · ${c.setName||'Sem coleção'} · Página ${Math.floor(i/data.gridSize**2)+1}`);b.type='button';b.onclick=()=>{page=Math.floor(i/data.gridSize**2);render();cardDetail(c);};r.append(b);}});r.prepend(make('div',`${count} resultado(s)${count>100?' · primeiros 100':''}`,'public-caption'));}
function show(d){if(!d||!['binder','profile'].includes(d.kind))throw Error('not found');if(d.kind==='profile'){if(!Array.isArray(d.binders)||d.binders.length>50)throw Error();data=d;$('publicProfile').hidden=false;$('publicProfileName').textContent=d.name;$('publicAvatar').textContent=String(d.name||'CF').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();const list=$('publicProfileList');for(const b of d.binders){if(!tokenPattern.test(b.token))continue;list.append(shelfCard(b));}if(!list.children.length)list.append(make('p','Nenhum fichário listado no perfil público. Fichários compartilhados somente por link não aparecem aqui.','public-caption'));}else{if(![1,2,3,4].includes(d.gridSize)||!Array.isArray(d.slots)||d.slots.length<d.gridSize**2||d.slots.length>3600||d.slots.length%(d.gridSize**2))throw Error();data=d;$('publicBinder').hidden=false;$('publicBinderName').textContent=d.name||'Fichário';$('publicBinderOwner').textContent=(d.ownerName||'Colecionador')+' · '+d.gridSize+'×'+d.gridSize+' · '+d.slots.filter(Boolean).length+' cartas';const a=$('publicBackProfile');a.hidden=!tokenPattern.test(d.profileToken||'');if(!a.hidden)a.href='#p='+d.profileToken;else a.removeAttribute('href');const summary=$('publicPriceSummary');summary.hidden=!d.showPrices;summary.textContent='';if(d.showPrices){const counts={BRL:0,USD:0};let unknown=0;for(const c of d.slots.filter(Boolean)){if(price(c))counts[c.currency]+=c.price;else unknown++;}summary.textContent=`Subtotal de referência: ${new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(counts.BRL)}${counts.USD?' + '+new Intl.NumberFormat('pt-BR',{style:'currency',currency:'USD'}).format(counts.USD):''}${unknown?' · '+unknown+' sem preço':''}. Sem conversão de câmbio.`;}render();}}
async function load(){const g=++generation;controller?.abort();controller=new AbortController();const localController=controller,signal=localController.signal;loading=false;clear();page=0;$('publicStatus').textContent='Consultando compartilhamento…';const parsed=parseShareHash(location.hash);if(!parsed){$('publicStatus').textContent='Link inválido ou indisponível.';return;}loading=true;const timeout=setTimeout(()=>localController.abort(),15000);try{const cfg=await fetch('/api/auth-config',{cache:'no-store',credentials:'omit',signal,referrerPolicy:'no-referrer'});if(!cfg.ok)throw Error();const {url,key}=await cfg.json();if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))throw Error();const r=await fetch(url+'/rest/v1/rpc/cardfolio_sharing_read_v10',{method:'POST',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal,headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_kind:parsed.kind,p_token:parsed.token})});if(!r.ok)throw Error();const d=await r.json();if(g!==generation)return;show(d);$('publicStatus').textContent='Visualização atualizada · somente leitura';}catch{if(g===generation){clear();$('publicStatus').textContent='Link indisponível, revogado ou serviço temporariamente indisponível.';}}finally{clearTimeout(timeout);if(g===generation)loading=false;}}
if(typeof document!=='undefined'&&$('publicBook')){mode=matchMedia('(max-width: 600px)').matches?1:2;$('publicView').value=mode;$('publicView').onchange=()=>{mode=Number($('publicView').value);render();};$('publicPrev').onclick=()=>{page-=mode;render();};$('publicNext').onclick=()=>{page+=mode;render();};$('publicJump').onchange=()=>{const v=Number($('publicJump').value);if(Number.isInteger(v))page=Math.max(0,v-1);render();};$('publicSearch').oninput=search;$('publicDetailClose').onclick=()=>$('publicDetail').close();$('publicDetailImage').onerror=()=>$('publicDetailImage').hidden=true;$('publicRefresh').onclick=()=>void load();window.addEventListener('hashchange',()=>void load());window.addEventListener('pageshow',e=>{if(e.persisted)void load();});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!loading)void load();});void load();}
