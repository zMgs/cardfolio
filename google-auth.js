// Google OAuth uses the same Supabase Auth identity and session as password login.
// No provider token, email-based merge or custom account ID is managed here.
export const GOOGLE_ORIGIN='https://cardfoliotcg.vercel.app';
export const LEGACY_GOOGLE_ORIGIN='https://cardfolio-vercel.vercel.app';
export const googleOriginAllowed=origin=>origin===GOOGLE_ORIGIN||origin===LEGACY_GOOGLE_ORIGIN;
export const googleAvailable=({origin,session,recovery,mode,busy,client})=>!!client&&googleOriginAllowed(origin)&&!session&&!recovery&&!busy&&(mode==='login'||mode==='register');
export async function googleAuthorization(client,supabaseOrigin,origin){
 if(!googleOriginAllowed(origin))throw Error('Unsupported origin');
 const {data,error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:origin+'/',skipBrowserRedirect:true,queryParams:{prompt:'select_account'}}});
 if(error)throw error;
 const url=new URL(data?.url);
 if(url.origin!==supabaseOrigin||url.protocol!=='https:'||url.username||url.password||url.pathname!=='/auth/v1/authorize'||url.searchParams.get('provider')!=='google')throw Error('Unexpected OAuth endpoint');
 return url.href;
}
// Only recognize an error on a return from a login initiated in this tab.
export function googleReturnFailed(location,started){
 if(!started)return false;
 const query=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.replace(/^#/,''));
 return [query,hash].some(p=>p.has('error')||p.has('error_code')||p.has('error_description'));
}
