const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {directive,sourcesForHostname}=require('./csp-test-utils');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
(async()=>{
 const view=await import('data:text/javascript;base64,'+Buffer.from(read('sharing-view.js')).toString('base64'));
 const origin='https://repositorio.sbrauble.com';
 const prefix=origin+'/arquivos/in/pokemon_bkp/cd/';
 const onepiece=origin+'/arquivos/in/onepiece/';
 const brook=onepiece+'51/67ddeb4b91f83-lx2me-0g9tf-b02a35c05e26b000cad17f1fefe66201.jpg';
 const base=prefix+'733/698e09fa03c1f-3n26j-ti9u4-1042aaeb8bf2a24b91068afb6e9668be.jpg';
 for(const url of [base,brook,onepiece+'1/x.PNG',prefix+'123/abc-def.PNG',prefix+'1/x.WEBP',prefix+'2/x.jpeg','https://cards.scryfall.io/normal/front/a/b/test.jpg','https://assets.tcgdex.net/en/swsh/swsh1/001/high.webp'])assert.equal(view.safeCatalogImage(url),url);
 for(const url of [brook.replace('/onepiece/','/onepiece_backup/'),brook.replace('/51/','/../51/'),brook.replace('/51/','/51/extra/'),brook.replace('.jpg','.svg'),brook+'?token=private',brook+'#private',base.replace('https:','http:'),base.replace('repositorio.sbrauble.com','repositorio.sbrauble.com.invalid'),base.replace('repositorio.sbrauble.com','user@repositorio.sbrauble.com'),base.replace('repositorio.sbrauble.com','repositorio.sbrauble.com:444'),base.replace('repositorio.sbrauble.com','repositorio.sbrauble.com:443'),base.replace('pokemon_bkp','other'),base.replace('/733/','/../733/'),base.replace('/733/','/abc/'),base.replace('.jpg','.svg'),base.replace('698e09','%36%39%38e09'),base+'?token=private',base+'#private',base+'\n',origin+'/admin.jpg','https://127.0.0.1/x.jpg','https://project.supabase.co/storage/v1/object/sign/x.jpg?token=private','cf-image:v1:private','data:image/jpeg;base64,123'])assert.equal(view.safeCatalogImage(url),'',url);
 const newArts=['https://img.mypcards.com/img/3/303/yugioh_bpt-007/yugioh_bpt-007_en.jpg','https://img.mypcards.com/produtos/12345_pt.jpg','https://img.cardcorpus.com/s1/480/dc6b25b072c2ecba06f01a957c674d41.avif','https://cmsassets.rgpub.io/sanity/images/dsfx7636/game_data_live/687c273217cd94067be9625a7f85b61d108a6293-744x1039.png','https://images.pokemontcg.io/mcd21/25_hires.png'];
 for(const url of newArts){assert.equal(view.safeCatalogImage(url),url);assert.equal(view.safeCatalogImage(url+'?token=private'),'');assert.equal(view.safeCatalogImage(url+'#secret'),'');}
 for(const url of ['https://img.mypcards.com/img/3/303/a/b_en.jpg','https://img.cardcorpus.com/admin.avif','https://cmsassets.rgpub.io/private.png'])assert.equal(view.safeCatalogImage(url),'');
 assert.equal(view.safeCoverPreview('/9j/AAAAAAAABBBB'),'data:image/jpeg;base64,/9j/AAAAAAAABBBB');
 const html=read('compartilhar.html');const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
 assert.deepEqual(sourcesForHostname(policy,'repositorio.sbrauble.com'),[prefix,onepiece]);
 assert(directive(policy,'img-src').some(token=>token===prefix));
 assert(directive(policy,'img-src').some(token=>token===onepiece));
 assert.deepEqual(directive(policy,'script-src'),["'self'"]);
 assert.deepEqual(directive(policy,'default-src'),["'none'"]);
 assert.match(html,/sharing-view\.js\?v=10\.3\.3\.1/);
 const sql=read('supabase/053_multitcg_public_images.sql');
 assert.match(sql,/BEGIN;/);assert.match(sql,/COMMIT;/);assert.match(sql,/REVOKE ALL ON FUNCTION public\.cardfolio_share_image_v10\(text\) FROM PUBLIC,anon,authenticated,service_role/);
 assert.match(sql,/cardfolio_share_card_v10/);assert.match(sql,/cardfolio_share_summary_v10/);assert.match(sql,/Private image leaked/);assert.doesNotMatch(sql,/\b(?:UPDATE|INSERT INTO|DELETE FROM|GRANT SELECT|ALTER TABLE)\b/i);
 console.log('PASS: public image URL allowlist, legacy sources, private preview, exact CSP path and migration boundaries (SQL static).');
})().catch(e=>{console.error(e);process.exitCode=1;});
