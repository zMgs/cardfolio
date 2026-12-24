const {permit}=require('../server/catalog-budget');
const cache=new Map(), calls=[];let pending=0;
module.exports=async(req,res)=>{
 if(req.method!=='GET')return res.status(405).end();
 const q=req.query?.q;if(typeof q!=='string'||!q.trim()||q.length>120)return res.status(400).json({error:'Nome inválido'});
 const key=q.trim().toLowerCase(), hit=cache.get(key), now=Date.now();
 if(hit&&now-hit.time<300000)return res.status(200).json(hit.data);
 while(calls.length&&now-calls[0]>=60000)calls.shift();
 if(calls.length>=8||pending>=2)return res.status(429).json({error:'Aguarde um minuto e tente novamente.'});
 calls.push(now);pending++;
 try{if(!await permit('myp',res))return;const headers={Accept:'application/json'};if(process.env.MYPCARDS_API_TOKEN)headers['X-Api-Token']=process.env.MYPCARDS_API_TOKEN;
 const r=await fetch('https://mypcards.com/api/v1/magic/carta/'+encodeURIComponent(q.trim()),{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)return res.status(r.status===429?429:502).json({error:'Consulta MYP Cards indisponível (HTTP '+r.status+').'});
 const body=await r.json();if(!Array.isArray(body.cards))throw Error('Formato inesperado');
 const data={cards:body.cards.map(c=>({internal_code:c.internal_code,card_code:c.card_code,name_pt:c.name_pt,name_en:c.name_en,edition_pt:c.edition_pt,edition_en:c.edition_en,edition_code:c.edition_code,deck_labels:c.deck_labels,min_price:c.min_price,avg_price:c.avg_price,prices:Array.isArray(c.prices)?c.prices.map(p=>({language:p.language,printing:p.printing,min_price:p.min_price})):[]})),checkedAt:new Date().toISOString()};
 if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(key,{time:now,data});return res.status(200).json(data);
 }catch(e){return res.status(502).json({error:'Não foi possível consultar MYP Cards.'});}finally{pending--;}
};
