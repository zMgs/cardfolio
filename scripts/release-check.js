const {spawnSync}=require('node:child_process');
const names=['mypcards','myp-catalog','catalog-budget','public-external-images','sharing','security','security-fixtures','manual-url-texture','myp-link','auth-config','cloud-status','cloud-library','smoke','mobile','ecosystem','account-deletion','account-profile','automatic-storage','closed-beta','google-auth','hover-turn','image-storage','manual-card-feedback','picking','responsive','safe-storage','smart-merge','storage-lifecycle','storage-recovery','myp-widget-isolation'];
for(const name of names){
 const result=spawnSync(process.execPath,['tests/'+name+'.js',...(name==='myp-widget-isolation'?['tests/fixtures/myp-widget']:[])],{stdio:'inherit',env:{PATH:process.env.PATH,HOME:process.env.HOME,NODE_ENV:'test'},timeout:30000});
 if(result.status!==0){console.error('REGRESSION FAIL: '+name);process.exit(1);}
 console.log('REGRESSION PASS: '+name);
}
console.log('REGRESSION PASS: '+names.length+'/'+names.length);
