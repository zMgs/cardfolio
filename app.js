// Cardfolio — MVP estático. Nenhuma conta, chave ou serviço próprio são necessários.
const STORAGE_KEY = 'cardfolio-library-v1';
const MAX_SLOTS = 3600;
function gridSize(b){return [1,2,3,4].includes(b?.gridSize)?b.gridSize:3;}
function perPage(b){return gridSize(b)**2;}
let viewPages=2;
try{if(localStorage.getItem('cardfolio-view-pages')==='1')viewPages=1;}catch{}
function perSpread(b){return perPage(b)*viewPages;}
function spreadCount(b){return Math.ceil(b.slots.length/perSpread(b));}
function resizeSlots(b,n){const size=n*n,slots=b.slots.slice();let last=slots.length;while(last>0&&!slots[last-1])last--;const pages=Math.max(1,Math.min(Math.floor(MAX_SLOTS/size),b.slots.length/perPage(b)),Math.ceil(last/size));const length=pages*size;if(length>MAX_SLOTS)throw Error('Limite de espaços atingido.');slots.length=Math.min(length,slots.length);while(slots.length<length)slots.push(null);return slots;}
function removeEmptyPage(b,page){const size=perPage(b),start=(page-1)*size;if(!Number.isInteger(page)||page<1||start>=b.slots.length||b.slots.length<=size||b.slots.slice(start,start+size).some(Boolean))return null;return [...b.slots.slice(0,start),...b.slots.slice(start+size)];}
const COLORS = {
  violet: { label: 'Ametista', cover: '#6750bf', dark: '#30245d', tone: '#8e78e6' },
  emerald: { label: 'Esmeralda', cover: '#276d65', dark: '#16443e', tone: '#5aa996' },
  cobalt: { label: 'Safira', cover: '#305c9f', dark: '#1c355e', tone: '#5a91d7' },
  rose: { label: 'Rubi', cover: '#9d3c69', dark: '#5d2442', tone: '#cf6f95' },
  amber: { label: 'Âmbar', cover: '#9c6831', dark: '#55371b', tone: '#ce9852' },
  slate: { label: 'Ônix', cover: '#525b70', dark: '#292f40', tone: '#8d99b4' },
};
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  upload: '<path d="M12 16V3m0 0L7 8m5-5 5 5M4 17v4h16v-4"/>',
  download: '<path d="M12 3v13m0 0 5-5m-5 5-5-5M4 17v4h16v-4"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5Zm-9 10 9 5 9-5M3 17l9 5 9-5"/>',
  'book-open': '<path d="M12 7a7 7 0 0 0-9-2v14a7 7 0 0 1 9 2m0-14a7 7 0 0 1 9-2v14a7 7 0 0 0-9 2m0-14v14"/>',
  dollar: '<path d="M12 2v20M17 6c-1.2-1.4-3-2-5-2-3.2 0-5 1.6-5 4 0 5 10 2 10 8 0 2.5-2 4-5 4-2.3 0-4.2-.7-5.5-2"/>',
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="9" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16" cy="9" r="1"/><path d="M14 20c-2-2-1-4 1-4 3 0 5-1 6-3"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  pencil: '<path d="M12 20H4v-8L15 1l8 8-11 11ZM13 3l8 8M4 20l6-2"/>',
  'file-plus': '<path d="M13 2H5a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V10Z"/><path d="M13 2v8h8M12 13v6m-3-3h6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  sparkles: '<path d="m12 3 1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3ZM5 19l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z"/>',
  'mouse-pointer': '<path d="m3 2 17 10-7 1-3 8-7-19Z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  'external-link': '<path d="M14 3h7v7M21 3l-10 10M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6"/>',
  'refresh-cw': '<path d="M20 11a8 8 0 0 0-14-5L3 9m0-6v6h6M4 13a8 8 0 0 0 14 5l3-3m0 6v-6h-6"/>',
};
function svg(name) { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.sparkles}</svg>`; }
// Local rendering diagnostics. Never expose image URLs, signed tokens or account identifiers.
async function recoverRenderedArt(img){if(!img?.isConnected||img.dataset.artLookup==='1'||!img.dataset.artIdentity)return false;img.dataset.artLookup='1';let i;try{i=JSON.parse(img.dataset.artIdentity);}catch{return false;}detailArtStatus(img,'Buscando a mesma impressão em outro catálogo…');const urls=await globalThis.CardfolioArt?.lookup(i)||[];if(!img.isConnected||!urls.length)return false;const next=urls.filter(v=>v!==img.getAttribute('src'));if(!next.length)return false;img.dataset.artNext=JSON.stringify(next.slice(1));img.dataset.artRecovered='1';img.style.display='';img.nextElementSibling?.classList.add('is-hidden');img.src=next[0];return true;}
function hydrateMissingArt(scope){for(const img of scope?.querySelectorAll('img[data-art-identity]:not([src])')||[]){void recoverRenderedArt(img).then(ok=>{if(!ok)detailArtStatus(img,'Nenhuma imagem alternativa confirmada.');});}}
function detailArtStatus(img,message){if(img?.isConnected&&img.closest?.('#detailsContent .details-art')){const status=$('detailArtStatus');if(status)status.textContent=message;}}
document.addEventListener('load',e=>{const img=e.target;if(img?.tagName==='IMG'&&img.naturalWidth>0)detailArtStatus(img,img.dataset.artRecovered==='1'?'Alternativa carregada. Confira idioma e acabamento visual.':'Imagem carregada.');},true);
// CSP-compatible image fallback; only handle images inside a card rendering.
document.addEventListener('error',e=>{const img=e.target;if(img?.tagName==='IMG'&&img.nextElementSibling?.classList.contains('card-fallback')){let next=[];try{next=JSON.parse(img.dataset.artNext||'[]');}catch{}if(Array.isArray(next)&&next.length){const url=safeUrl(next.shift());img.dataset.artNext=JSON.stringify(next);if(url){img.dataset.artRecovered='1';detailArtStatus(img,'Tentando outra fonte compatível…');img.src=url;return;}}img.style.display='none';img.nextElementSibling.classList.remove('is-hidden');void recoverRenderedArt(img).then(ok=>{if(!ok)detailArtStatus(img,'Falha de carregamento. Nenhuma alternativa respondeu; tente reabrir a ficha mais tarde.');});}},true);
function iconize(scope=document) { scope.querySelectorAll('[data-icon]').forEach(node=>{ node.innerHTML=svg(node.dataset.icon); }); }
function esc(value='') { return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
function safeUrl(value='') { const s=String(value || '').trim(); return /^https:\/\/[^\s<>"']+$/i.test(s) || (s.length<=180000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s)) ? s : ''; }
// Private references survive temporary image outages, but are never treated as display URLs.
function privateArt(v,kind){return typeof v==='string'&&/^cf-image:v1:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(cards|covers)\/[a-f0-9]{64}(-[1-9][0-9]*)?\.jpg$/.test(v)&&v.split('/')[1]===kind?v:'';}
function cardImage(v){return privateArt(v,'cards')||safeUrl(v);}
function uid() { return (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`); }
const currency = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
let fx=0,fxDate="",fxUpdated=0,fxBusy=false;
try{const n=Number(localStorage.getItem("cardfolio-fx"));if(Number.isFinite(n)&&n>0)fx=n;fxDate=localStorage.getItem("cardfolio-fx-date")||"";fxUpdated=Number(localStorage.getItem("cardfolio-fx-updated"))||0;}catch{}
function showFx(){const el=$("fxStatus");if(!el)return;el.textContent=fx?`Câmbio USD → BRL: ${currency.format(fx)} · ${fxDate||"última taxa salva (data desconhecida)"}${fxUpdated&&Date.now()-fxUpdated<21600000?"":" · última taxa disponível"}`:"Câmbio indisponível; referências em USD sem conversão.";}
async function refreshFx(){if(fxBusy||typeof fetch!=="function")return;showFx();if(fxUpdated&&fx&&Date.now()-fxUpdated<21600000)return;fxBusy=true;try{const r=await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL",{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error("Câmbio indisponível");const d=await r.json(),n=Number(d.rates?.BRL);if(!Number.isFinite(n)||n<=0||!/^\d{4}-\d{2}-\d{2}$/.test(d.date))throw Error("Taxa inválida");fx=n;fxDate=d.date;fxUpdated=Date.now();try{localStorage.setItem("cardfolio-fx",String(fx));localStorage.setItem("cardfolio-fx-date",fxDate);localStorage.setItem("cardfolio-fx-updated",String(fxUpdated));}catch{}if(!animating){render();if($("collectionDialog").open)collectionRender();}}catch{}finally{fxBusy=false;showFx();}}
function mypNumber(v){return v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;}
function mypClean(v){return v&&Number.isSafeInteger(Number(v.id))&&Number(v.id)>0?{id:Number(v.id),min:mypNumber(v.min),avg:mypNumber(v.avg),checkedAt:String(v.checkedAt||'').slice(0,40),...(Number.isSafeInteger(Number(v.tcgProductId))&&Number(v.tcgProductId)>0&&Number(v.tcgProductId)<=9999999999?{tcgProductId:Number(v.tcgProductId)}:{}),...(typeof v.printing==='string'&&v.printing.trim()?{printing:v.printing.trim().slice(0,100)}:{})}:null;}
function brl(c){return c.priceBrl!=null?c.priceBrl:c.myp?.min!=null?c.myp.min:c.priceUsd!=null&&fx?c.priceUsd*fx:null;}
const mypCredit='<a href="https://mypcards.com" target="_blank" rel="noopener noreferrer">Dados: MYP Cards</a>';
function mypId(input){const value=String(input??'').trim();if(/^\d+$/.test(value))return mypClean({id:value})?.id??null;try{const u=new URL(value);if(u.protocol!=='https:'||!['mypcards.com','www.mypcards.com'].includes(u.hostname)||u.username||u.password||u.port)return null;const match=u.pathname.match(/^\/magic\/produto\/(\d+)(?:\/[^/]+)?\/?$/);return match?mypClean({id:match[1]})?.id??null:null;}catch{return null;}}
function mypPanel(c){if(c.demo||c.game!=='Magic: The Gathering')return '';const m=c.myp;return `<section class="detail-field" style="margin:12px 0"><strong>Mercado brasileiro</strong><p>${m?`ID ${m.id} · ${m.min!=null?'Cotação API: '+esc(price(m.min)):'Vínculo salvo — cotação visual pelo widget'}`:'Nenhuma impressão vinculada.'}</p><small>O widget é apenas informativo. O valor do fichário usa preço manual, cotação API ou referência internacional, nessa ordem.</small><p>${mypCredit}</p>${m?`<div id="mypWidget"></div><p><a href="https://mypcards.com/magic/produto/${m.id}" target="_blank" rel="noopener noreferrer">Ver impressão no marketplace</a></p>`:''}<div style="display:flex;flex-wrap:wrap;gap:6px"><button class="button button-ghost" id="mypLookup">Consultar API</button><button class="button button-ghost" id="mypManual">${m?'Editar vínculo':'Vincular ID ou URL'}</button>${m?`<button class="button button-ghost" id="mypClear">Desvincular</button><button class="button button-ghost" id="mypShowWidget">Abrir widget (opcional)</button>`:''}</div><p><a href="https://mypcards.com" target="_blank" rel="noopener noreferrer">Pesquisar no MYP Cards</a></p><div id="mypResults" aria-live="polite"></div></section>`;}
function mypManual(){if(denyWrite())return;const c=activeBinder().slots[activeDetailSlot];if(!c)return;const input=prompt('Cole o ID ou a URL HTTPS do produto Magic no MYP Cards.',c.myp?String(c.myp.id):'');if(input===null)return;const id=mypId(input);if(!id){alert('ID ou URL de produto Magic inválido.');return;}if(!confirm(`Confirme no marketplace se o ID ${id} corresponde a ${c.name} — ${c.setName} — nº ${c.collectorNumber}. O vínculo é manual e não altera o preço. Continuar?`))return;const old=c.myp;c.myp=old?.id===id?old:mypClean({id,min:null,avg:null,checkedAt:''});if(!persist()){c.myp=old;return;}render();renderDetails();}
let mypBusy=false;
async function mypLookup(){if(denyWrite()||mypBusy)return;const c=activeBinder().slots[activeDetailSlot], out=$('mypResults');if(!c||!out)return;mypBusy=true;out.textContent='Consultando…';try{const r=await fetch('/api/mypcards?q='+encodeURIComponent(c.name),{signal:AbortSignal.timeout(10000)});const d=await r.json();if(!r.ok)throw Error(d.error||'Consulta indisponível');if(!Array.isArray(d.cards))throw Error('Resposta inválida');if(activeBinder().slots[activeDetailSlot]!==c||!$('detailsDialog').open)return;out.textContent='Confirme a impressão correta (edição e número).';for(const item of d.cards){const m=mypClean({id:item.internal_code,min:item.min_price,avg:item.avg_price,checkedAt:d.checkedAt});if(!m)continue;const b=document.createElement('button');b.className='button button-ghost';b.style.display='block';b.textContent=[item.name_en||item.name_pt,item.edition_en||item.edition_pt,item.edition_code,item.card_code,price(m.min)].filter(Boolean).join(' · ');b.onclick=()=>{if(denyWrite()||activeBinder().slots[activeDetailSlot]!==c)return;if(!window.confirm('Vincular esta impressão? A cotação não distingue conservação, idioma ou foil.'))return;const old=c.myp;c.myp=m;if(!persist()){c.myp=old;return;}render();renderDetails();};out.appendChild(b);if(Array.isArray(item.prices)){const details=document.createElement('small');details.style.display='block';details.textContent=item.prices.map(p=>[p.language,p.printing,price(mypNumber(p.min_price))].filter(Boolean).join(' · ')).join(' | ');out.appendChild(details);}}if(!d.cards.length)out.textContent='Nenhuma carta encontrada.';}catch(e){out.textContent='Consulta automática indisponível. O widget e o vínculo manual continuam disponíveis. '+(e.message.includes('HTTP')?e.message:'Tente novamente mais tarde.');}finally{mypBusy=false;}}
const MYP_WIDGET_ORIGIN = 'https://cardfolio-myp-widget.vercel.app';
// The isolated widget may report only its layout height; never accept navigation or data commands.
window.addEventListener('message',event=>{
 const frame=$('mypWidget')?.firstElementChild;
 if(!frame||frame.tagName!=='IFRAME'||!frame.contentWindow||event.source!==frame.contentWindow||event.origin!==MYP_WIDGET_ORIGIN)return;
 const data=event.data;
 if(!data||data.type!=='cardfolio:myp-widget-height'||!Number.isSafeInteger(data.height)||data.height<1||data.height>2000)return;
 frame.style.height=Math.max(48,Math.min(480,data.height))+'px';
});
function mypWidget(c){
 const host=$('mypWidget');if(!host||!c?.myp)return;
 const id=c.myp.id;if(!Number.isSafeInteger(id)||id<=0)return;
 // Never allow scripts + same-origin on the authenticated application's own origin.
 const url=new URL('/',MYP_WIDGET_ORIGIN);
 if(url.protocol!=='https:'||url.origin===location.origin){host.textContent='Origem do widget inválida. Use o link do marketplace.';return;}
 url.searchParams.set('id',String(id));url.searchParams.set('v','1.2');
 const frame=document.createElement('iframe');
 frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
 frame.referrerPolicy='no-referrer';frame.title='Cotação oficial MYP Cards (origem independente)';
 frame.src=url.href;frame.style.cssText='width:100%;height:170px;border:0;display:block;margin:0 auto;';
 const help=document.createElement('small');help.textContent='Se a cotação não carregar, use Recarregar widget ou o link do marketplace abaixo.';
 host.replaceChildren(frame,help);
}

function price(v) { return Number.isFinite(Number(v)) && v!=='' && v!=null ? currency.format(Number(v)) : 'Não informado'; }
function blankSlots(n=36) { return Array(n).fill(null); }
function demoCard(name,rarity,gradient) { return {id:uid(),name,game:'Magic: The Gathering',setName:'Carta ilustrativa · Demonstração',collectorNumber:'—',rarity,priceUsd:null,imageSmall:'',imageLarge:'',imageBack:'',language:'Inglês',condition:'Não informada',foil:false,demo:true,gradient}; }
function starterState() {
  const demo=blankSlots();
  const samples=[['Sol Ring','Incomum','#9b7834'],['Lightning Bolt','Comum','#aa4940'],['Counterspell','Comum','#3d6baf'],['Swords to Plowshares','Incomum','#bfa26f'],['Arcane Signet','Incomum','#7366bc'],['Command Tower','Comum','#4b907d'],['Dark Ritual','Comum','#474e6e'],['Birds of Paradise','Rara','#658d43'],['Llanowar Elves','Comum','#558f66'],['Cultivate','Comum','#777d33'],['Path to Exile','Incomum','#b19c7b']];
  [0,1,2,3,4,5,6,7,8,10,13].forEach((slot,index)=>{demo[slot]=demoCard(...samples[index]);});
  return {version:2,activeBinderId:'binder-demo',binders:[
    {id:'binder-demo',name:'Fichário de exemplo',color:'violet',gridSize:3,slots:demo},
    {id:'binder-main',name:'Minha coleção',color:'emerald',gridSize:3,slots:blankSlots()}
  ]};
}
function digimonBaseImage(number){const code=String(number||'').trim().toUpperCase();return /^(?:BT|EX|ST|RB|LM|P)[0-9]*-[0-9]{2,4}$/.test(code)?'https://world.digimoncard.com/images/cardlist/card/'+code+'.png':'';}
function digimonImage(raw){return safeUrl(raw.imageLarge)||safeUrl(raw.imageSmall)||digimonBaseImage(raw.collectorNumber);}
function cleanCard(raw) {
  if(!raw || typeof raw!=='object' || !raw.name) return null;
  return {id:String(raw.id||uid()).slice(0,100),name:String(raw.name).slice(0,120),game:String(raw.game||'Outro TCG').slice(0,60),setName:String(raw.setName||'Não informada').slice(0,110),setCode:String(raw.setCode||'').slice(0,20),collectorNumber:String(raw.collectorNumber||'—').slice(0,40),rarity:String(raw.rarity||'Não informada').slice(0,50),myp:mypClean(raw.myp),acquisitionBrl:mypNumber(raw.acquisitionBrl),priceBrl:raw.priceBrl!=null&&raw.priceBrl!==''&&Number.isFinite(Number(raw.priceBrl))&&Number(raw.priceBrl)>=0?Number(raw.priceBrl):null,priceUsd:raw.priceUsd===null || raw.priceUsd==='' || raw.priceUsd===undefined?null:(Number.isFinite(Number(raw.priceUsd))&&Number(raw.priceUsd)>=0?Number(raw.priceUsd):null),imageSmall:cardImage(raw.imageSmall)||(raw.game==='Digimon'?digimonImage(raw):''),imageLarge:cardImage(raw.imageLarge)||(raw.game==='Digimon'?digimonImage(raw):''),originalArt:raw.originalArt?{small:cardImage(raw.originalArt.small),large:cardImage(raw.originalArt.large)}:null,imageBack:cardImage(raw.imageBack),scryfallUrl:safeUrl(raw.scryfallUrl),language:String(raw.language||'Inglês').slice(0,35),condition:String(raw.condition||'Não informada').slice(0,40),foil:!!raw.foil,demo:!!raw.demo&&mypNumber(raw.acquisitionBrl)==null&&mypNumber(raw.priceBrl)==null,gradient:/^#[0-9a-fA-F]{6}$/.test(String(raw.gradient))?raw.gradient:'#6251a0',recordedAt:String(raw.recordedAt||'').slice(0,40)};
}
function cleanLibrary(raw) {
  if(!raw || !Array.isArray(raw.binders) || raw.binders.length<1 || raw.binders.length>50) throw Error('O backup precisa ter entre 1 e 50 fichários.');
  if(raw.version!==undefined&&![1,2].includes(raw.version))throw Error('Formato de backup não suportado.');
  const binders=raw.binders.map((b,index)=>{
    if(!Array.isArray(b.slots) || b.slots.length>3600) throw Error('Há um fichário com dados inválidos ou muitas páginas.');
    const slots=b.slots.map(c=>c ? cleanCard(c):null);
    const n=raw.version===2?gridSize(b):3, size=n*n, unit=raw.version===2?size:18;
    while(slots.length<unit || slots.length%unit!==0) slots.push(null);
    if(slots.length>MAX_SLOTS)throw Error('Fichário excede o limite.');
    return {id:String(b.id||uid()).slice(0,80),name:String(b.name||`Fichário ${index+1}`).slice(0,50),gridSize:n,color:COLORS[b.color]?b.color:'violet',customColor:hex(b.customColor),coverImage:privateArt(b.coverImage,'covers')||coverImage(b.coverImage),slots};
  });
  return {version:2,activeBinderId:binders.some(b=>b.id===raw.activeBinderId)?raw.activeBinderId:binders[0].id,binders};
}
function loadState() { try { const saved=localStorage.getItem(STORAGE_KEY); return saved?cleanLibrary(JSON.parse(saved)):starterState(); } catch(e) { console.warn('Backup local indisponível:',e); return starterState(); } }
let state=loadState();
let cloudWriter=null;
let accountReadOnly=false;
function denyWrite(){if(!accountReadOnly)return false;toast('Coleção somente para leitura. Cancele a solicitação de exclusão para editar.','error');return true;}
let spreadIndex=0;
let animating=false;
let targetSlot=null;
let activeDetailSlot=null;
let detailBack=false;
let binderMode='create';
let pendingBinderColor='violet';
let searchResults=[];
let searchTimer=null;
let lastSearchTime=0;
let searchAbort=null;
const $=id=>document.getElementById(id);
function activeBinder() { return state.binders.find(b=>b.id===state.activeBinderId)||state.binders[0]; }
function persist(){ if(accountReadOnly)return false; if(cloudWriter)return cloudWriter(JSON.parse(JSON.stringify(state))); try {localStorage.setItem(STORAGE_KEY,JSON.stringify(state));return true;} catch(e){ toast('Armazenamento cheio. Exporte um backup JSON.','error');return false;} }
function toast(message,type='success') { const n=document.createElement('div'); n.className=`toast ${type==='error'?'error':''}`; n.innerHTML=`${svg(type==='error'?'x':'check')}<span>${esc(message)}</span>`; $('toastStack').appendChild(n); setTimeout(()=>n.remove(),3500); }
function hex(v){return /^#[0-9a-f]{6}$/i.test(v||'')?v:'';}
function coverImage(v){return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v||'')&&v.length<500000?v:'';}
function styleVars(color,b={}){const c=COLORS[color]||COLORS.violet;return `--cover:${hex(b.customColor)||c.cover};--cover-dark:${b.customColor?'color-mix(in srgb, '+hex(b.customColor)+' 55%, black)':c.dark};--cover-image:${coverImage(b.coverImage)?'url('+b.coverImage+')':'none'}`;}
function countCards(binder){return binder.slots.filter(Boolean).length;}
function displayArt(card,small=false){return [...new Set((globalThis.CardfolioArt?.display(card,small)||[small?card?.imageSmall:card?.imageLarge,small?card?.imageLarge:card?.imageSmall]).map(safeUrl).filter(Boolean))];}
function initialDetailArtStatus(card,urls,back){
 if(urls.length)return 'Carregando imagem…';
 if(!back&&globalThis.CardfolioArt?.identity(card))return 'Buscando imagem da impressão…';
 const stored=back?[card.imageBack]:[card.imageLarge,card.imageSmall];
 if(stored.some(v=>privateArt(v,'cards')))return 'Imagem privada ainda indisponível nesta sessão.';
 if(!back&&card.myp&&/altered art|alternate art|oversize|jumbo|signature|staff/i.test(card.myp.printing||''))return 'Arte especial sem imagem confirmada.';
 if(!back&&card.game==='Pokémon'&&card.language==='Japonês'&&card.myp){const warning=mypIdentityWarning({edition_code:card.setCode,card_code:card.collectorNumber},'pokemon','Japanese');if(warning)return warning;}
 return 'Nenhuma imagem disponível no cadastro.';
}
function artIdentityAttr(card){const i=globalThis.CardfolioArt?.identity(card);return i?' data-art-identity="'+esc(JSON.stringify(i))+'"':'';}
function artNext(urls){return urls.length>1?' data-art-next="'+esc(JSON.stringify(urls.slice(1)))+'"':'';}
function renderSlot(card,index) {
  const number=String(index+1).padStart(3,'0'),urls=displayArt(card,true),art=urls[0]||'';
  const inner=card?`<div class="card-mini">${art||artIdentityAttr(card)?`<img${art?` src="${esc(art)}"`:' style="display:none"'}${artNext(urls)}${artIdentityAttr(card)} alt="${esc(card.name)}" draggable="false" loading="lazy">`:''}<div class="card-fallback ${art?'is-hidden':''}" style="--card-tone:${esc(card.gradient||'#6d55a5')}"><span class="fallback-title">${esc(card.name)}</span><span class="fallback-bottom">${esc(card.demo?'Demonstração':card.game)}</span></div>${card.foil?'<span class="foil-shine"></span>':''}</div>`:`<span class="empty-pocket"><span class="empty-plus">${svg('plus')}</span><span>Adicionar</span></span>`;
  return `<button class="pocket-slot ${card?'is-filled':''}" data-slot="${index}" ${card?'draggable="true"':''} aria-label="${card?`Ver detalhes: ${esc(card.name)}`:`Adicionar carta ao espaço ${number}`}" title="${card?esc(card.name):'Adicionar carta'}">${inner}<span class="pocket-label">${number}</span></button>`;
}
function pageHtml(firstSlot){const b=activeBinder();return Array.from({length:Math.min(perPage(b),Math.max(0,b.slots.length-firstSlot))},(_,i)=>renderSlot(b.slots[firstSlot+i],firstSlot+i)).join('');}
function renderPages(){const b=activeBinder(),first=spreadIndex*perSpread(b),stage=$('bookPerspective');stage.classList.toggle('single-page',viewPages===1);stage.style.setProperty('--grid-size',gridSize(b));$('leftSlots').innerHTML=pageHtml(first);$('rightSlots').innerHTML=viewPages===2?pageHtml(first+perPage(b)):'';hydrateMissingArt($('leftSlots'));hydrateMissingArt($('rightSlots'));}
function changeView(n){if(animating||![1,2].includes(n)||n===viewPages)return;const first=spreadIndex*perSpread(activeBinder());viewPages=n;spreadIndex=Math.floor(first/perSpread(activeBinder()));try{localStorage.setItem('cardfolio-view-pages',String(n));}catch{}hidePreview();render();}
let focusBinder=false;
function toggleFocus(){if(animating)return;focusBinder=!focusBinder;$('binderSection').classList.toggle('binder-focused',focusBinder);document.body.classList.toggle('binder-focus-body',focusBinder);$('focusBinder').textContent=focusBinder?'Sair da tela cheia':'Tela cheia';$('focusBinder').setAttribute('aria-pressed',String(focusBinder));hidePreview();}
function binderSearch(){const b=activeBinder(),q=collectionNorm($('binderQuery').value).trim(),out=$('binderSearchResults');if(!q){out.hidden=true;out.innerHTML='';return;}const hits=b.slots.flatMap((c,i)=>c&&q.split(/\s+/).every(t=>collectionNorm([c.name,c.setName,c.setCode,c.game,c.collectorNumber,c.rarity,c.language,c.condition].join(' ')).includes(t))?[{c,i}]:[]);out.hidden=false;out.innerHTML=`<div class="binder-search-count">${hits.length} resultado(s)${hits.length>100?' · primeiros 100':''}</div>`+hits.slice(0,100).map(({c,i})=>`<button type="button" data-binder-hit="${i}"><strong>${esc(c.name)}</strong><small>${esc(c.setName)} · ${esc(c.collectorNumber)} · Página ${Math.floor(i/perPage(b))+1} · Espaço ${i%perPage(b)+1}</small></button>`).join('');}
function jumpBinderHit(i){if(animating||!activeBinder().slots[i])return;spreadIndex=Math.floor(i/perSpread(activeBinder()));$('binderQuery').value='';$('binderSearchResults').hidden=true;render();chooseSlot(i);}
function pageRange(i,b){const a=i*viewPages+1,z=Math.min(a+viewPages-1,b.slots.length/perPage(b));return a===z?String(a):`${a}–${z}`;}

function renderShelf(){
  $('binderCount').textContent=String(state.binders.length);
  $('binderList').innerHTML=state.binders.map(b=>`<div class="shelf-row"><button class="shelf-item ${b.id===state.activeBinderId?'active':''}" data-binder="${esc(b.id)}" aria-pressed="${b.id===state.activeBinderId}"><span class="shelf-cover" style="${styleVars(b.color,b)}"></span><span class="shelf-info"><strong>${esc(b.name)}</strong><small>${countCards(b)} carta${countCards(b)!==1?'s':''} · ${b.slots.length/perPage(b)} pág.</small></span><span class="shelf-arrow">${svg('chevron-right')}</span></button><button class="shelf-delete" data-delete-binder="${esc(b.id)}" title="Excluir fichário" aria-label="Excluir ${esc(b.name)}">${svg('trash')}</button></div>`).join('');
}
function renderPicker(containerId,current,onClick='set-color'){
  $(containerId).innerHTML=Object.entries(COLORS).map(([key,c])=>`<button type="button" class="color-swatch ${current===key?'selected':''}" style="--cover:${c.cover}" data-${onClick}="${key}" title="${esc(c.label)}" aria-label="${esc(c.label)}" aria-pressed="${current===key}">${current===key?svg('check'):''}</button>`).join('');
}
function render(){
  const b=activeBinder();
  if(!b) return;
  spreadIndex=Math.max(0,Math.min(spreadIndex,spreadCount(b)-1));
  $('activeBinderName').textContent=b.name;
  $('activeBinderSubtitle').textContent=(b.id==='binder-demo'?'Cartas ilustrativas':'Sua coleção de cartas')+` · ${gridSize(b)}×${gridSize(b)}`;
  $('metricCards').innerHTML=`${countCards(b)} <small>cartas</small>`;
  $('metricPages').innerHTML=`${b.slots.length/perPage(b)} <small>páginas</small>`;
  const total=b.slots.filter(c=>c && !c.demo && brl(c)!=null).reduce((acc,c)=>acc+brl(c),0);
  const missing=b.slots.filter(c=>c&&!c.demo&&brl(c)==null).length;$('metricValue').textContent=currency.format(total);$('metricUnknown').hidden=!missing;$('metricUnknown').textContent=missing?`${missing} carta(s) sem preço · subtotal conhecido`:'';$('mypMetricCredit').innerHTML=b.slots.some(c=>c?.myp?.min!=null&&c.priceBrl==null)?mypCredit:'';
  $('binderBook').style.cssText=styleVars(b.color,b);
  $('spreadLabel').textContent=`PÁGINA${viewPages===2?'S':''} ${pageRange(spreadIndex,b)}`;
  $('pageCaption').textContent=`Página(s) ${pageRange(spreadIndex,b)} de ${b.slots.length/perPage(b)}`;
  $('viewPages').value=String(viewPages);
  $('scenePrev').disabled=spreadIndex===0;$('sceneNext').disabled=spreadIndex+1>=spreadCount(b);
  $('addPagesButton').title=`Adicionar ${viewPages===1?'uma página':'duas páginas'}`;$('addPagesButton').setAttribute('aria-label',$('addPagesButton').title);
  $('pageDots').innerHTML=Array.from({length:Math.min(spreadCount(b),101)},(_,j)=>Math.max(0,Math.min(spreadIndex-50,spreadCount(b)-101))+j).map(i=>`<button class="page-dot ${i===spreadIndex?'active':''}" data-jump="${i}" aria-label="Ver página(s) ${pageRange(i,b)}" title="Página(s) ${pageRange(i,b)}"></button>`).join('');
  const first=spreadIndex*viewPages+1,max=b.slots.length/perPage(b),chosen=Number($('pageJump').value);$('pageJump').max=String(max);if(!Number.isInteger(chosen)||chosen<first||chosen>Math.min(max,first+viewPages-1))$('pageJump').value=String(first);$('pageMinus').disabled=spreadIndex===0;$('pagePlus').disabled=spreadIndex+1>=spreadCount(b);$('pageMinus').setAttribute('aria-label',viewPages===2?'Voltar duas páginas':'Voltar uma página');$('pagePlus').setAttribute('aria-label',viewPages===2?'Avançar duas páginas':'Avançar uma página');
  if(!$('binderSearchResults').hidden)binderSearch();
  renderPages();renderShelf();renderPicker('colorPicker',b.customColor?'':b.color);$('customColor').value=b.customColor||COLORS[b.color].cover;$('customSwatch').classList.toggle('selected',!!b.customColor);$('customSwatch').style.setProperty('--picked-color',b.customColor||'');$('coverStatus').textContent=b.coverImage?'Capa personalizada ativa':'Nenhuma capa personalizada';showFx();
}
function deleteBinder(id){if(denyWrite()||animating)return;const b=state.binders.find(x=>x.id===id);if(!b)return;if(!window.confirm(`Excluir "${b.name}" e suas ${countCards(b)} cartas? Exporte um backup antes se necessário.`))return;state.binders=state.binders.filter(x=>x.id!==id);if(!state.binders.length)state.binders.push({id:uid(),name:'Minha coleção',color:'violet',gridSize:3,slots:blankSlots()});if(state.activeBinderId===id){state.activeBinderId=state.binders[0].id;spreadIndex=0;}persist();closeModal('binderDialog');render();toast('Fichário excluído.');}
function chooseBinder(id){if(animating) return;if(!state.binders.some(b=>b.id===id))return;state.activeBinderId=id;spreadIndex=0;if(!accountReadOnly)persist();hidePreview();render();}
function turn(delta){if(!animating)physicalTurn(delta);}
function addPages(){if(denyWrite()||animating)return;const b=activeBinder(),old=b.slots;const amount=perSpread(b);if(old.length+amount>MAX_SLOTS){toast('Limite de espaços atingido.','error');return;}b.slots=[...old,...blankSlots(amount)];if(!persist()){b.slots=old;return;}render();toast('Página(s) adicionada(s).');}
function deletePage(page){if(denyWrite()||animating)return false;const b=activeBinder(),next=removeEmptyPage(b,page);if(!next){toast('Só é possível remover páginas vazias, mantendo pelo menos uma página.','error');return false;}if(!window.confirm(`Remover página ${page}? As páginas seguintes serão renumeradas. Nenhuma carta será apagada.`))return false;const old=b.slots;b.slots=next;if(!persist()){b.slots=old;return false;}collectionUndo=null;render();toast('Página removida.');return true;}
function askDeletePage(){if(denyWrite()||animating)return;const b=activeBinder(),size=perPage(b),total=b.slots.length/size;let last=0;for(let i=total-1;i>=0;i--)if(!b.slots.slice(i*size,(i+1)*size).some(Boolean)){last=i+1;break;}if(!last||total===1){toast('Nenhuma página vazia pode ser removida.','error');return;}const input=window.prompt(`Qual página vazia remover? Informe o número de 1 a ${total}.`,String(last));if(input!==null)deletePage(Number(input));}
function showModal(id){hidePreview();$(id).showModal();}
function closeModal(id){const d=$(id);if(d.open)d.close();}
function chooseSlot(index){const b=activeBinder();if(animating || index<0||index>=b.slots.length)return;if(b.slots[index]){activeDetailSlot=index;detailBack=false;renderDetails();showModal('detailsDialog');}else openAdd(index);}
function openAdd(slot=null){if(denyWrite())return;resetMypCatalog();targetSlot=slot;switchTab('search');$('searchInput').value='';searchResults=[];$('searchResults').innerHTML=emptySearch('Encontre a edição certa','Digite o nome e pressione Enter ou Buscar na MYP Cards.');$('manualForm').reset();resetArt('manual');$('addTargetHint').textContent=slot===null?'A carta será colocada no próximo espaço livre.':`Adicionar no espaço ${String(slot+1).padStart(3,'0')}.`;showModal('addDialog');setTimeout(()=>$('searchInput').focus(),40);}
function switchTab(tab){const search=tab==='search';$('searchTab').classList.toggle('active',search);$('manualTab').classList.toggle('active',!search);$('searchTab').setAttribute('aria-selected',String(search));$('manualTab').setAttribute('aria-selected',String(!search));$('searchPanel').classList.toggle('is-hidden',!search);$('manualForm').classList.toggle('is-hidden',search);}
function emptySearch(title,desc){return `<div class="search-empty">${svg('sparkles')}<strong>${esc(title)}</strong><p>${esc(desc)}</p></div>`;}
function normalizeScryfall(card){
  const first=card.card_faces?.[0]?.image_uris||{};
  const second=card.card_faces?.[1]?.image_uris||{};
  const images=card.image_uris||first;
  return cleanCard({id:uid(),name:card.name,game:'Magic: The Gathering',setName:card.set_name,setCode:card.set,collectorNumber:card.collector_number,rarity:({common:'Comum',uncommon:'Incomum',rare:'Rara',mythic:'Mítica',special:'Especial',bonus:'Bônus'})[card.rarity]||card.rarity,priceUsd:card.prices?.usd||null,imageSmall:images.small||images.normal,imageLarge:images.large||images.normal||images.small,imageBack:second.large||second.normal||'',scryfallUrl:card.scryfall_uri,language:catalogLanguage(card.lang),condition:'Não informada',foil:false,recordedAt:new Date().toISOString()});
}
function catalogLanguage(code){return ({pt:'Português',en:'Inglês',ja:'Japonês',es:'Espanhol',fr:'Francês',de:'Alemão',it:'Italiano',ko:'Coreano',zh:'Chinês',th:'Tailandês',id:'Indonésio',ru:'Russo',zhs:'Chinês simplificado',zht:'Chinês tradicional'})[code]||code||'Não informado';}
function filteredResults(rows,set,num,lang){const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();const language=c=>c.normalized?.language||catalogLanguage(c.lang);const wanted=lang==='unknown'?'Não informado':catalogLanguage(lang);return rows.map((c,i)=>({c,i})).filter(({c})=>(!set||norm(c.set_name+' '+(c.set||c.normalized?.setCode||'')).includes(norm(set)))&&(!num||norm(c.collector_number).includes(norm(num)))&&(!lang||language(c)===wanted)).sort((a,b)=>{const rank=c=>language(c)==='Português'?0:language(c)==='Inglês'?1:2;return rank(a.c)-rank(b.c);});}
let mypCatalogActive=false,mypCatalogPrevious=[],catalogMode='myp';
function resetMypCatalog(){mypCatalogActive=false;mypCatalogPrevious=[];catalogMode='myp';const b=$('mypCatalogSearch'),alt=$('conventionalCatalogSearch'),game=$('catalogGame').value;if(b){b.hidden=!Object.hasOwn(mypGames(),game);b.classList.toggle('is-hidden',b.hidden);b.textContent='Buscar na MYP Cards';b.disabled=false;}if(alt){alt.hidden=game==='weiss'||game==='other';alt.classList.toggle('is-hidden',alt.hidden);alt.disabled=false;}$('mypCatalogNote')&&($('mypCatalogNote').textContent='');const diag=$('mypArtDiagnostics');if(diag){diag.hidden=true;diag.textContent='';}}
// Supplemental art never changes the MYP product identity, language, finish or price.
function mypSupplementalArt(item,game,previous=[],language=''){
 const urls=[],set=mypNorm(item.edition_code),names=new Set([mypNorm(item.name_en),mypNorm(item.name_pt)].filter(Boolean));
 const m=String(item.card_code||'').trim().toLowerCase().match(/^pokemon_([a-z0-9-]+)_([a-z0-9-]+)\/([0-9]+)$/);
 if(game==='pokemon'&&m&&m[1]===set&&names.has('pikachu')&&((set==='mcd19'&&mypNumberKey(m[2])==='6'&&m[3]==='12')||(set==='mcd21'&&mypNumberKey(m[2])==='25'&&m[3]==='25')))urls.push('https://images.pokemontcg.io/'+set+'/'+mypNumberKey(m[2])+'_hires.png','https://images.pokemontcg.io/'+set+'/'+mypNumberKey(m[2])+'.png');
 if(game==='pokemon'&&language==='Japanese'){
  const seed=corpusSeed(item);
  if(seed)urls.push(corpusImage(seed,480),corpusImage(seed,960));
 }
 const mapped=mypGames()[game];if(!mapped)return urls;
 const editions=new Set([mypNorm(item.edition_en),mypNorm(item.edition_pt)].filter(Boolean));
 const matches=[];
 for(const entry of previous){
  const c=entry.normalized||((game==='magic'&&entry.set&&entry.collector_number)?{game:mapped[1],name:entry.name,setName:entry.set_name,setCode:entry.set,collectorNumber:entry.collector_number,imageLarge:entry.image_uris?.large||entry.card_faces?.[0]?.image_uris?.large,imageSmall:entry.image_uris?.small||entry.card_faces?.[0]?.image_uris?.small}:null);
  if(c?.game!==mapped[1]||!names.has(mypNorm(c.name))||!((set&&set===mypNorm(c.setCode))||editions.has(mypNorm(c.setName)))||!mypSameNumber(item.card_code,c.collectorNumber,set,game))continue;
  const images=[...new Set([c.imageLarge,c.imageSmall].map(safeSupplementalArt).filter(Boolean))];
  if(images.length)matches.push(images);
 }
 // Multiple different art identities for the same number may be alternate arts: never guess.
 if(matches.length&&matches.every(a=>a[0]===matches[0][0]))urls.push(...matches[0]);
 const id=Number(item.tcg_productId);
 if(Number.isSafeInteger(id)&&id>0&&id<=9999999999){
  urls.push('https://product-images.tcgplayer.com/fit-in/437x437/'+id+'.jpg','https://tcgplayer-cdn.tcgplayer.com/product/'+id+'_in_1000x1000.jpg');
 }
 return [...new Set(urls.filter(Boolean))];
}
function mypGames(){return {"magic":["magic","Magic: The Gathering"],"pokemon":["pokemon","Pokémon"],"onepiece":["onepiece","One Piece"],"yugioh":["yugioh","Yu-Gi-Oh!"],"lorcana":["lorcana","Disney Lorcana"],"star-wars-unlimited":["swunlimited","Star Wars: Unlimited"],"riftbound":["riftbound","Riftbound"],"gundam":["gundam","Gundam Card Game"],"union-arena":["unionarena","Union Arena"],"weiss":["weissschwarz","Weiss Schwarz"]};}
function mypNorm(v){return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
function mypNumberKey(v){return mypNorm(v).replace(/\d+/g,n=>n.replace(/^0+(?=\d)/,''));}
function mypLocalNumber(v,set,game){
 let n=mypNorm(v).replace(/\s+/g,'');const mapped=mypGames()[game];
 const prefixes=[game,mapped?.[0],game==='onepiece'?'one':''].filter(Boolean);
 for(const prefix of prefixes){const head=prefix+'_'+set+'_';if(set&&n.startsWith(head)){n=n.slice(head.length);break;}}
 return n.replace(/_/g,'-');
}
function mypSameNumber(a,b,set,game){
 const x=mypLocalNumber(a,set,game).split('/'),y=mypLocalNumber(b,set,game).split('/');
 if(!x[0]||!y[0]||x.length>2||y.length>2||mypNumberKey(x[0])!==mypNumberKey(y[0]))return false;
 if(x.length===2&&y.length===2)return mypNumberKey(x[1])===mypNumberKey(y[1]);
 const suffix=x[1]||y[1];return !suffix||/^\d+$/.test(suffix)||suffix===set;
}
function safeSupplementalArt(v){
 if(typeof v!=='string'||v.length>512||/[\s\\]/.test(v)||v.includes('..'))return '';
 try{
  const u=new URL(v);
  if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash)return '';
  if(u.hostname==='img.cardcorpus.com')return !u.search&&u.href===v&&/^\/s1\/(?:240|480|960)\/[a-f0-9]{32}\.avif$/.test(u.pathname)?v:'';
  const hosts=['cdn.swu-db.com','cards.scryfall.io','assets.tcgdex.net','images.ygoprodeck.com','images.apitcg.com','tcgplayer-cdn.tcgplayer.com','product-images.tcgplayer.com','optcgapi.com','www.optcgapi.com','world.digimoncard.com','images.digimoncard.io','cdn.lorcana-api.com','api.lorcana-api.com','lorcana-api.com','en.onepiece-cardgame.com','www.onepiece-cardgame.com','onepiece-cardgame.com'];
  if(!hosts.includes(u.hostname)||!/^\/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp)$/i.test(u.pathname))return '';
  if(u.search&&!(u.hostname==='cards.scryfall.io'&&/^\?\d+$/.test(u.search)))return '';
  u.search='';return u.href;
 }catch{return '';}
}
function corpusImage(id,width){return typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)&&[480,960].includes(width)?'https://img.cardcorpus.com/s1/'+width+'/'+id+'.avif':'';}
function corpusSeed(item){
 // Verified against CardCorpus Japanese set files, 2026-12-26. Product, edition, number and name must all agree.
 const seed={
  '474196':['m-p','pokemon_m-p_133/m-p','518632daf7bfefa7087e47cf4594aa00'],
  '341743':['sv-p','pokemon_sv-p_291/sv-p','71af12283f3a38e892c70177cef947c7'],
  '449428':['sv-p','pokemon_sv-p_120/sv-p','1c75cc1b3c2edbcba06c8186a26885d1'],
  '325629':['s-p','pokemon_s-p_272','d2df2a0b879d3ba74c4996dcffd55de6'],
  '325630':['s-p','pokemon_s-p_124','77d58a4c0bb249cfca47db322acdf028'],
  '327145':['bw3b','pokemon_bw3b_023/052','d52c083ffe65a381e12d0631721c5f73'],
  '328967':['s8a','pokemon_s8a_001/028','118b34f372f581e49cb71855d98a624b']
 }[String(item.internal_code)];
 return seed&&seed[0]===mypNorm(item.edition_code)&&seed[1]===mypNorm(item.card_code)&&[item.name_en,item.name_pt].some(v=>mypNorm(v)==='pikachu')?seed[2]:'';
}
function corpusMatch(item,sets,cards){
 const set=mypNorm(item.edition_code);
 if(!set||!Array.isArray(sets)||!Array.isArray(cards))return '';
 const names=new Set([mypNorm(item.name_en),mypNorm(item.name_pt)].filter(Boolean));
 const aliases=new Set([set]);
 // MYP's BW3B is Hail Blizzard; CardCorpus labels both BW3 releases BW3.
 const hail=set==='bw3b'&&[item.edition_en,item.edition_pt].some(v=>mypNorm(v)==='hail blizzard');
 if(hail)aliases.add('bw3');
 const editions=sets.filter(x=>mypNorm(x.language)==='ja'&&[x.code,x.printedCode].some(v=>aliases.has(mypNorm(v)))&&(!hail||mypNorm(x.englishName)==='hail blizzard'));
 if(editions.length!==1)return '';
 const setId=editions[0].id;
 const matches=cards.filter(c=>(typeof c.set==='string'?c.set:c.set?.id)===setId&&mypNorm(c.language)==='ja'&&[c.englishName,c.name].some(v=>names.has(mypNorm(v)))&&mypSameNumber(item.card_code,c.number?.printed||c.number?.short,set,'pokemon'));
 if(matches.length!==1)return '';
 return corpusImage(matches[0].picture?.front?.image,480)?matches[0].picture.front.image:'';
}
let corpusCache=null;
async function loadCorpusArt(){
 if(corpusCache)return corpusCache;
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),9000);
 const get=async path=>{const r=await fetch('https://pokemon.cardcorpus.com/v1/'+path,{signal:ctrl.signal,credentials:'omit'});if(!r.ok)throw Error('CardCorpus HTTP '+r.status);return r.json();};
 corpusCache=Promise.all([get('sets/japanese.json'),get('cards/japanese.json')]).then(([a,b])=>{if(!Array.isArray(a.sets)||!Array.isArray(b.cards))throw Error('CardCorpus format');return [a.sets,b.cards];}).catch(e=>{corpusCache=null;throw e;}).finally(()=>clearTimeout(timer));
 return corpusCache;
}
function mypFoil(printing,game){
 const p=mypNorm(printing);
 if(game==='yugioh')return !['common','rare','normal'].includes(p)&&/rare|gold|secret|foil|holo/.test(p);
 return /foil|holo|masterball|pokeball/.test(p)&&!/non[- ]?foil|non[- ]?holo/.test(p);
}
function mypIdentityWarning(item,game,language){
 if(game!=='pokemon')return '';
 const code=mypNorm(item.card_code),set=mypNorm(item.edition_code);
 if(language==='Japanese'&&set==='151c')return 'Cadastro MYP divergente: 151C é a edição chinesa; confirme o idioma da carta.';
 if(language==='Japanese'&&set==='sv-p'&&/\/\d+$/.test(code))return 'Cadastro MYP divergente: a numeração desta promoção não corresponde à série SV-P.';
 return '';
}
function mypSpecificArt(item,game,p){
 if(game!=='pokemon'||p.language!=='Chinese'||mypNorm(item.edition_code)!=='151c'||mypNorm(item.card_code)!=='pokemon_151c_025/151'||Number(item.internal_code)!==321090||![item.name_en,item.name_pt].some(v=>mypNorm(v)==='pikachu'))return [];
 const id=({'Normal':'dc6b25b072c2ecba06f01a957c674d41','Pokeball Foil':'c6eda797302c75ca5cb62ec630bc53fe','Masterball Foil':'e8002caa78c31dbd078794567b584822'})[p.printing];
 return id?[corpusImage(id,480),corpusImage(id,960)]:[];
}
function mypCatalogRows(cards,game,checkedAt,previous=[]){
 if(!Object.hasOwn(mypGames(),game))return [];
 const names=Object.fromEntries(Object.entries(mypGames()).map(([k,v])=>[k,v[1]])), langs={Portuguese:'Português',English:'Inglês',Japanese:'Japonês',Spanish:'Espanhol',French:'Francês',German:'Alemão',Germany:'Alemão',Italian:'Italiano',Chinese:'Chinês',Korean:'Coreano',Thai:'Tailandês',Indonesian:'Indonésio',Russian:'Russo',Unknown:'Não informado'};
 const seen=new Set(),rows=[];
 for(const item of cards){
  if(!item||!Number.isSafeInteger(Number(item.internal_code))||Number(item.internal_code)<=0||!item.edition_code||!item.card_code)continue;
  const variants=(Array.isArray(item.prices)?item.prices:[]).filter(p=>p&&Object.hasOwn(langs,p.language)&&typeof p.printing==='string'&&p.printing.trim()&&p.printing.length<=100);
  for(const p of variants.length?variants:[{language:'Unknown',printing:'Não informado',min_price:null}]){
   if(!p||!Object.hasOwn(langs,p.language)||typeof p.printing!=='string'||!p.printing.trim()||p.printing.length>100)continue;
   const name=(p.language==='Portuguese'?item.name_pt:item.name_en)||item.name_en||item.name_pt;
   if(typeof name!=='string'||!name.trim())continue;
   const id=JSON.stringify([Number(item.internal_code),langs[p.language],p.printing]);if(seen.has(id))continue;seen.add(id);
   const warning=mypIdentityWarning(item,game,p.language);
   const preferred=warning?'':p.language==='Portuguese'?item.img_pt:p.language==='English'?item.img_en:'';
   const special=/altered art|alternate art|oversize|jumbo|signature|staff/i.test(p.printing);
   const baseCandidates=warning||special?[]:[...new Set([preferred,...mypSpecificArt(item,game,p),item.img_en,item.img_pt,...mypSupplementalArt(item,game,previous,p.language)].filter(Boolean))];
   const imageCandidates=[...new Set([...baseCandidates,...baseCandidates.flatMap(v=>globalThis.CardfolioArt?.alternates(v)||[])])];
   const image=imageCandidates[0]||'';
   const imageFallback=!!image&&!preferred;
   const card=cleanCard({name,game:names[game],setName:(p.language==='Portuguese'?item.edition_pt:item.edition_en)||item.edition_en||item.edition_pt||item.edition_code,setCode:item.edition_code,collectorNumber:item.card_code,language:langs[p.language],rarity:game==='yugioh'&&p.language!=='Unknown'?p.printing:undefined,foil:mypFoil(p.printing,game),condition:'Não informada',imageSmall:image,imageLarge:image,myp:{id:item.internal_code,min:mypNumber(p.min_price),avg:null,checkedAt,printing:p.printing,tcgProductId:p.language==='English'&&!special&&!warning?item.tcg_productId:null},recordedAt:new Date().toISOString()});
   rows.push({name:card.name,set_name:card.setName,collector_number:card.collectorNumber,rarity:card.rarity,image_uris:{small:image||''},normalized:card,mypCatalog:true,printing:p.printing,artWarning:warning||(special?'Variante de arte especial: imagem não confirmada.':''),imageFallback,imageCandidates,artLoadState:image?'pending':'missing',preferredArt:preferred||'',artIdentity:{internal_code:item.internal_code,card_code:item.card_code,edition_code:item.edition_code,edition_en:item.edition_en,edition_pt:item.edition_pt,name_en:item.name_en,name_pt:item.name_pt}});
  }
 }
 return rows;
}
function setMypResultArt(row,url){
 row.image_uris.small=row.normalized.imageSmall=row.normalized.imageLarge=url||'';
 row.imageFallback=!!url&&url!==row.preferredArt;
 row.artLoadState=url?'pending':row.imageCandidates?.length?'failed':'missing';
}
function nextMypResultArt(row,url){
 const i=row.imageCandidates.indexOf(url);
 return i>=0?row.imageCandidates[i+1]||'':'';
}
function supplementalArtSource(url){
 const sources={'cdn.swu-db.com':'SWUDB','images.pokemontcg.io':'Pokémon TCG API','assets.tcgdex.net':'TCGdex','img.cardcorpus.com':'CardCorpus','cards.scryfall.io':'Scryfall','product-images.tcgplayer.com':'TCGplayer','tcgplayer-cdn.tcgplayer.com':'TCGplayer','images.apitcg.com':'APITCG','images.ygoprodeck.com':'YGOPRODeck','world.digimoncard.com':'Digimon Card Game','images.digimoncard.io':'DigimonCard.io','optcgapi.com':'OPTCG API','www.optcgapi.com':'OPTCG API','en.onepiece-cardgame.com':'One Piece Card Game','www.onepiece-cardgame.com':'One Piece Card Game','onepiece-cardgame.com':'One Piece Card Game','cdn.lorcana-api.com':'Lorcana API','api.lorcana-api.com':'Lorcana API','lorcana-api.com':'Lorcana API'};
 try{return sources[new URL(url).hostname]||'';}catch{return '';}
}
function mypArtState(row){if(row.artWarning)return 'warning';if(!row.image_uris?.small)return row.artLoadState==='failed'?'failed':'missing';return row.artLoadState==='loaded'?'loaded':'pending';}
function mypArtSummary(rows){const counts={loaded:0,pending:0,missing:0,failed:0,warning:0};for(const row of rows)counts[mypArtState(row)]++;return counts;}
function updateMypArtDiagnostics(){const node=$('mypArtDiagnostics');if(!node)return;node.hidden=!mypCatalogActive;if(!mypCatalogActive){node.textContent='';return;}const c=mypArtSummary(searchResults);node.textContent='Imagens das variantes: '+c.loaded+' carregadas · '+c.pending+' aguardando visualização/carregamento · '+c.missing+' sem fonte confirmada · '+c.failed+' falhas de carregamento · '+c.warning+' divergências/variantes especiais.';}
function mypArtLabel(row){const state=mypArtState(row);if(state==='warning')return ' · '+row.artWarning;if(state==='failed')return ' · Falha no carregamento das fontes disponíveis';if(state==='missing')return ' · Sem imagem confirmada';const source=supplementalArtSource(row.image_uris.small),status=state==='loaded'?'Imagem carregada':'Imagem a carregar';return source?' · '+status+' · Arte de referência: '+source+' (idioma/acabamento podem variar)':row.imageFallback?' · '+status+' · Arte de referência (idioma/acabamento não confirmado)':' · '+status;}
function handleMypResultImageLoad(e){const img=e.target;if(img?.tagName!=='IMG'||!img.naturalWidth)return;const node=img.closest('[data-result]'),row=node&&searchResults[Number(node.dataset.result)];if(!row?.mypCatalog||!node.isConnected||img.getAttribute('src')!==row.image_uris.small)return;row.artLoadState='loaded';const label=node.querySelector('.myp-art-status');if(label)label.textContent=mypArtLabel(row);updateMypArtDiagnostics();}
function probeMypArt(url){
 return new Promise(resolve=>{
  if(!url)return resolve(false);
  const img=new Image();let timer;const finish=ok=>{clearTimeout(timer);img.onload=img.onerror=null;resolve(ok);};
  img.onload=()=>finish(img.naturalWidth>0);img.onerror=()=>finish(false);
  timer=setTimeout(()=>finish(false),5000);img.src=url;
 });
}
async function resolveMypResultArt(row,load=probeMypArt){
 let url=row.image_uris.small||row.imageCandidates[0]||'';
 while(url){if(await load(url))return url;url=nextMypResultArt(row,url);}
 if(row.artWarning)return '';const extra=await globalThis.CardfolioArt?.recover(row.normalized)||[];for(const v of extra){if(row.imageCandidates.includes(v))continue;row.imageCandidates.push(v);if(await load(v))return v;}return '';
}
async function recoverResult(row,node){if(row.artWarning||row.artLookupPending||row.artLookupDone||!globalThis.CardfolioArt?.identity(row.normalized))return;row.artLookupPending=true;try{const extra=await globalThis.CardfolioArt.recover(row.normalized);row.artLookupDone=extra.length>0;if(!node.isConnected||searchResults[Number(node.dataset.result)]!==row)return;const fresh=extra.filter(v=>!row.imageCandidates.includes(v));row.imageCandidates.push(...fresh);if(fresh.length&&!row.image_uris.small){setMypResultArt(row,fresh[0]);const img=document.createElement('img');img.alt='';img.loading='lazy';node.querySelector('.result-img').replaceChildren(img);img.src=fresh[0];}const label=node.querySelector('.myp-art-status');if(label)label.textContent=mypArtLabel(row);updateMypArtDiagnostics();}finally{row.artLookupPending=false;}}
const recoveryObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){recoveryObserver.unobserve(e.target);const row=searchResults[Number(e.target.dataset.result)];if(row?.mypCatalog&&!row.image_uris.small)void recoverResult(row,e.target);}},{root:null,rootMargin:'0px'}):null;
function handleMypResultImageError(e){
 const img=e.target;if(img.tagName!=='IMG')return;
 const node=img.closest('[data-result]');const row=node&&searchResults[Number(node.dataset.result)];
 if(!row||!node.isConnected)return;
 if(!row.mypCatalog){const current=regularResultArt(row);if(img.getAttribute('src')!==current)return;row.catalogFailed=[...(row.catalogFailed||[]),current];const next=regularResultArt(row);if(next)img.src=next;else img.parentElement.innerHTML=svg('layers');return;}
 if(img.getAttribute('src')!==row.image_uris.small)return;
 const url=nextMypResultArt(row,row.image_uris.small);setMypResultArt(row,url);
 const label=node.querySelector('.myp-art-status');if(label)label.textContent=mypArtLabel(row);
 if(url)img.src=url;else{img.parentElement.innerHTML=svg('layers');void recoverResult(row,node);}updateMypArtDiagnostics();
}
async function selectMypResult(node,result){
 if(node.disabled)return;
 const slot=targetSlot,binder=activeBinder().id,results=searchResults,dialog=$('addDialog');
 node.disabled=true;
 try{
  const img=node.querySelector('.result-img img');
  const url=img?.complete&&img.naturalWidth>0&&img.getAttribute('src')===result.image_uris.small?result.image_uris.small:await resolveMypResultArt(result);
  if(!dialog.open||!node.isConnected||searchResults!==results||targetSlot!==slot||activeBinder().id!==binder||!$('searchTab').classList.contains('active'))return;
  setMypResultArt(result,url);if(url)result.artLoadState='loaded';updateMypArtDiagnostics();
  if(!url&&!window.confirm((result.artWarning?result.artWarning+' ':'A arte desta impressão está indisponível. ')+'Adicionar sem imagem?'))return;
  const artSource=supplementalArtSource(url);if(artSource&&!window.confirm('Arte de referência da mesma edição e número, fornecida por '+artSource+'. Idioma e acabamento visual podem variar. Adicionar?'))return;if(!artSource&&result.imageFallback&&!window.confirm('A arte disponível é de outro idioma, da mesma impressão. Adicionar com essa imagem ilustrativa?'))return;
  addCard(result.normalized);
 }finally{node.disabled=false;}
}
async function searchMypCatalog(){
 const game=$('catalogGame').value,query=$('searchInput').value.trim(),button=$('mypCatalogSearch'),note=$('mypCatalogNote');
 if(button.disabled)return;
 if(!Object.hasOwn(mypGames(),game)||query.length<3||query.length>120){note.textContent='Informe o nome exato da carta (3 a 120 caracteres).';return;}
 clearTimeout(searchTimer);searchAbort?.abort();const controller=new AbortController();searchAbort=controller;
 if(!mypCatalogActive&&catalogMode==='conventional')mypCatalogPrevious=searchResults.slice();catalogMode='myp';mypCatalogActive=false;searchResults=[];updateMypArtDiagnostics();button.disabled=true;note.textContent='Consultando a API da MYP Cards…';$('searchResults').innerHTML=emptySearch('Pesquisando cartas…','Consultando a API da MYP Cards.');
 try{
  const r=await fetch('/api/mypcards?'+new URLSearchParams({game,q:query,catalog:'1'}),{signal:controller.signal});const d=await r.json();
  if(controller.signal.aborted||!$('addDialog').open||$('catalogGame').value!==game||$('searchInput').value.trim()!==query)return;
  if(!r.ok||!Array.isArray(d.cards))throw Error(d.error||'Consulta indisponível.');
  const rows=mypCatalogRows(d.cards,game,d.checkedAt,mypCatalogPrevious);
  if(!rows.length){note.textContent=d.cards.length?'Nenhum resultado MYP com variante e idioma reconhecidos.':'A API da MYP não encontrou cartas com esse nome.';$('searchResults').innerHTML=emptySearch('Nenhuma impressão encontrada','Use o catálogo alternativo, se disponível, ou o cadastro manual.');return;}
  mypCatalogActive=true;searchResults=rows;button.textContent='Buscar na MYP Cards';note.textContent='API: MYP Cards · Menor preço NM quando disponível; sem cotação detalhada, preço, idioma e acabamento não confirmados.';renderSearchResults();
  if(game==='pokemon'&&rows.some(row=>row.normalized.language==='Japonês'&&!row.preferredArt&&!corpusSeed(row.artIdentity))){
   try{
    const [sets,cards]=await loadCorpusArt();
    if(controller.signal.aborted||!$('addDialog').open||searchResults!==rows||$('catalogGame').value!==game||$('searchInput').value.trim()!==query)return;
    let changed=false;const resolved=new Map();
    for(const row of rows){
     if(row.normalized.language!=='Japonês'||row.artWarning||row.preferredArt||corpusSeed(row.artIdentity))continue;
     const key=row.normalized.myp.id;
     if(!resolved.has(key))resolved.set(key,corpusMatch(row.artIdentity,sets,cards));
     const id=resolved.get(key);if(!id)continue;
     const candidates=[corpusImage(id,480),corpusImage(id,960)].filter(Boolean);
     row.imageCandidates=[...new Set([...candidates,...row.imageCandidates])];
     if(!row.image_uris.small){setMypResultArt(row,candidates[0]);changed=true;}
    }
    if(changed)renderSearchResults();
   }catch{/* Optional free source must never break the main MYP search. */}
  }
 }catch(e){if(!controller.signal.aborted){note.textContent=e.message||'API da MYP Cards indisponível.';$('searchResults').innerHTML=emptySearch('Busca MYP indisponível','Use o catálogo alternativo, se disponível, ou tente novamente mais tarde.');}}
 finally{if(searchAbort===controller)button.disabled=false;}
}
function regularResultArt(row){
 const c=row.normalized,images=row.image_uris||row.card_faces?.[0]?.image_uris||{};
 const candidates=[images.small,images.normal,c?.imageSmall,c?.imageLarge,images.large].map(v=>safeUrl(v)).filter(Boolean);
 const alternatives=candidates.filter(v=>v.startsWith('https://assets.tcgdex.net/')&&v.endsWith('.webp')).map(v=>v.replace(/\.webp$/,'.png'));
 return [...new Set([...candidates,...alternatives])].find(v=>!(row.catalogFailed||[]).includes(v))||'';
}
function regularResultCard(row){
 const c=row.normalized||normalizeScryfall(row);
 if(!row.catalogFailed?.length)return c;
 const art=regularResultArt(row);
 return {...c,imageSmall:art,imageLarge:art&&c.imageLarge&&!row.catalogFailed.includes(c.imageLarge)?c.imageLarge:art};
}
function renderSearchResults(){
  updateMypArtDiagnostics();
  const visible=filteredResults(searchResults,$('filterSet').value,$('filterNumber').value,$('filterLanguage').value);
  if(!visible.length){$('searchResults').innerHTML=emptySearch('Nenhuma impressão encontrada','Tente pesquisar outro nome ou cadastrar a carta manualmente.');return;}
  $('searchResults').innerHTML=visible.map(({c,i})=>{
    const images=c.image_uris||c.card_faces?.[0]?.image_uris||{};const preview=c.mypCatalog?safeUrl(images.small):regularResultArt(c);
    return `<button class="result-item" data-result="${i}"><span class="result-img">${preview?`<img src="${esc(preview)}" alt="" loading="lazy">`:svg('layers')}</span><span class="result-info"><strong>${esc(c.name)}</strong><small>${esc(c.set_name||'Sem coleção')} · #${esc(c.collector_number||'—')} · ${esc((c.rarity||'').toUpperCase())} · ${esc(c.normalized?.language||catalogLanguage(c.lang))}${c.mypCatalog?' · '+esc(c.printing)+' · MYP Cards'+'<span class="myp-art-status">'+esc(mypArtLabel(c))+'</span>':''}</small></span><span class="result-price">${esc(price(c.mypCatalog?brl(c.normalized):brl({priceUsd:c.prices?.usd})))}</span></button>`;
  }).join('');
  recoveryObserver?.disconnect();for(const node of $('searchResults').querySelectorAll('[data-result]')){const row=searchResults[Number(node.dataset.result)];if(row?.mypCatalog&&!row.image_uris.small&&globalThis.CardfolioArt?.identity(row.normalized))recoveryObserver?.observe(node);}
}
function searchDebounced(query){
  resetMypCatalog();
  clearTimeout(searchTimer);searchAbort?.abort();searchResults=[];
  const q=query.trim();
  if(q.length<3){$('searchResults').innerHTML=emptySearch('Encontre a edição certa','Digite pelo menos 3 caracteres para buscar.');return;}
  if(!Object.hasOwn(mypGames(),$('catalogGame').value)){$('searchResults').innerHTML=emptySearch('Cadastro manual','Este TCG não possui catálogo automático conectado.');return;}
  $('searchResults').innerHTML=emptySearch('Pesquisar pela API','Pressione Enter ou clique em Buscar na MYP Cards. O catálogo alternativo é opcional.');
}
function searchPrimary(){if(Object.hasOwn(mypGames(),$('catalogGame').value))return searchMypCatalog();}
function searchConventional(){const game=$('catalogGame').value,q=$('searchInput').value.trim();if(q.length<3||q.length>120||game==='weiss'||game==='other')return;clearTimeout(searchTimer);searchAbort?.abort();resetMypCatalog();catalogMode='conventional';searchResults=[];$('mypCatalogNote').textContent='Catálogo alternativo · preços podem não estar disponíveis.';$('searchResults').innerHTML=emptySearch('Pesquisando cartas…','Consultando o catálogo alternativo.');return performSearch(q);}
async function performSearch(query){
  if(!$('addDialog').open||$('searchInput').value.trim()!==query)return;
  const controller=new AbortController();
  searchAbort=controller;
  const elapsed=Date.now()-lastSearchTime;
  if(elapsed<600) await new Promise(resolve=>setTimeout(resolve,600-elapsed));
  if(controller.signal.aborted)return;
  lastSearchTime=Date.now();
  try {
    const game=$('catalogGame').value;
    if(game!=='magic'){
      const rows=await window.multiSearch(game,query,controller.signal,$('filterLanguage').value);
      if(controller.signal.aborted||$('catalogGame').value!==game)return;
      searchResults=rows.map(c=>({name:c.name,set_name:c.setName,collector_number:c.collectorNumber,rarity:c.rarity,image_uris:{small:cleanCard(c).imageSmall},normalized:cleanCard(c)}));renderSearchResults();return;
    }
    const searchTerm=`name:"${query.replace(/["\\]/g,'').slice(0,80)}" game:paper ${$('filterLanguage').value && $('filterLanguage').value!=='unknown'?'lang:'+$('filterLanguage').value:'include:multilingual'}`;
    const url=`https://api.scryfall.com/cards/search?q=${encodeURIComponent(searchTerm)}&unique=prints&order=released&dir=desc`;
    const response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});
    if(response.status===404){searchResults=[];renderSearchResults();return;}
    if(response.status===429)throw Error('Muitas consultas seguidas. Aguarde um pouco e tente novamente.');
    if(!response.ok)throw Error('Não foi possível consultar o catálogo (HTTP '+response.status+').');
    const data=await response.json();
    if(controller.signal.aborted||$('searchInput').value.trim()!==query)return;
    searchResults=Array.isArray(data.data)?data.data.slice(0,100):[];
    renderSearchResults();
  } catch(err){if(controller.signal.aborted||err.name==='AbortError')return;$('searchResults').innerHTML=emptySearch('Busca indisponível',(err.message||'Verifique a conexão.')+(Object.hasOwn(mypGames(),$('catalogGame').value)?' Experimente Buscar na MYP Cards ou Cadastro manual.':' Use o cadastro manual.'));}
}
function slotToFill(){
  const b=activeBinder();
  if(Number.isInteger(targetSlot)&&targetSlot>=0&&targetSlot<b.slots.length&&!b.slots[targetSlot])return targetSlot;
  const inCurrent=b.slots.findIndex((c,i)=>i>=spreadIndex*perSpread(b)&&i<(spreadIndex+1)*perSpread(b)&&!c);
  if(inCurrent>=0)return inCurrent;
  let first=b.slots.findIndex(c=>!c);
  if(first===-1){if(b.slots.length+perSpread(b)>MAX_SLOTS)return -1;first=b.slots.length;b.slots.push(...blankSlots(perSpread(b)));}
  return first;
}
function addCard(card){
  if(denyWrite())return;
  const b=activeBinder(),oldLength=b.slots.length,slot=slotToFill();if(slot<0){toast('Limite de espaços atingido.','error');return;}
  const previous=b.slots[slot];b.slots[slot]=card;if(!persist()){b.slots[slot]=previous;b.slots.length=oldLength;return;}spreadIndex=Math.floor(slot/perSpread(b));closeModal('addDialog');render();toast(`${card.name} adicionada ao fichário.`);
}
let hoverState=null;
function showPreview(card,x,y,visibleSource=''){
  if(window.matchMedia('(max-width: 720px)').matches || [...document.querySelectorAll('dialog')].some(d=>d.open))return;
  const confirmed=safeUrl(visibleSource),urls=confirmed?[confirmed]:displayArt(card),url=urls[0]||'',identity=confirmed?'':artIdentityAttr(card),key=JSON.stringify([urls,identity,card.name,card.language,brl(card)]);
  if(hoverState?.card===card&&hoverState.key===key&&$('hoverPreview').classList.contains('visible')){movePreview(x,y);return;}
  hoverState={card,key};
  $('hoverPreviewContent').innerHTML=`${url||identity?`<img${url?` src="${esc(url)}"`:' style="display:none"'}${artNext(urls)}${identity} alt="${esc(card.name)}">`:''}<div class="card-fallback ${url?'is-hidden':''}" style="--card-tone:${esc(card.gradient||'#6552a0')}"><span class="fallback-title">${esc(card.name)}</span><span class="fallback-bottom">${esc(card.demo?'Carta de exemplo':card.game)}</span></div><div class="hover-caption"><strong>${esc(card.name)}</strong><span>${esc(card.demo?'Exemplo':price(brl(card)))}</span>${(card.myp?.min!=null&&card.priceBrl==null)||/^https:\/\/img\.mypcards\.com\/img\//.test(url)?mypCredit:''}</div>`;
  hydrateMissingArt($('hoverPreviewContent'));$('hoverPreview').classList.add('visible');$('hoverPreview').setAttribute('aria-hidden','false');movePreview(x,y);
}
function movePreview(x,y){const node=$('hoverPreview');const w=240,h=385;node.style.left=`${Math.max(10,Math.min(window.innerWidth-w-10,x+24))}px`;node.style.top=`${Math.max(10,Math.min(window.innerHeight-h-10,y-80))}px`;}
function hidePreview(){hoverState=null;$('hoverPreview').classList.remove('visible');$('hoverPreview').setAttribute('aria-hidden','true');}
function renderDetails(){
  const card=activeBinder().slots[activeDetailSlot];if(!card){closeModal('detailsDialog');return;}
  const artSource=[card.imageSmall,card.imageLarge].map(supplementalArtSource).find(Boolean);
  const artCredit=artSource?' · Arte de referência: '+esc(artSource)+(artSource==='CardCorpus'?' (<a href="https://www.cardcorpus.com" target="_blank" rel="noopener noreferrer">CardCorpus</a>)':'') : '';
  const source=!card.demo&&(card.myp||[card.imageSmall,card.imageLarge].some(v=>/^https:\/\/img\.mypcards\.com\/img\//.test(v||'')))?mypCredit+artCredit:card.demo?'Exemplo ilustrativo. Não corresponde a uma impressão cadastrada.':card.scryfallUrl?`Dados da carta: <a href="${esc(card.scryfallUrl)}" target="_blank" rel="noopener noreferrer">Scryfall ${svg('external-link')}</a>`:'Cadastro criado manualmente.';
  const urls=detailBack?[safeUrl(card.imageBack)].filter(Boolean):displayArt(card),img=urls[0]||'';
  const fields=[['TCG',card.game],['Coleção',card.setName],['Número',card.collectorNumber],['Raridade',card.rarity],['Estado de Conservação',card.condition],['Idioma',card.language],['Acabamento',card.myp?.printing||(card.foil?'Foil':'Normal')],['Espaço no fichário',String(activeDetailSlot+1).padStart(3,'0')]];
  $('detailsContent').innerHTML=`<div class="details-layout"><div class="details-art">${img||(!detailBack&&artIdentityAttr(card))?`<img${img?` src="${esc(img)}"`:' style="display:none"'}${artNext(urls)}${detailBack?'':artIdentityAttr(card)}${!detailBack&&!safeUrl(card.imageLarge)&&!safeUrl(card.imageSmall)?' data-art-recovered="1"':''} alt="${esc(card.name)}">`:''}<div class="card-fallback ${img?'is-hidden':''}" style="--card-tone:${esc(card.gradient||'#6552a0')}"><span class="fallback-title">${esc(card.name)}</span><span class="fallback-bottom">${esc(card.demo?'Prévia ilustrativa':card.game)}</span></div></div><div class="details-data"><div class="details-data-top"><div><div class="modal-eyebrow">FICHA DA CARTA</div><h2 id="detailsDialogTitle">${esc(card.name)}</h2><p class="details-sub">${esc(card.setName||'Sem coleção')}</p></div><button class="close-button" data-close="detailsDialog" aria-label="Fechar">${svg('x')}</button></div><div class="detail-price"><small>${card.priceBrl!=null?'PREÇO INFORMADO · BRL':card.myp?.min!=null?'MYP CARDS · BRL':'REFERÊNCIA CONVERTIDA · BRL'}</small><strong>${esc(card.demo?'Demonstração':price(brl(card)))}</strong></div>${acquisitionPanel(card)}${mypPanel(card)}<div class="detail-grid">${fields.map(([label,value])=>`<div class="detail-field"><small>${esc(label)}</small><strong${label==='Espaço no fichário'?' id="detailSlotNumber"':''}>${esc(value||'Não informado')}</strong></div>`).join('')}</div><div class="detail-actions"><button class="button button-primary" id="editCardButton">${svg('pencil')} Editar</button>${card.imageBack?`<button class="button button-ghost" id="flipCardFace">${svg('refresh-cw')} Virar</button>`:''}<button class="button button-danger" id="removeCardButton">${svg('trash')} Remover</button></div>${card.demo?'':`<div class="detail-field"><small>Imagem na ficha</small><strong id="detailArtStatus" role="status">${esc(initialDetailArtStatus(card,urls,detailBack))}</strong></div>`}<div class="details-source">${source}</div></div></div>`;
  hydrateMissingArt($('detailsContent'));
  // Marketplace widget is optional: mounted only when requested.
}
function startEdit(){if(denyWrite())return;const c=activeBinder().slots[activeDetailSlot];if(!c)return;const f=$('editForm');for(const name of ['name','setName','collectorNumber','rarity','priceBrl','acquisitionBrl','condition','language','imageLarge']){const node=f.elements.namedItem(name);if(node)node.value=(name==='condition'?({'Lightly Played (LP)':'Slightly Played (SP)','Damaged':'Damaged (DMG)'}[c[name]]||c[name]):c[name])??'';}f.elements.namedItem('foil').checked=!!c.foil;resetArt('edit',c);f.elements.namedItem('imageLarge').value='';closeModal('detailsDialog');showModal('editDialog');}
function openBinder(mode){
  if(denyWrite())return;
  binderMode=mode;const b=activeBinder();pendingBinderColor=mode==='edit'?b.color:'violet';
  $('binderDialogTitle').textContent=mode==='edit'?'Editar fichário':'Novo fichário';
  $('binderFormSubmit').textContent=mode==='edit'?'Salvar fichário':'Criar fichário';
  $('binderForm').elements.namedItem('binderName').value=mode==='edit'?b.name:'';
  $('binderGridSize').value=String(mode==='edit'?gridSize(b):3);
  $('deleteBinderButton').classList.toggle('is-hidden',mode!=='edit');
  renderPicker('binderModalColors',pendingBinderColor,'modal-color');showModal('binderDialog');
}
function exportBackup(){
  const partial=state.binders.some(b=>privateArt(b.coverImage,'covers')||b.slots.some(c=>c&&[c.imageSmall,c.imageLarge,c.imageBack,c.originalArt?.small,c.originalArt?.large].some(v=>privateArt(v,'cards'))));
  if(partial&&!confirm('Algumas imagens estão indisponíveis. Este arquivo de recuperação preserva referências, mas não é um backup portátil importável. Exportar mesmo assim?'))return;
  const blob=new Blob([JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`cardfolio-${partial?'recuperacao':'backup'}-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast(partial?'Arquivo de recuperação exportado (imagens pendentes).':'Backup JSON exportado.');
}
async function importBackup(file){
  if(!file||denyWrite())return;
  try{
    if(file.size>10*1024*1024)throw Error('O arquivo excede 10 MB.');
    const text=await file.text();
    const raw=JSON.parse(text);
    if(raw.binders?.some(b=>[b.coverImage,...(Array.isArray(b.slots)?b.slots.flatMap(c=>c?[c.imageSmall,c.imageLarge,c.imageBack,c.originalArt?.small,c.originalArt?.large]:[]):[])].some(v=>typeof v==='string'&&v.startsWith('cf-image:v1:'))))throw Error('Este arquivo contém referências privadas, não um backup portátil. Exporte pelo Cardfolio.');
    const restored=cleanLibrary(raw);
    if(!window.confirm(`Importar ${restored.binders.length} fichário(s)? Isso substituirá a coleção atualmente aberta. Exporte um backup primeiro, se necessário.`))return;
    if(denyWrite())return;state=restored;spreadIndex=0;persist();render();toast('Coleção importada com sucesso.');
  }catch(err){toast(`Não foi possível importar: ${err.message}`,'error');}finally{$('importFileInput').value='';}
}

const artDraft={manual:null,edit:null};
function resetArt(mode,card=null){artDraft[mode]=null;$(mode+'ArtFile').value='';const src=safeUrl(card?.imageLarge)||safeUrl(card?.imageSmall);$(mode+'ArtPreview').src=src;$(mode+'ArtPreview').hidden=!src;}
function setArtDraft(mode,value){artDraft[mode]=value;const p=$(mode+'ArtPreview');p.src=value||'';p.hidden=!value;}
async function compressCardArt(file){if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10000000)throw Error('Use JPG, PNG ou WebP de até 10 MB.');const url=URL.createObjectURL(file);try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});if(img.width*img.height>40000000)throw Error('Imagem excede 40 megapixels.');const canvas=document.createElement('canvas');for(const size of [700,550,400]){const scale=Math.min(1,size/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);for(const q of [.85,.7,.55]){const data=safeUrl(canvas.toDataURL('image/jpeg',q));if(data)return data;}}throw Error('Imagem muito grande.');}finally{URL.revokeObjectURL(url);}}
function applyCardArt(c,value,restore=false){if(restore){if(c.originalArt){c.imageSmall=c.originalArt.small;c.imageLarge=c.originalArt.large;c.originalArt=null;}return;}if(!c.originalArt)c.originalArt={small:c.imageSmall||'',large:c.imageLarge||''};c.imageSmall=c.imageLarge=value;}


// Collection management: no changes to card objects or the WebGL engine.
const collectionNorm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const collectionCompare=(a,b)=>String(a??'').localeCompare(String(b??''),'pt-BR',{numeric:true,sensitivity:'base'});
let collectionUndo=null, collectionPreview=null, collectionHits=[];
function acquisitionPanel(c){if(c.demo)return '';const cost=mypNumber(c.acquisitionBrl),v=brl(c),delta=cost!=null&&v!=null?v-cost:null;return `<section class="detail-field" style="margin:12px 0"><strong> Aquisição e valorização estimada</strong><p>Custo: ${esc(price(cost))} · Diferença: ${esc(price(delta))}${delta!=null&&cost>0?' ('+((delta/cost)*100).toFixed(1)+'%)':''}</p><small>Edite a carta para informar o custo. Referência atual, não lucro realizado.</small></section>`;}
function acquisitionStats(cards){const real=cards.filter(c=>c&&!c.demo),costs=real.filter(c=>mypNumber(c.acquisitionBrl)!=null),paired=costs.filter(c=>brl(c)!=null&&Number.isFinite(brl(c)));return {count:costs.length,cost:costs.reduce((n,c)=>n+Number(c.acquisitionBrl),0),paired:paired.length,delta:paired.reduce((n,c)=>n+brl(c)-Number(c.acquisitionBrl),0)};}
function duplicateKey(c){if(c.demo||!c.name||!c.game||!c.setName||c.setName==='Não informada'||!c.collectorNumber||c.collectorNumber==='—')return null;return JSON.stringify([c.game,c.name,c.setName,c.collectorNumber,c.language,c.foil].map(collectionNorm));}
function duplicateCounts(binders){const m=new Map();for(const b of binders)for(const c of b.slots){if(!c)continue;const k=duplicateKey(c);if(k)m.set(k,(m.get(k)||0)+1);}return m;}
function filterCollection(hits,f,counts){return hits.filter(({c})=>{const v=brl(c);return (!f.game||c.game===f.game)&&(!f.rarity||c.rarity===f.rarity)&&(!f.condition||c.condition===f.condition)&&(!f.finish||(f.finish==='foil')===!!c.foil)&&(!f.duplicates||(counts.get(duplicateKey(c))||0)>1)&&(f.min==null||v!=null&&v>=f.min)&&(f.max==null||v!=null&&v<=f.max);});}
function collectionFilters(){return {game:$('filterGame').value,rarity:$('filterRarity').value,condition:$('filterCondition').value,finish:$('filterFinish').value,duplicates:$('filterDuplicates').checked,min:mypNumber($('filterMin').value),max:mypNumber($('filterMax').value)};}
function filterOptions(binders){for(const [id,key] of [['filterGame','game'],['filterRarity','rarity'],['filterCondition','condition']]){const el=$(id),old=el.value,values=[...new Set(binders.flatMap(b=>b.slots.filter(Boolean).map(c=>c[key])).filter(Boolean))].sort(collectionCompare);el.innerHTML='<option value="">Todos</option>'+values.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');el.value=values.includes(old)?old:'';}}
function csvCell(v){let s=String(v??'');if(/^[\s\uFEFF]*[=+@-]/.test(s)&&typeof v!=='number'&&!/^-\d+,\d{2}$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function collectionCSV(hits){const num=v=>v==null?'':Number(v).toFixed(2).replace('.',',');const rows=[['Fichário','Espaço','Nome','TCG','Edição','Número','Raridade','Conservação','Idioma','Acabamento','Aquisição BRL','Referência BRL','Diferença BRL','Fonte','Link MYP Cards']];for(const {b,c,i} of hits){if(c.demo)continue;const v=brl(c),cost=mypNumber(c.acquisitionBrl);rows.push([b.name,i+1,c.name,c.game,c.setName,c.collectorNumber,c.rarity,c.condition,c.language,c.myp?.printing||(c.foil?'Foil':'Normal'),num(cost),num(v),num(cost!=null&&v!=null?v-cost:null),c.priceBrl!=null?'Manual':c.myp?.min!=null?'MYP Cards':v!=null?'Internacional':'Indisponível',c.myp?.min!=null?'https://mypcards.com':'']);}return '\uFEFF'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');}
function exportCollectionCSV(){const blob=new Blob([collectionCSV(collectionHits)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='cardfolio-colecao.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('CSV dos resultados exportado.');}
function collectionStats(binders){
 const cards=binders.flatMap(b=>b.slots.filter(c=>c&&!c.demo));
 const capacity=binders.reduce((n,b)=>n+b.slots.length,0),occupied=binders.reduce((n,b)=>n+countCards(b),0);
 const known=cards.filter(c=>brl(c)!=null&&Number.isFinite(brl(c))),games=new Map();
 for(const c of cards)games.set(c.game,(games.get(c.game)||0)+1);
 return {capacity,occupied,cards:cards.length,unique:new Set(cards.map(c=>JSON.stringify([c.game,c.name,c.setName,c.collectorNumber,c.language,c.foil].map(collectionNorm)))).size,known:known.length,total:known.reduce((n,c)=>n+brl(c),0),games:[...games].sort((a,b)=>b[1]-a[1]),binders:binders.length};
}
function collectionFind(query,binders){const q=collectionNorm(query);return binders.flatMap(b=>b.slots.flatMap((c,i)=>c&&collectionNorm([c.name,c.game,c.setName,c.collectorNumber,b.name].join(' ')).includes(q)?[{b,c,i}]:[]));}
function collectionOrder(slots,key,desc){
 const condition=['Mint (M)','Near Mint (NM)','Slightly Played (SP)','Moderately Played (MP)','Heavily Played (HP)','Damaged (DMG)'];
 const val=c=>key==='price'?brl(c):key==='condition'?(condition.includes(c.condition)?condition.indexOf(c.condition):null):key==='recordedAt'?(Date.parse(c.recordedAt)||null):c[key];
 const sorted=slots.filter(Boolean).sort((a,b)=>{const x=val(a),y=val(b),missing=v=>v==null||v===''||v==='—'||v==='Não informada';if(missing(x)||missing(y))return missing(x)===missing(y)?0:missing(x)?1:-1;return (desc?-1:1)*(typeof x==='number'&&typeof y==='number'?x-y:collectionCompare(x,y));});
 return [...sorted,...Array(slots.length-sorted.length).fill(null)];
}
function collectionRender(){
 const b=activeBinder(),all=$('collectionScope').value!=='current',binders=all?state.binders:[b],s=collectionStats(binders);
 $('mypCollectionCredit').innerHTML=mypCredit; $('collectionStats').innerHTML=[['Cartas reais',s.cards],['Edições distintas (estimativa)',s.unique],['Fichários',s.binders],['Espaços livres',s.capacity-s.occupied],['Valor conhecido',s.known?price(s.total):'Não informado'],['Sem preço',s.cards-s.known]].map(([k,v])=>`<div class="collection-metric"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');
 $('collectionOccupancy').textContent=`Ocupação: ${s.occupied}/${s.capacity} (${Math.round(100*s.occupied/Math.max(1,s.capacity))}%). Cartas demonstrativas contam apenas na ocupação.`;
 $('collectionGames').innerHTML=s.games.map(([g,n])=>`<div class="collection-game"><span>${esc(g)} · ${n}</span><progress max="${s.cards}" value="${n}"></progress></div>`).join('')||'<p>Nenhuma carta real neste escopo.</p>';
 const ac=acquisitionStats(binders.flatMap(b=>b.slots)),counts=duplicateCounts(binders);$('acquisitionStats').textContent=`Custo conhecido: ${ac.count?price(ac.cost):'Não informado'} (${ac.count} cartas) · Diferença estimada: ${ac.paired?price(ac.delta):'Não informado'} (${ac.paired} cartas comparáveis) · Grupos duplicados: ${[...counts.values()].filter(n=>n>1).length}`;filterOptions(binders);collectionHits=filterCollection(collectionFind($('collectionQuery').value,binders),collectionFilters(),counts);$('collectionCount').textContent=`${collectionHits.length} resultados (até 100 exibidos)`;
 $('collectionResults').innerHTML=collectionHits.slice(0,100).map(({b,c,i},j)=>`<button class="result-item" data-collection-hit="${j}"><span class="result-info"><strong>${esc(c.name)}</strong><small>${esc(b.name)} · ${esc(c.game)} · Página ${Math.floor(i/perPage(b))+1} · Espaço ${i+1} · ${esc(c.collectorNumber)}</small></span></button>`).join('')||'<p>Nenhuma carta encontrada.</p>';
 $('collectionSortBinder').textContent=b.name;collectionPreview=null;$('collectionPreview').textContent='Gere uma prévia antes de aplicar.';$('collectionApply').disabled=true;
 $('collectionUndo').disabled=!collectionUndo||collectionUndo.b!==b||!collectionUndo.after.every((c,i)=>b.slots[i]===c)||b.slots.length!==collectionUndo.after.length;
}
function collectionPlan(){if(denyWrite())return;const b=activeBinder(),before=b.slots.slice(),after=collectionOrder(before,$('collectionSortKey').value,$('collectionDirection').value==='desc');collectionPreview={b,before,after};$('collectionPreview').innerHTML=`<p>${after.filter((c,i)=>c!==before[i]&&c).length} cartas mudarão de espaço. Espaços vazios ficarão no final.</p>`+after.map((c,i)=>c?`<div>${i+1}. ${esc(c.name)} · antes: ${before.indexOf(c)+1}</div>`:'').filter(Boolean).slice(0,100).join('');$('collectionApply').disabled=false;}
function collectionApply(){if(denyWrite())return false;const p=collectionPreview;if(animating||!p||p.b!==activeBinder()||p.b.slots.length!==p.before.length||!p.before.every((c,i)=>p.b.slots[i]===c))return false;if(!window.confirm('Aplicar a organização neste fichário?'))return false;p.b.slots=p.after.slice();if(!persist()){p.b.slots=p.before.slice();return false;}collectionUndo=p;render();collectionRender();toast('Fichário organizado.');return true;}
function collectionRestore(){if(denyWrite())return false;const p=collectionUndo;if(animating||!p||p.b!==activeBinder()||p.b.slots.length!==p.after.length||!p.after.every((c,i)=>p.b.slots[i]===c))return false;p.b.slots=p.before.slice();if(!persist()){p.b.slots=p.after.slice();return false;}collectionUndo=null;render();collectionRender();toast('Organização desfeita.');return true;}
function collectionJump(j){const h=collectionHits[j];if(animating||!h||!state.binders.includes(h.b)||h.b.slots[h.i]!==h.c)return false;const old=state.activeBinderId,oldSpread=spreadIndex;state.activeBinderId=h.b.id;spreadIndex=Math.floor(h.i/perSpread(h.b));if(!accountReadOnly&&!persist()){state.activeBinderId=old;spreadIndex=oldSpread;return false;}closeModal('collectionDialog');render();return true;}
function setupCollection(){
 $('collectionButton').addEventListener('click',()=>{if(animating)return;collectionRender();showModal('collectionDialog');});
 for(const id of ['collectionScope','collectionQuery'])$(id).addEventListener(id==='collectionQuery'?'input':'change',collectionRender);
 for(const id of ['collectionSortKey','collectionDirection'])$(id).addEventListener('change',()=>{collectionPreview=null;$('collectionApply').disabled=true;$('collectionPreview').textContent='Gere uma nova prévia.';});
 $('collectionResults').addEventListener('click',e=>{const hit=e.target.closest('[data-collection-hit]');if(hit)collectionJump(Number(hit.dataset.collectionHit));});
 for(const id of ['filterGame','filterRarity','filterCondition','filterFinish','filterDuplicates','filterMin','filterMax'])$(id).addEventListener('change',collectionRender);$('exportCollectionCSV').addEventListener('click',exportCollectionCSV);$('collectionPlan').addEventListener('click',collectionPlan);$('collectionApply').addEventListener('click',collectionApply);$('collectionUndo').addEventListener('click',collectionRestore);
}

function setupEvents(){
 const tools=$('advancedTools');document.addEventListener('click',e=>{if(tools.open&&!tools.contains(e.target))tools.open=false;});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tools.open){tools.open=false;tools.querySelector('summary').focus();}});
 setupCollection();
 $('customColor').addEventListener('change',e=>{if(denyWrite())return;activeBinder().customColor=hex(e.target.value);persist();render();});
 $('clearCover').addEventListener('click',()=>{if(denyWrite())return;activeBinder().coverImage='';persist();render();});
 $('coverUpload').addEventListener('change',e=>{if(denyWrite())return;const file=e.target.files?.[0],b=activeBinder();if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10000000){toast('Use JPG, PNG ou WebP de até 10 MB.','error');return;}const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{if(img.width*img.height>40000000){toast('Imagem excede 40 megapixels.','error');return;}const canvas=document.createElement('canvas'),scale=Math.min(1,900/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=coverImage(canvas.toDataURL('image/jpeg',.75));if(!data){toast('Imagem muito grande.','error');return;}if(denyWrite())return;b.coverImage=data;persist();render();};img.onerror=()=>toast('Imagem inválida.','error');img.src=reader.result;};reader.readAsDataURL(file);e.target.value='';});
 void refreshFx();window.addEventListener('focus',()=>void refreshFx());window.addEventListener('online',()=>void refreshFx());

  $('newBinderButton').addEventListener('click',()=>openBinder('create'));
  $('renameBinderButton').addEventListener('click',()=>openBinder('edit'));
  $('addPagesButton').addEventListener('click',addPages);
  $('removePageButton').addEventListener('click',askDeletePage);
  $('viewPages').addEventListener('change',e=>changeView(Number(e.target.value)));
  $('focusBinder').addEventListener('click',toggleFocus);
  $('binderQuery').addEventListener('input',binderSearch);
  $('binderQuery').addEventListener('focus',binderSearch);
  $('binderQuery').addEventListener('keydown',e=>{if(e.key==='Escape'){$('binderSearchResults').hidden=true;e.stopPropagation();}if(e.key==='Enter'){const h=$('binderSearchResults').querySelector('[data-binder-hit]');if(h){e.preventDefault();jumpBinderHit(Number(h.dataset.binderHit));}}});
  $('binderSearchResults').addEventListener('click',e=>{const h=e.target.closest('[data-binder-hit]');if(h)jumpBinderHit(Number(h.dataset.binderHit));});
  function goPage(v){const b=activeBinder(),max=b.slots.length/perPage(b);if(animating)return;if(!Number.isInteger(v)||v<1||v>max){render();return;}$('pageJump').value=String(v);spreadIndex=Math.floor((v-1)/viewPages);hidePreview();render();}
  // Step between visible page groups; direct numeric entry still selects a literal page.
  function stepPage(delta){const next=spreadIndex+delta;if(animating||next<0||next>=spreadCount(activeBinder()))return;goPage(next*viewPages+1);}
  $('pageJump').addEventListener('change',e=>goPage(Number(e.target.value)));$('pageJump').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();goPage(Number(e.target.value));}else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();stepPage(e.key==='ArrowUp'?1:-1);}});$('pageMinus').addEventListener('click',()=>stepPage(-1));$('pagePlus').addEventListener('click',()=>stepPage(1));
  document.addEventListener('click',e=>{if(!e.target.closest('#binderSearch'))$('binderSearchResults').hidden=true;});
  $('addCardButton').addEventListener('click',()=>openAdd());


  $('exportButton').addEventListener('click',exportBackup);
  $('importButton').addEventListener('click',()=>{if(!denyWrite())$('importFileInput').click();});
  $('importFileInput').addEventListener('change',e=>importBackup(e.target.files?.[0]));
  document.addEventListener('click',e=>{const close=e.target.closest('[data-close]');if(close)closeModal(close.dataset.close);});
  $('binderList').addEventListener('click',e=>{const del=e.target.closest('[data-delete-binder]');if(del){deleteBinder(del.dataset.deleteBinder);return;}const node=e.target.closest('[data-binder]');if(node)chooseBinder(node.dataset.binder);});
  $('colorPicker').addEventListener('click',e=>{if(denyWrite())return;const node=e.target.closest('[data-set-color]');if(!node)return;activeBinder().color=node.dataset.setColor;activeBinder().customColor='';persist();render();});
  $('binderModalColors').addEventListener('click',e=>{const node=e.target.closest('[data-modal-color]');if(!node)return;pendingBinderColor=node.dataset.modalColor;renderPicker('binderModalColors',pendingBinderColor,'modal-color');});
  $('binderForm').addEventListener('submit',e=>{
    e.preventDefault();if(denyWrite())return;const name=String(new FormData(e.target).get('binderName')||'').trim();if(!name){toast('Informe o nome do fichário.','error');return;}
    const n=Number($('binderGridSize').value);if(![1,2,3,4].includes(n))return;const oldState=state,oldSpread=spreadIndex;state={...state,binders:state.binders.slice()};
    if(binderMode==='edit'){const b=activeBinder(),next={...b,name,color:pendingBinderColor};if(b.color!==pendingBinderColor)next.customColor='';if(gridSize(b)!==n){if(!window.confirm('Alterar o tamanho reorganiza a divisão das páginas, preservando todas as cartas e sua ordem. Continuar?')){state=oldState;return;}try{next.slots=resizeSlots(b,n);}catch(err){state=oldState;toast(err.message,'error');return;}next.gridSize=n;spreadIndex=0;}state.binders[state.binders.indexOf(b)]=next;}
    else {if(state.binders.length>=50){state=oldState;toast('Limite de 50 fichários atingido.','error');return;}const b={id:uid(),name,color:pendingBinderColor,gridSize:n,slots:blankSlots(n*n*4)};state.binders.push(b);state.activeBinderId=b.id;spreadIndex=0;}
    if(!persist()){state=oldState;spreadIndex=oldSpread;return;}collectionUndo=null;    closeModal('binderDialog');render();toast(binderMode==='edit'?'Fichário atualizado.':'Novo fichário criado.');
  });
  $('deleteBinderButton').addEventListener('click',()=>deleteBinder(activeBinder().id));
  $('pageDots').addEventListener('click',e=>{const dot=e.target.closest('[data-jump]');if(!dot||animating)return;spreadIndex=Number(dot.dataset.jump);render();});
  $('bookPerspective').addEventListener('click',e=>{const slot=e.target.closest('.pocket-slot');if(slot && !animating)chooseSlot(Number(slot.dataset.slot));});
  $('bookPerspective').addEventListener('pointerover',e=>{const slot=e.target.closest('.pocket-slot.is-filled');if(!slot||slot.contains(e.relatedTarget))return;const c=activeBinder().slots[Number(slot.dataset.slot)];if(c){const im=slot.querySelector('.card-mini img');showPreview(c,e.clientX,e.clientY,im?.complete&&im.naturalWidth>0?(im.currentSrc||im.src):'');}});
  $('bookPerspective').addEventListener('pointermove',e=>{if(!$('hoverPreview').classList.contains('visible'))return;const slot=e.target.closest('.pocket-slot.is-filled');const c=slot&&activeBinder().slots[Number(slot.dataset.slot)],im=slot?.querySelector('.card-mini img');if(c&&im?.complete&&im.naturalWidth>0)showPreview(c,e.clientX,e.clientY,im.currentSrc||im.src);else movePreview(e.clientX,e.clientY);});
  $('bookPerspective').addEventListener('pointerout',e=>{const slot=e.target.closest('.pocket-slot.is-filled');if(slot && !slot.contains(e.relatedTarget))hidePreview();});
  $('bookPerspective').addEventListener('dragstart',e=>{const node=e.target.closest('.pocket-slot.is-filled');if(accountReadOnly){e.preventDefault();return;}if(!node||animating)return;e.dataTransfer.setData('text/plain',node.dataset.slot);e.dataTransfer.effectAllowed='move';hidePreview();});
  $('bookPerspective').addEventListener('dragover',e=>{const node=e.target.closest('.pocket-slot');if(!node)return;e.preventDefault();e.dataTransfer.dropEffect='move';node.classList.add('drag-over');});
  $('bookPerspective').addEventListener('dragleave',e=>{const node=e.target.closest('.pocket-slot');if(node && !node.contains(e.relatedTarget))node.classList.remove('drag-over');});
  $('bookPerspective').addEventListener('drop',e=>{
    const node=e.target.closest('.pocket-slot');if(!node)return;e.preventDefault();document.querySelectorAll('.drag-over').forEach(n=>n.classList.remove('drag-over'));
    const from=Number(e.dataTransfer.getData('text/plain')),to=Number(node.dataset.slot),slots=activeBinder().slots;
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=slots.length||to>=slots.length||!slots[from]||from===to)return;
    if(moveCard(from,to))toast('Cartas reorganizadas.');
  });
  $('searchTab').addEventListener('click',()=>switchTab('search'));
  $('manualTab').addEventListener('click',()=>switchTab('manual'));
  for(const id of ['filterSet','filterNumber'])$(id).addEventListener('input',renderSearchResults);
  $('filterLanguage').addEventListener('change',()=>catalogMode==='conventional'&&searchResults.length?searchConventional():renderSearchResults());
  $('mypCatalogSearch').addEventListener('click',searchPrimary);
  $('conventionalCatalogSearch').addEventListener('click',searchConventional);
  $('searchInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();searchPrimary();}});
  $('catalogGame').addEventListener('change',()=>searchDebounced($('searchInput').value));
  $('searchInput').addEventListener('input',e=>searchDebounced(e.target.value));
  $('searchResults').addEventListener('error',handleMypResultImageError,true);
  $('searchResults').addEventListener('load',handleMypResultImageLoad,true);
  $('searchResults').addEventListener('click',e=>{const node=e.target.closest('[data-result]');const result=node&&searchResults[Number(node.dataset.result)];if(!result)return;if(result.mypCatalog){void selectMypResult(node,result);return;}addCard(regularResultCard(result));});
  for(const mode of ['manual','edit']){$(mode+'ArtFile').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;const form=$(mode+'Form'),submit=form.querySelector('button[type=submit]');if(submit)submit.disabled=true;try{setArtDraft(mode,await compressCardArt(file));form.elements.namedItem('imageLarge').value='';}catch(err){toast(err.message||'Imagem inválida.','error');}finally{if(submit)submit.disabled=false;}});}
 $('restoreArt').addEventListener('click',()=>{const c=activeBinder().slots[activeDetailSlot];if(!c?.originalArt){toast('Não há imagem original registrada.','error');return;}if(privateArt(c.originalArt.large,'cards')||privateArt(c.originalArt.small,'cards')){toast('Imagem original indisponível. Sincronize ou recupere o arquivo original antes de restaurar.','error');return;}setArtDraft('edit',c.originalArt.large||c.originalArt.small);artDraft.edit='restore';$('editForm').elements.namedItem('imageLarge').value='';});
 $('manualForm').addEventListener('submit',e=>{
    e.preventDefault();const data=new FormData(e.target);const raw=Object.fromEntries(data.entries());
    if(raw.imageLarge && !safeUrl(raw.imageLarge)){toast('Use uma URL de imagem com HTTPS.','error');return;}
    raw.imageLarge=raw.imageLarge||artDraft.manual||'';const c=cleanCard({...raw,id:uid(),imageSmall:raw.imageLarge,priceBrl:raw.priceBrl||null,language:raw.language||'Não informado',condition:raw.condition||'Não informada',gradient:COLORS[activeBinder().color].tone});
    if(!c){toast('Informe o nome da carta.','error');return;}addCard(c);
  });
  $('detailsContent').addEventListener('click',e=>{
    if(e.target.closest('#mypLookup'))mypLookup();
    if(e.target.closest('#mypManual'))mypManual();
    if(e.target.closest('#mypShowWidget'))mypWidget(activeBinder().slots[activeDetailSlot]);
    if(e.target.closest('#mypClear')){if(denyWrite())return;const c=activeBinder().slots[activeDetailSlot],old=c.myp;c.myp=null;if(!persist())c.myp=old;render();renderDetails();}
    if(e.target.closest('#editCardButton'))startEdit();
    if(e.target.closest('#flipCardFace')){detailBack=!detailBack;renderDetails();}
    if(e.target.closest('#removeCardButton')){
      if(denyWrite())return;
      const c=activeBinder().slots[activeDetailSlot];if(!c||!window.confirm(`Remover "${c.name}" deste espaço?`))return;
      activeBinder().slots[activeDetailSlot]=null;persist();closeModal('detailsDialog');render();toast('Carta removida.');
    }
  });
  $('editForm').addEventListener('submit',e=>{
    e.preventDefault();if(denyWrite())return;const c=activeBinder().slots[activeDetailSlot];if(!c)return;const data=new FormData(e.target),next=Object.fromEntries(data.entries());
    if(next.imageLarge && !safeUrl(next.imageLarge)){toast('Use uma URL de imagem com HTTPS.','error');return;}
    const previous={...c};if(['name','setName','collectorNumber'].some(k=>String(next[k]||'').trim()!==c[k])){c.myp=null;c.setCode='';}for(const field of ['name','setName','collectorNumber','condition','language'])c[field]=String(next[field]||'').trim();
    c.priceBrl=next.priceBrl!==''&&next.priceBrl!==undefined?Number(next.priceBrl):null;
    c.acquisitionBrl=mypNumber(next.acquisitionBrl);
    if(c.myp&&(c.language!==previous.language||data.has('foil')!==previous.foil))c.myp=null;
    c.foil=data.has('foil');
    if(next.imageLarge)applyCardArt(c,safeUrl(next.imageLarge));else if(artDraft.edit==='restore')applyCardArt(c,'',true);else if(artDraft.edit)applyCardArt(c,artDraft.edit);
    if(c.demo && (c.imageLarge||c.setName!=='Carta ilustrativa · Demonstração'||c.acquisitionBrl!=null||mypNumber(c.priceBrl)!=null))c.demo=false;
    if(!persist()){Object.assign(c,previous);return;}closeModal('editDialog');render();toast('Informações atualizadas.');
  });
  document.addEventListener('keydown',e=>{
    if([...document.querySelectorAll('dialog')].some(d=>d.open))return;
    const tag=document.activeElement?.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
    if(e.key==='Escape'&&focusBinder){toggleFocus();return;}if(e.key==='ArrowRight')turn(1);if(e.key==='ArrowLeft')turn(-1);
  });
  document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();}));
}
iconize();render();setupEvents();

// A single transaction for both HTML and WebGL drag-and-drop.
function moveCard(from,to){
  if(denyWrite())return false;
  const b=activeBinder(), slots=b.slots;
  if(animating || !Number.isInteger(from) || !Number.isInteger(to) || from<0 || to<0 || from>=slots.length || to>=slots.length || from===to || !slots[from]) return false;
  const source=slots[from], destination=slots[to] || null;
  const updated=slots.slice();
  updated[from]=destination;
  updated[to]=source;
  b.slots=updated;
  activeDetailSlot=null;
  persist();render();
  return true;
}
let physicalTurn = d=>{if(spreadIndex+d>=0&&spreadIndex+d<spreadCount(activeBinder())){spreadIndex+=d;render();}};
window.cardfolioCloud={setReadOnly:locked=>{accountReadOnly=!!locked;if(locked){for(const id of ['addDialog','editDialog','binderDialog'])closeModal(id);}},snapshot:()=>JSON.parse(JSON.stringify(state)),summary:()=>{const s=collectionStats(state.binders);return {binders:s.binders,cards:s.cards,occupied:s.occupied,capacity:s.capacity};},guest:()=>loadState(),clean:cleanLibrary,empty:()=>({version:2,activeBinderId:'binder-main',binders:[{id:'binder-main',name:'Minha coleção',color:'violet',gridSize:3,slots:blankSlots()}]}),canReplace:()=>!animating&&!mypBusy,replace:(library,writer)=>{
  const viewing=$('detailsDialog').open, oldBinder=activeBinder(), oldCard=viewing?oldBinder.slots[activeDetailSlot]:null;
  const remote=!!cloudWriter;state=cleanLibrary(library);cloudWriter=writer;
  if(remote&&state.binders.some(b=>b.id===oldBinder.id))state.activeBinderId=oldBinder.id;
  if(!remote)spreadIndex=0;
  if(viewing){const matches=[];if(oldCard)for(const b of state.binders) b.slots.forEach((c,i)=>{if(c?.id===oldCard.id)matches.push({b,i});});
    if(matches.length===1){const {b,i}=matches[0];state.activeBinderId=b.id;activeDetailSlot=i;spreadIndex=Math.floor(i/perSpread(b));render();if(JSON.stringify(oldCard)===JSON.stringify(b.slots[i])&&$('detailSlotNumber'))$('detailSlotNumber').textContent=String(i+1).padStart(3,'0');else renderDetails();return;}
    closeModal('detailsDialog');activeDetailSlot=null;toast('Carta removida ou não identificada na atualização remota.');
  }render();},download:library=>{const a=document.createElement('a');const url=URL.createObjectURL(new Blob([JSON.stringify(library,null,2)],{type:'application/json'}));a.href=url;a.download='cardfolio-pendente.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}};
window.cardfolio={binder:activeBinder,spread:()=>spreadIndex,viewPages:()=>viewPages,select:chooseSlot,preview:showPreview,hide:hidePreview,render:()=>render(),move:moveCard,busy:v=>animating=v,commit:d=>{spreadIndex+=d;render();},attach:(refresh,turner)=>{const old=render;render=()=>{old();refresh();};physicalTurn=turner;render();}};
$('scenePrev').onclick=()=>physicalTurn(-1);$('sceneNext').onclick=()=>physicalTurn(1);
