window.multiSearch=async(game,q,signal,lang="")=>{
 const get=async u=>{const r=await fetch(u,{signal});if(!r.ok)throw Error('Catálogo indisponível (HTTP '+r.status+'). Use o cadastro manual.');return r.json();};
 const expanded={"star-wars-unlimited":"Star Wars: Unlimited","riftbound":"Riftbound","gundam":"Gundam Card Game","union-arena":"Union Arena","weiss":"Weiss Schwarz"};
 if(game==='weiss'||game==='other')throw Error('Catálogo automático ainda não conectado. Use Cadastro manual.');
 if(expanded[game]){const r=await fetch('/api/catalog-search?'+new URLSearchParams({game,q}),{signal});const body=await r.json();if(!r.ok)throw Error(body.error||'Catálogo indisponível.');return body.data.map(c=>({...c,game:expanded[game]}));}
 const e=encodeURIComponent(q), names={pokemon:'Pokémon',yugioh:'Yu-Gi-Oh!',onepiece:'One Piece',lorcana:'Disney Lorcana'};
 const card=(name,setName,collectorNumber,image,rarity)=>({name,game:names[game],setName,collectorNumber,imageSmall:image,imageLarge:image,rarity,language:'Inglês'});
 if(game==='pokemon'){const locale=['pt','en','ja','es','fr','de','it'].includes(lang)?lang:'en';const d=await get('https://api.tcgdex.net/v2/'+locale+'/cards?name='+e);return Promise.all(d.slice(0,16).map(async c=>{const x=await get('https://api.tcgdex.net/v2/'+locale+'/cards/'+encodeURIComponent(c.id)).catch(err=>{if(signal?.aborted)throw err;return c;});const base=x.image||c.image;const result=card(x.name,x.set?.name,x.localId||c.localId,base?base+'/high.webp':'',x.rarity);result.language=({pt:'Português',en:'Inglês',ja:'Japonês',es:'Espanhol',fr:'Francês',de:'Alemão',it:'Italiano'})[locale];if(base)result.imageSmall=base+'/low.webp';return result;}));}
 if(game==='yugioh'){const r=await fetch('/api/legacy-search?'+new URLSearchParams({game,q,lang}),{signal});const body=await r.json();if(!r.ok)throw Error(body.error||'Catálogo indisponível.');return body.data.map(c=>({...c,game:names[game]}));}
 if(game==='onepiece'){const d=await get('https://optcgapi.com/api/allSetCards/');return d.filter(c=>c.card_name?.toLowerCase().includes(q.toLowerCase())).slice(0,24).map(c=>card(c.card_name,c.set_name,c.card_set_id,c.card_image,c.rarity));}
 if(game==='lorcana'){const d=await get('https://api.lorcana-api.com/cards/fetch?search='+encodeURIComponent('name~'+q));return (Array.isArray(d)?d:[]).slice(0,24).map(c=>card(c.Name,c.Set_Name,c.Card_Num,c.Image,c.Rarity));}
 throw Error('Este jogo ainda não tem catálogo conectado. Use Cadastro manual.');
};
