// Exact public SWU card images and bounded catalog normalization. No network.
const swuPattern=/^https:\/\/cdn\.swu-db\.com\/images\/cards\/([A-Z0-9]{2,8})\/([A-Z0-9]{1,8})(-b)?\.png$/;
function swuImage(v){return typeof v==='string'&&v.length<=200&&swuPattern.test(v)&&!/\s/.test(v)?v:'';}
function swuFace(v,set,num,back=false){const art=swuImage(v),m=swuPattern.exec(art);const n=s=>String(s).replace(/^0+(?=\d)/,'');return m&&m[1]===set&&n(m[2])===n(num)&&!!m[3]===back?art:'';}
const sets={SOR:'Spark of Rebellion',SHD:'Shadows of the Galaxy',TWI:'Twilight of the Republic',JTL:'Jump to Lightspeed',LOF:'Legends of the Force',IBH:'Intro Battle: Hoth',SEC:'Secrets of Power',LAW:'A Lawless Time',ASH:'Ashes of the Empire',HMW:'Homeworlds'};
function swuRows(body){
 if(!Array.isArray(body?.data))throw Error('SWU format');
 const result=[],seen=new Set();
 for(const c of body.data.slice(0,500)){
  if(!c||typeof c.Name!=='string'||!c.Name.trim()||typeof c.Set!=='string'||!/^[A-Z0-9]{2,8}$/.test(c.Set)||!['string','number'].includes(typeof c.Number))continue;
  const num=String(c.Number);if(!/^[A-Z0-9]{1,8}$/.test(num))continue;
  const key=c.Set+'_'+num;if(seen.has(key))continue;seen.add(key);
  const art=swuFace(c.FrontArt,c.Set,num),back=swuFace(c.BackArt,c.Set,num,true);
  const variant=typeof c.VariantType==='string'?c.VariantType.slice(0,30):'';
  result.push({name:(c.Name+(typeof c.Subtitle==='string'&&c.Subtitle?' — '+c.Subtitle:'')).slice(0,120),setName:sets[c.Set]||c.Set,setCode:c.Set,collectorNumber:num,rarity:[typeof c.Rarity==='string'?c.Rarity:'',variant&&variant!=='Normal'?variant:''].filter(Boolean).join(' · ').slice(0,50),imageSmall:art,imageLarge:art,imageBack:back,language:'Inglês',foil:/foil/i.test(variant)});
  if(result.length>=100)break;
 }
 if(body.data.length&&!result.length)throw Error('SWU identity');
 return result;
}
function apiArt(v){if(typeof v!=='string'||v.length>512||/[\s\\?#%]/.test(v)||v.includes('..'))return '';return /^https:\/\/(?:tcgplayer-cdn\.tcgplayer\.com|product-images\.tcgplayer\.com|images\.apitcg\.com)\/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp)$/i.test(v)?v:'';}
function apiRows(body,game){
 if(!Array.isArray(body?.data)||body.success===false)throw Error('APITCG format');
 const rows=[];
 for(const c of body.data.slice(0,100)){
  if(!c||typeof c.name!=='string'||!c.name.trim()||(c.type&&c.type!=='card')||(c.tcg?._id&&c.tcg._id!==game))continue;
  const number=c.code||c.cardNumber||c.attributes?.Number||c.attributes?.number;
  const i=Array.isArray(c.images)?c.images[0]:null;
  const small=apiArt(i?.small)||apiArt(i?.medium)||apiArt(i?.large),large=apiArt(i?.large)||apiArt(i?.medium)||small;
  rows.push({name:c.name.slice(0,120),setName:c.set?.name,setCode:c.set?.code,collectorNumber:number,rarity:c.attributes?.Rarity||c.attributes?.rarity,imageSmall:small,imageLarge:large,language:'Não informado'});
 }
 return rows;
}
module.exports={swuImage,swuRows,apiArt,apiRows};
