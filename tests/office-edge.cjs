/* Интеграция редактора: доступ, подписанная ссылка, сохранение, повторный callback. */
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const assert=require('node:assert/strict');const {webcrypto}=require('node:crypto');
const user='11111111-1111-4111-8111-111111111111', attachment='22222222-2222-4222-8222-222222222222';
const task='33333333-3333-4333-8333-333333333333',secret='test-secret-do-not-use-in-production';
const file={id:attachment,task_id:task,owner_id:user,context:'task',file_name:'Тест.docx',storage_path:`${user}/original.docx`,office_key:null,office_version:1};
const revisions=[];let saves=0, handler;
const getJson=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
async function mockFetch(input,options={}){
  const url=new URL(input),route=url.pathname;
  if(route==='/auth/v1/user')return getJson({id:user});
  if(route.startsWith('/rest/v1/profiles'))return getJson([{id:user,full_name:'Тестовый директор',role:'director',active:true}]);
  if(route.startsWith('/rest/v1/attachments'))return getJson([file]);
  if(route.startsWith('/rest/v1/tasks'))return getJson([{id:task,title:'Поручение',creator_id:user,state:'active'}]);
  if(route.startsWith('/rest/v1/office_revisions'))return getJson(revisions.filter(r=>r.version===Number(url.searchParams.get('version').slice(3))));
  if(route==='/rest/v1/rpc/ensure_office_session'){
    file.office_key ||= `test-key-${webcrypto.randomUUID()}`;
    if(!revisions.length)revisions.push({version:1,storage_path:file.storage_path});
    return getJson(file.office_key);
  }
  if(route==='/rest/v1/rpc/save_office_revision'){
    const body=JSON.parse(options.body);assert.equal(body.p_key,file.office_key);
    file.storage_path=body.p_path;file.office_version++;
    revisions.push({version:file.office_version,storage_path:body.p_path});
    if(body.p_final)file.office_key=null;
    saves++;return getJson(file.office_version);
  }
  if(route.startsWith('/storage/v1/object/authenticated/college-files/'))return new Response(new Blob(['source document']));
  if(route.startsWith('/storage/v1/object/college-files/'))return getJson({ok:true});
  if(url.origin==='https://office.example.kz')return new Response(new Blob(['edited document']));
  throw new Error(`Unexpected fetch ${input}`);
}
const env={SUPABASE_URL:'https://project.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'test-server-key',SUPABASE_ANON_KEY:'test-anon-key',ONLYOFFICE_URL:'https://office.example.kz',ONLYOFFICE_JWT_SECRET:secret};
const context={Deno:{env:{get:key=>env[key]},serve(fn){handler=fn;}},fetch:mockFetch,crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,Response,Request,Blob,URL,AbortSignal,btoa,atob,console:{error(){}}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','supabase/functions/office-editor/index.ts'),'utf8'),context);
async function jwt(payload){
  const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const head=enc({alg:'HS256',typ:'JWT'}),body=enc(payload),message=`${head}.${body}`;
  const key=await webcrypto.subtle.importKey('raw',Buffer.from(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return `${message}.${Buffer.from(await webcrypto.subtle.sign('HMAC',key,Buffer.from(message))).toString('base64url')}`;
}
const req=(url,body,auth='Bearer user-jwt')=>new Request(url,{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(body)});
(async()=>{
  const endpoint='https://project.supabase.co/functions/v1/office-editor';
  let result=await handler(req(endpoint,{action:'open',attachment_id:attachment}));
  assert.equal(result.status,200);
  const open=await result.json();
  assert.equal(open.config.document.title,'Тест.docx');
  assert.equal(open.config.editorConfig.mode,'edit');
  assert.ok(open.config.token.includes('.'));
  const source=await handler(new Request(open.config.document.url));
  assert.equal(await source.text(),'source document');
  const body={key:file.office_key,status:6,url:'https://office.example.kz/cache/edited.docx',users:[user]};
  const signed=await jwt({payload:body,operation:'callback'});
  result=await handler(req(`${endpoint}?attachment=${attachment}`,body,`Bearer ${signed}`));
  assert.deepEqual(await result.json(),{error:0});
  assert.equal(file.office_version,2);assert.equal(saves,1);
  result=await handler(req(`${endpoint}?attachment=${attachment}`,{...body,url:'https://evil.example/file.docx'},`Bearer ${signed}`));
  assert.deepEqual(await result.json(),{error:1});assert.equal(saves,1);
  const final={...body,status:2};
  result=await handler(req(`${endpoint}?attachment=${attachment}`,final,`Bearer ${await jwt({payload:final,operation:'callback'})}`));
  assert.deepEqual(await result.json(),{error:0});assert.equal(file.office_version,3);assert.equal(file.office_key,null);
  result=await handler(req(`${endpoint}?attachment=${attachment}`,final,`Bearer ${await jwt({payload:final,operation:'callback'})}`));
  assert.deepEqual(await result.json(),{error:0});assert.equal(saves,2);
  const version=await handler(req(endpoint,{action:'revision',attachment_id:attachment,version:1}));
  assert.match((await version.json()).url,/token=/);
  console.log('PASS: авторизация, источник, callback, версии и повторное сохранение');
})().catch(error=>{console.error(error);process.exitCode=1;});
