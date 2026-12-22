// The database stores private object references; the UI and portable backups use JPEG data URLs.
// Objects are immutable, content-addressed, scoped to the authenticated user's folder.
export const BUCKET='cardfolio-images';
const prefix='cf-image:v1:';
const jpeg=/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clone=x=>JSON.parse(JSON.stringify(x));
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
function bytesFrom(data){const match=jpeg.exec(data);if(!match)throw Error('JPEG inválido');const bytes=Uint8Array.from(atob(match[1]),c=>c.charCodeAt(0));if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)throw Error('JPEG inválido');return bytes;}
function dataFrom(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return 'data:image/jpeg;base64,'+btoa(s);}
function fields(library){const out=[];for(const b of library.binders||[]){out.push([b,'coverImage','covers',499999]);for(const c of b.slots||[]){if(!c)continue;for(const k of ['imageSmall','imageLarge','imageBack'])out.push([c,k,'cards',180000]);if(c.originalArt)for(const k of ['small','large'])out.push([c.originalArt,k,'cards',180000]);}}return out;}
async function pool(items,worker){let next=0;await Promise.all(Array.from({length:Math.min(4,items.length)},async()=>{while(next<items.length)await worker(items[next++]);}));}
export function imageStorage(client,owner,report=()=>{}){
 if(!uuid.test(owner))throw Error('Conta inválida');
 const bucket=client.storage.from(BUCKET), known=new Map(), cached=new Map();
 let retired=new Set();
 async function refreshRetired(){
   if(!client.rpc)return; // legacy test adapter only
   const {data,error}=await client.rpc("cardfolio_image_retired_paths");if(error||!Array.isArray(data))throw Error("Não foi possível verificar arquivos aposentados");
   const next=new Set(data);if(data.some(p=>!retired.has(p)))known.clear();retired=next;for(const p of retired)cached.delete(p);
 }
 const pathFor=(kind,digest)=>{let n=0,p;do{p=`${owner}/${kind}/${digest}${n?"-"+n:""}.jpg`;n++;}while(retired.has(p));return p;};
 function pathFrom(ref,kind){const path=ref.slice(prefix.length);if(!path.startsWith(`${owner}/${kind}/`)||!(/^[a-f0-9]{64}(-[1-9][0-9]*)?\.jpg$/.test(path.split('/').at(-1)))||path.split('/').length!==3)throw Error('Referência de imagem inválida ou de outra conta');return path;}
 async function read(path,limit){
   let job=cached.get(path);
   if(!job){job=(async()=>{const {data,error}=await bucket.download(path);if(error||!data)throw Error('Imagem privada indisponível');if(data.size>375000)throw Error('Imagem privada excede o limite');const bytes=new Uint8Array(await data.arrayBuffer());const result=dataFrom(bytes);bytesFrom(result);if(await hash(bytes)!==path.split('/').at(-1).slice(0,64))throw Error('Imagem privada corrompida');return result;})();cached.set(path,job);job.catch(()=>cached.delete(path));}
   const result=await job;if(result.length>limit)throw Error('Imagem privada excede o limite do campo');return result;
 }
 async function store(value,kind,limit){
   if(value.length>limit)throw Error('Imagem excede o limite do campo');
   const key=kind+':'+value;let job=known.get(key);if(job){const ref=await job;if(!retired.has(ref.slice(prefix.length)))return ref;known.delete(key);}
   job=(async()=>{const bytes=bytesFrom(value),digest=await hash(bytes),path=pathFor(kind,digest);if(!cached.has(path)){
     // A duplicate or uncertain response is safe only if the authorized download matches.
     try{await bucket.upload(path,new Blob([bytes],{type:'image/jpeg'}),{contentType:'image/jpeg',upsert:false,cacheControl:'3600'});}catch{/* verify below */}
     const verified=await read(path,limit);if(verified!==value)throw Error('Imagem não verificada');
   }else if(await read(path,limit)!==value)throw Error('Imagem não verificada');
   return prefix+path;})();known.set(key,job);job.catch(()=>known.delete(key));return job;
 }
 async function decode(library){const copy=clone(library);const jobs=fields(copy).filter(([o,k])=>typeof o[k]==='string'&&o[k].startsWith(prefix));for(const [obj,k,kind] of jobs)pathFrom(obj[k],kind);await pool(jobs,async([obj,k,kind,limit])=>{const v=obj[k],path=pathFrom(v,kind),data=await read(path,limit);obj[k]=data;known.set(kind+':'+data,Promise.resolve(v));});return copy;}
 async function encode(library){const copy=clone(library);let total=0,done=0,failed=0;const jobs=fields(copy).filter(([o,k])=>typeof o[k]==='string'&&jpeg.test(o[k]));total=jobs.length;
   if(total){try{await refreshRetired();}catch{return {library:copy,stats:{total,done:0,failed:total}};}}
   if(total)report({phase:'upload',total,done,failed});
   await pool(jobs,async([obj,k,kind,limit])=>{try{obj[k]=await store(obj[k],kind,limit);done++;}catch{failed++;}report({phase:'upload',total,done,failed});});
   return {library:copy,stats:{total,done,failed}};
 }
 return {encode,decode};
}
