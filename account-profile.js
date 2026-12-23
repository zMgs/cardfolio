// Private presentation data, never used for authorization or library ownership.
export const AVATAR_LIMIT=100000;
export function cleanName(v){return typeof v==='string'?Array.from(v.trim().replace(/\s+/g,' ')).slice(0,80).join(''):'';}
export function validAvatar(v){return typeof v==='string'&&v.length<=AVATAR_LIMIT&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);}
export function googlePhoto(user){
 const linked=user?.identities?.find(x=>x.provider==='google');
 if(!linked&&!user?.app_metadata?.providers?.includes('google'))return '';
 const data=linked?.identity_data,meta=user?.user_metadata;
 for(const v of [data?.avatar_url,data?.picture,meta?.avatar_url,meta?.picture]){try{const u=new URL(v);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^lh[0-9]+\.googleusercontent\.com$/.test(u.hostname))return u.href;}catch{}}
 return '';
}
export function profileView(user,row){
 const name=cleanName(row?.display_name)||cleanName(user?.user_metadata?.name)||cleanName(user?.user_metadata?.full_name)||'Colecionador';
 const google=googlePhoto(user),mode=row?.avatar_mode==='custom'&&validAvatar(row.avatar_data)?'custom':row?.avatar_mode==='google'?'google':'initials';
 const providers=Array.isArray(user?.identities)?user.identities.map(x=>x.provider):Array.isArray(user?.app_metadata?.providers)?user.app_metadata.providers:[];
 return {name,mode,custom:mode==='custom'?row.avatar_data:null,google,photo:mode==='custom'?row.avatar_data:mode==='google'?google:'',initials:Array.from(name.split(' ').slice(0,2).map(x=>Array.from(x)[0]).join('').toUpperCase()).slice(0,2).join(''),email:user?.email||'',verified:!!user?.email_confirmed_at,emailLinked:providers.includes('email'),googleLinked:providers.includes('google')};
}
export function profilePayload(owner,name,mode,custom){
 const n=cleanName(name);if(!owner||!n||!['initials','google','custom'].includes(mode)||(mode==='custom'&&!validAvatar(custom)))throw Error('Perfil inválido');
 return {user_id:owner,display_name:n,avatar_mode:mode,avatar_data:mode==='custom'?custom:null};
}
export async function compressAvatar(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024)throw Error('Use JPG, PNG ou WebP de até 5 MB.');
 const url=URL.createObjectURL(file);try{const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Imagem inválida.'));img.src=url;});
 if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>20000000)throw Error('Imagem excede 20 megapixels.');
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');const side=Math.min(img.naturalWidth,img.naturalHeight);ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,256,256);
 for(const q of [.82,.65,.45]){const v=canvas.toDataURL('image/jpeg',q);if(validAvatar(v))return v;}throw Error('Imagem muito grande.');
 }finally{URL.revokeObjectURL(url);}
}
export function profileStore(client,owner,current){
 const check=()=>{if(!current())throw Error('Conta alterada');};
 return {async read(){check();const {data,error}=await client.from('cardfolio_profiles').select('display_name,avatar_mode,avatar_data').eq('user_id',owner).maybeSingle();check();if(error)throw error;return data;},async save(name,mode,custom){check();const payload=profilePayload(owner,name,mode,custom);const {data,error}=await client.from('cardfolio_profiles').upsert(payload,{onConflict:'user_id'}).select('display_name,avatar_mode,avatar_data').single();check();if(error||!data)throw error||Error('Perfil não confirmado');return data;}};
}
