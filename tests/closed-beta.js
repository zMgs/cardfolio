const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const migration=read('supabase/038_closed_beta_invites.sql');
assert.match(migration,/slot BETWEEN 1 AND 10/);
assert.match(migration,/email text NOT NULL UNIQUE/);
assert.match(migration,/ENABLE ROW LEVEL SECURITY/);
assert.match(migration,/SECURITY INVOKER SET search_path=''/);
assert.match(migration,/provider IN \('email','google'\)/);
assert.match(migration,/i.email=address AND i.enabled/);
assert.match(migration,/GRANT EXECUTE ON FUNCTION public.cardfolio_before_user_created\(jsonb\) TO supabase_auth_admin/);
assert.match(migration,/REVOKE ALL ON FUNCTION.*FROM PUBLIC, anon, authenticated, service_role, supabase_auth_admin/);
assert.match(migration,/RETURN jsonb_build_object\('error',jsonb_build_object\('http_code',403/);
const audit=read('supabase/039_closed_beta_audit.sql');assert.match(audit,/ROLLBACK;/);assert(!/SET LOCAL ROLE supabase_auth_admin/i.test(audit.replace(/^--.*$/gm,'')));
for(const file of ['index.html','compartilhar.html','beta.html','termos.html','privacidade.html']){
 const s=read(file);for(const route of ['termos.html','privacidade.html','beta.html'])assert(s.includes(route),`${file}: ${route}`);
 assert.match(s,/noindex,nofollow,noarchive/);
}
const cfg=read('beta-config.js');const name=cfg.match(/controllerName:\s*'([^']*)'/),email=cfg.match(/contactEmail:\s*'([^']*)'/),reviewed=cfg.match(/reviewed:\s*(true|false)/);
assert(name&&email&&reviewed,'Explicit public contact configuration required');
if(reviewed[1]==='true'){assert(name[1].trim().length>0);assert.match(email[1],/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/);assert(email[1].length<=254);}else{assert(!name[1]||name[1].trim().length>0);}
assert.doesNotMatch(cfg,/\bsb_secret_|\bsb_publishable_|service_role|api[_-]?key\s*:/i);
const info=read('beta-info.js');assert.match(info,/betaConfig.reviewed===true/);assert(!/\bfetch\(|localStorage|sessionStorage|innerHTML/.test(info));
assert.match(info,/safeFeedbackForm/);assert.match(info,/load.disabled=true/);assert.match(info,/frame.src=url/);assert(!info.includes('location.href='));
const auth=read('auth.js');assert.match(auth,/signInWithPassword/);assert.match(auth,/signUp/);assert.match(auth,/resetPasswordForEmail/);assert.match(auth,/betaInviteNotice/);assert.match(auth,/Cadastro disponível apenas para convidados/);
console.log('OK: closed beta SQL structure, private hook grants, links, reviewed contact configuration, explicit Google Forms loading; no mailto submission, auth paths preserved (static).');
