const {permit}=require('../server/catalog-budget');
const cache=new Map(), calls=[];let pending=0;
const games={"magic":"magic","pokemon":"pokemon","onepiece":"onepiece","yugioh":"yugioh","digimon":"digimon","lorcana":"lorcana","flesh-and-blood":"fab","star-wars-unlimited":"swunlimited","riftbound":"riftbound","gundam":"gundam","union-arena":"unionarena","cardfight-vanguard":"vanguard","dragon-ball-super-masters":"dbsmasters","dragon-ball-super-fusion-world":"dbsfusion","weiss":"weissschwarz"};
const {image}=require('../server/myp-image');
function imageStatus(cards){
 const out={provided:0,accepted:0,missing:0,rejected:0,reasons:{}};
 for(const c of cards)for(const v of [c.img_pt,c.img_en]){
  if(v==null||v===''){out.missing++;continue;}
  out.provided++;if(image(v)){out.accepted++;continue;}out.rejected++;
  let reason='invalid';
  try{const u=new URL(v);reason=u.hostname==='img.mypcards.com'?'official_cdn_format':'other_host';}catch{}
  out.reasons[reason]=(out.reasons[reason]||0)+1;
 }
 return out;
}
module.exports=async(req,res)=>{
 if(req.method!=='GET')return res.status(405).end();
 const q=req.query?.q;if(typeof q!=='string'||!q.trim()||q.length>120)return res.status(400).json({error:'Nome inválido'});
 const catalog=req.query?.catalog==='1',game=req.query?.game??'magic';
 if(!Object.hasOwn(games,game)||(!catalog&&game!=='magic')||(catalog&&(q.trim().length<3||!process.env.MYPCARDS_API_KEY)))return res.status(catalog&&Object.hasOwn(games,game)&&!process.env.MYPCARDS_API_KEY?503:400).json({error:'Consulta MYP indisponível ou inválida.'});
 const key=JSON.stringify([catalog,game,q.trim()]), hit=cache.get(key), now=Date.now();
 if(hit&&now-hit.time<300000)return res.status(200).json(hit.data);
 while(calls.length&&now-calls[0]>=60000)calls.shift();
 if(calls.length>=8||pending>=2)return res.status(429).json({error:'Aguarde um minuto e tente novamente.'});
 calls.push(now);pending++;
 try{if(!await permit('myp',res))return;const headers={Accept:'application/json'};const token=process.env.MYPCARDS_API_KEY||process.env.MYPCARDS_API_TOKEN;if(token)headers['X-Api-Token']=token;
 const r=await fetch('https://mypcards.com/api/v1/'+games[game]+'/carta/'+encodeURIComponent(q.trim()),{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)return res.status(r.status===429?429:502).json({error:'Consulta MYP Cards indisponível (HTTP '+r.status+').'});
 if(catalog&&(r.headers?.get('X-Rate-Limit-Limit')!=='60'||r.headers?.has('X-Api-Token-Notice')))return res.status(503).json({error:'Autenticação MYP não confirmada.'});
 const body=await r.json();if(!Array.isArray(body.cards))throw Error('Formato inesperado');
 const data={cards:body.cards.map(c=>({internal_code:c.internal_code,card_code:c.card_code,name_pt:c.name_pt,name_en:c.name_en,edition_pt:c.edition_pt,edition_en:c.edition_en,edition_code:c.edition_code,deck_labels:c.deck_labels,tcg_productId:catalog&&Number.isSafeInteger(Number(c.tcg_productId))&&Number(c.tcg_productId)>0?Number(c.tcg_productId):null,img_pt:catalog?image(c.img_pt):undefined,img_en:catalog?image(c.img_en):undefined,min_price:c.min_price,avg_price:c.avg_price,prices:Array.isArray(c.prices)?c.prices.map(p=>({language:p.language,printing:p.printing,min_price:p.min_price})):[]})),checkedAt:new Date().toISOString(),...(catalog?{imageStatus:imageStatus(body.cards)}:{})};
 if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(key,{time:now,data});return res.status(200).json(data);
 }catch(e){return res.status(502).json({error:'Não foi possível consultar MYP Cards.'});}finally{pending--;}
};
