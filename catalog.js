window.multiSearch=async(game,q,signal)=>{
 const get=async u=>{const r=await fetch(u,{signal});if(!r.ok)throw Error('Catálogo indisponível (HTTP '+r.status+'). Use o cadastro manual.');return r.json();};
 const e=encodeURIComponent(q), names={pokemon:'Pokémon',yugioh:'Yu-Gi-Oh!',digimon:'Digimon',onepiece:'One Piece',lorcana:'Disney Lorcana'};
 const card=(name,setName,collectorNumber,image,rarity)=>({name,game:names[game],setName,collectorNumber,imageSmall:image,imageLarge:image,rarity,language:'Inglês'});
 if(game==='pokemon'){const d=await get('https://api.tcgdex.net/v2/en/cards?name='+e);return Promise.all(d.slice(0,16).map(async c=>{const x=await get('https://api.tcgdex.net/v2/en/cards/'+encodeURIComponent(c.id)).catch(err=>{if(signal?.aborted)throw err;return c;});const base=x.image||c.image;const result=card(x.name,x.set?.name,x.localId||c.localId,base?base+'/high.webp':'',x.rarity);if(base)result.imageSmall=base+'/low.webp';return result;}));}
 if(game==='yugioh'){const d=await get('https://db.ygoprodeck.com/api/v7/cardinfo.php?fname='+e);return d.data.slice(0,12).flatMap(c=>(c.card_sets?.length?c.card_sets:[{}]).slice(0,4).map(s=>card(c.name,s.set_name,s.set_code,c.card_images?.[0]?.image_url,s.set_rarity))).slice(0,24);}
 if(game==='digimon'){const d=await get('https://digimoncard.io/api-public/search.php?n='+e);return (Array.isArray(d)?d:[]).slice(0,24).map(c=>card(c.name,c.set_name,c.cardnumber,c.image_url,c.rarity));}
 if(game==='onepiece'){const d=await get('https://optcgapi.com/api/allSetCards/');return d.filter(c=>c.card_name?.toLowerCase().includes(q.toLowerCase())).slice(0,24).map(c=>card(c.card_name,c.set_name,c.card_set_id,c.card_image,c.rarity));}
 if(game==='lorcana'){const d=await get('https://api.lorcana-api.com/cards/fetch?search='+encodeURIComponent('name~'+q));return (Array.isArray(d)?d:[]).slice(0,24).map(c=>card(c.Name,c.Set_Name,c.Card_Num,c.Image,c.Rarity));}
 throw Error('Este jogo ainda não tem catálogo conectado. Use Cadastro manual.');
};
