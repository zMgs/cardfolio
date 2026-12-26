const {permit}=require('../server/catalog-budget');
const {image:mypImage}=require('../server/myp-image');
const {swuImage}=require('../server/catalog-normalize');
// Restricted image relay for catalogs that do not send CORS headers.
// SBrauble: only public Pokemon and One Piece card-image directories.
const hosts = new Set(['tcgplayer-cdn.tcgplayer.com','product-images.tcgplayer.com','images.apitcg.com','optcgapi.com','www.optcgapi.com','assets.tcgdex.net','images.ygoprodeck.com','images.ygoprodeck.com','cards.scryfall.io','world.digimoncard.com','digimoncard.io','images.digimoncard.io','api.lorcana-api.com','lorcana-api.com','cdn.lorcana-api.com','en.onepiece-cardgame.com','www.onepiece-cardgame.com','onepiece-cardgame.com']);
function allowedImage(u,raw){
 if(u.protocol!=='https:'||u.port||u.username||u.password)return false;
 if(u.hostname==='cdn.swu-db.com')return swuImage(raw)===raw&&u.href===raw;
 if(u.hostname==='images.pokemontcg.io')return u.href===raw&&!u.search&&!u.hash&&/^\/(?:mcd19\/6|mcd21\/25)(?:_hires)?\.png$/.test(u.pathname);
 if(u.hostname==='cmsassets.rgpub.io')return u.href===raw&&!u.search&&!u.hash&&/^\/sanity\/images\/dsfx7636\/game_data_live\/[a-f0-9]{40}-[0-9]+x[0-9]+\.(?:png|jpg|webp)$/.test(u.pathname);
 if(u.hostname==='img.cardcorpus.com')return u.href===raw&&!u.search&&!u.hash&&/^\/s1\/(?:240|480|960)\/[a-f0-9]{32}\.avif$/.test(u.pathname);
 if(u.hostname==='img.mypcards.com')return mypImage(raw)===raw&&u.href===raw;
 if(u.hostname==='repositorio.sbrauble.com')return raw.length<=512&&u.href===raw&&!u.search&&!u.hash&&/^\/arquivos\/in\/(?:pokemon_bkp\/cd|onepiece)\/[0-9]+\/[A-Za-z0-9_-]+\.(?:[Jj][Pp][Ee]?[Gg]|[Pp][Nn][Gg]|[Ww][Ee][Bb][Pp])$/.test(u.pathname);
 return hosts.has(u.hostname);
}
module.exports=async function(req,res){
 if(req.method!=='GET')return res.status(405).end();
 if(req.query?.resolve==='1')return require('../server/art-lookup').handler(req,res);
 let u;try{if(typeof req.query?.url!=='string'||req.query.url.length>2048)throw Error();u=new URL(req.query.url);if(!allowedImage(u,req.query.url))throw Error();}catch{return res.status(400).end('Unsupported image host');}
 if(!await permit('image',res))return;
 try{const r=await fetch(u,{redirect:'error',signal:AbortSignal.timeout(8000)});const type=r.headers.get('content-type')?.split(';')[0];if(!r.ok||!['image/jpeg','image/png','image/webp','image/gif','image/avif'].includes(type))return res.status(502).end('Image unavailable');const reader=r.body.getReader();let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>5*1024*1024){await reader.cancel();return res.status(413).end();}chunks.push(Buffer.from(value));}res.setHeader('Content-Type',type);res.setHeader('Cache-Control','public, max-age=86400, s-maxage=604800');res.setHeader('X-Content-Type-Options','nosniff');return res.send(Buffer.concat(chunks));}catch{return res.status(502).end('Image unavailable');}
};
