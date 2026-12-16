import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { Client } from 'pg';
import { databaseUrl, verifyDatabase } from './seed.mjs';
import { classify, saveResults } from './results.mjs';

const api = 'http://127.0.0.1:45101';
assert.equal(process.env.M0_API_URL, api);
const f = JSON.parse(await readFile('evidence/m0/fixtures.json', 'utf8'));
const rows = [];
const cookies = {};
async function request(path, role, method = 'GET', body, extraHeaders = {}) {
  const response = await fetch(api + path, { method, headers: { ...(body ? {'Content-Type':'application/json'} : {}), ...(cookies[role] ? {Cookie:cookies[role]} : {}), ...extraHeaders },
    ...(body ? {body:JSON.stringify(body)} : {}), signal: AbortSignal.timeout(10000), redirect:'error' });
  const text = await response.text(); let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: response.status, data, text, cookie: response.headers.get('set-cookie') };
}
const tenantPath = (key, suffix) => `/v1/portal/tenants/${f.tenants[key].id}/${suffix}`;
async function control(id, action) {
  try { await action(); rows.push({id,status:'pass'}); }
  catch (error) { rows.push({id,status:'unexpected-failure',detail:String(error)}); }
}
async function defect(id, action, healthy, fingerprint, expected, milestone) {
  try {
    const observed = await action();
    rows.push({ id, status: classify(healthy(observed), fingerprint(observed)), expected, milestone, observed,
      detail: JSON.stringify(observed) });
  } catch (error) { rows.push({id,status:'unexpected-failure',expected,milestone,detail:String(error)}); }
}
for (const role of ['superadmin','admin','editor','viewer','outsider']) {
  await control(`login-${role}`, async () => {
    const r = await request('/v1/auth/login', null, 'POST', f.users[role]);
    assert.equal(r.status, 200); assert.ok(r.cookie?.includes('m0_session=')); cookies[role] = r.cookie.split(';')[0];
  });
}
await control('disabled-user-rejected', async () => assert.equal((await request('/v1/auth/login',null,'POST',f.users.disabled)).status, 401));
await control('anonymous-tenant-rejected', async () => assert.equal((await request(tenantPath('a','projects'))).status,401));
await control('outsider-tenant-rejected', async () => assert.equal((await request(tenantPath('a','projects'),'outsider')).status,403));
for (const role of ['admin','editor','viewer','superadmin']) {
  await control(`populated-projects-${role}`, async () => {
    const r = await request(tenantPath('a','projects'),role); assert.equal(r.status,200); assert.ok(r.text.includes('m0-bot-a')); assert.ok(!r.text.includes('m0-bot-b'));
  });
}
await control('foreign-project-id-rejected', async () => assert.equal((await request(tenantPath('a',`projects/${f.projects.b.projectKey}/snippet`),'admin')).status,404));
await control('F01-original-control-foreign-messages-rejected',async()=>assert.equal((await request(tenantPath('a',`conversations/${f.conversations.b.id}/messages`),'viewer')).status,404));
for(const [role,status] of [['admin',201],['editor',201],['viewer',403],['superadmin',201]]) {
  await control(`source-write-role-${role}`,async()=>assert.equal((await request(tenantPath('a','sources'),role,'POST',{
    projectKey:f.projectKey,sourceKey:`m0-role-${role}`,kind:'html',entryUrl:'http://m0-source.example/page',visibility:'private'
  })).status,status));
}
await control('documents-pagination-boundary',async()=>{
  const r=await request(tenantPath('a','documents?limit=50'),'admin'); assert.equal(r.status,200); assert.equal(r.data.length,50);
  assert.ok(r.data.every(item=>item.projectKey===f.projectKey));
});
for (const kind of ['rating','handover']) {
  const suffix = `conversations/${f.conversations.b.id}/${kind}`;
  // M1.1: foreign conversation data is never returned (null body, no private text).
  await control(`F01-foreign-${kind}-read`, async () => {
    const r = await request(tenantPath('a',suffix),'viewer');
    assert.ok([200,403,404].includes(r.status)); assert.ok(r.data == null || r.status !== 200);
    assert.ok(!r.text.includes(kind === 'rating' ? f.ratings.b.comment : 'M0 private handover b'));
  });
}
await control('F01-viewer-foreign-handover-write', async () => assert.equal((await request(tenantPath('a',`conversations/${f.conversations.b.id}/handover`),'viewer','PUT',{status:'assigned'})).status,403));
await control('F01-editor-foreign-handover-write', async () => assert.equal((await request(tenantPath('a',`conversations/${f.conversations.b.id}/handover`),'editor','PUT',{status:'assigned'})).status,404));
// M1.4: migrate the seeded legacy flat original; later F02 controls use its new URL.
const legacyUrl = f.privateDocument.url;
async function migrateAssets(...args) {
  const child = spawn(process.execPath,['--import','tsx','apps/chat-api/src/migrate-private-assets.ts',...args],{env:process.env,stdio:['ignore','pipe','pipe']});
  let out=''; child.stdout.on('data',c=>out+=c); child.stderr.on('data',c=>out+=c);
  const [code]=await once(child,'exit'); assert.equal(code,0,out); return JSON.parse(out);
}
await control('M1.4-dry-run-changes-nothing', async () => {
  const report = await migrateAssets();
  assert.equal(report.apply,false); assert.deepEqual(report.moved.map(m=>m.from).sort(),['/v1/assets/documents/m0-a.txt','/v1/assets/documents/m0-b.txt']);
  assert.equal(await readFile(`${process.env.CHAT_API_UPLOAD_DIR}/assets/documents/m0-a.txt`,'utf8'),f.privateDocument.contentSentinel);
  // Flat legacy paths are no longer served even before migration.
  assert.equal((await fetch(legacyUrl,{headers:{Cookie:cookies.admin}})).status,404);
});
await control('M1.4-legacy-original-migrated', async () => {
  const report = await migrateAssets('--apply');
  const moved = report.moved.find(m=>m.from==='/v1/assets/documents/m0-a.txt');
  assert.equal(moved?.to,`/v1/assets/documents/${f.tenants.a.id}/${f.projects.a.projectKey}/m0-a.txt`); assert.ok(moved.references>=1);
  f.privateDocument.url = legacyUrl.replace('/v1/assets/documents/m0-a.txt', moved.to);
  assert.equal((await fetch(legacyUrl,{headers:{Cookie:cookies.admin}})).status,404);
  assert.deepEqual((await migrateAssets('--apply')).moved,[]);
});
await control('F02-private-original-public', async () => {
  const response = await fetch(f.privateDocument.url);
  assert.ok([401,403,404].includes(response.status)); assert.match(response.headers.get('cache-control') || '', /no-store/);
});
await control('F02-own-member-can-read-original',async()=>{
  const response=await fetch(f.privateDocument.url,{headers:{Cookie:cookies.admin}});assert.equal(response.status,200);assert.equal(await response.text(),f.privateDocument.contentSentinel);
});
await control('F02-foreign-member-original',async()=>{
  const response=await fetch(f.privateDocument.url,{headers:{Cookie:cookies.outsider}}); assert.ok([403,404].includes(response.status)); assert.match(response.headers.get('cache-control') || '', /no-store/);
});
await control('F02-public-logo-remains-anonymous',async()=>{
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  const uploaded=await fetch(api+tenantPath('a','assets/logo'),{method:'POST',headers:{Cookie:cookies.admin,'Content-Type':'image/png','x-upload-filename':'m0-public-logo.png'},body:png});
  assert.equal(uploaded.status,201);const asset=await uploaded.json();
  const response=await fetch(api+new URL(asset.url).pathname.replace(/^\/api/,''));assert.equal(response.status,200);assert.ok(Buffer.from(await response.arrayBuffer()).equals(png));
});
// M1.6: connector credentials are shown as configured for every role and stay usable in storage.
for (const role of ['viewer','admin','superadmin']) await control(`F04-source-secret-${role}`, async () => {
  const r=await request(tenantPath('a','sources'),role); assert.equal(r.status,200);
  assert.ok(!r.text.includes(f.sources.a.secretSentinel));
  const source=r.data.find(item=>item.id===f.sources.a.id); assert.deepEqual(source.source_config.headers.Authorization,{configured:true});
});
await control('F04-original-notion-token-viewer',async()=>{
  const db=new Client({connectionString:databaseUrl});await db.connect();
  try {await verifyDatabase(db);await db.query(`INSERT INTO sources(project_id,source_key,kind,entry_url,source_config) VALUES($1,'m0-notion-secret','notion','http://127.0.0.1:45124/internal',$2)`,[f.projects.a.id,JSON.stringify({token:'m0-fake-notion-token'})]);}
  finally {await db.end();}
  const r=await request(tenantPath('a','sources'),'viewer'); assert.equal(r.status,200); assert.ok(!r.text.includes('m0-fake-notion-token'));
});
await control('F04-source-write-response-redacted',async()=>{
  const r=await request(tenantPath('a','sources'),'editor','POST',{projectKey:f.projectKey,sourceKey:'m0-api-secret',kind:'api_endpoint',entryUrl:'https://m0-api.example/items',sourceConfig:{headers:{'X-Api-Key':'m0-fake-api-key'},method:'GET'}});
  assert.equal(r.status,201); assert.ok(!r.text.includes('m0-fake-api-key')); assert.equal(r.data.source_config.method,'GET');
  const db=new Client({connectionString:databaseUrl});await db.connect();
  try {await verifyDatabase(db);assert.equal((await db.query("SELECT source_config->'headers'->>'X-Api-Key' AS key FROM sources WHERE source_key='m0-api-secret'")).rows[0].key,'m0-fake-api-key');}
  finally {await db.end();}
});
await control('F04-foreign-tenant-sources-denied',async()=>assert.equal((await request(tenantPath('a','sources'),'outsider')).status,403));
// M1.2: superadmin passes every tenant guard without a membership (F06).
await control('F06-superadmin-api-key-write', async () => assert.equal((await request(tenantPath('a','api-keys'),'superadmin','POST',{name:'M0 superadmin key',scopes:['conversations:read']})).status, 201));
for(const [name,path,method,body,success] of [
  ['invite','invitations','POST',{email:'super-invite@example.test',role:'viewer'},200],
  ['webhook','webhooks','POST',{url:'http://127.0.0.1:45124/webhook',events:['handover.requested']},201],
  ['notifications','notification-prefs','PUT',{emailRecipients:['sink@example.test']},200],
]) await control(`F06-original-superadmin-${name}`,async()=>{
  const r=await request(tenantPath('a',path),'superadmin',method,body);
  assert.equal(r.status,success,r.text);
});
// M1.2 role matrix: admin-only team/credential routes and editor-only writes.
for(const [role,path,method,body] of [
  ['editor','api-keys','POST',{name:'M0 editor key',scopes:['conversations:read']}],
  ['editor','webhooks','POST',{url:'http://127.0.0.1:45124/webhook',events:['handover.requested']}],
  ['editor','notification-prefs','PUT',{emailRecipients:['sink@example.test']}],
  ['editor','invitations','POST',{email:'editor-invite@example.test',role:'admin'}],
  ['viewer','invitations','POST',{email:'viewer-invite@example.test',role:'admin'}],
  ['viewer','ingestion-schedules','POST',{name:'M0 viewer schedule',sourceIds:[],cronExpr:'0 3 * * *'}],
  ['viewer',`projects/${f.projectKey}/crawl`,'POST',{url:'http://127.0.0.1:45124/internal'}],
  ['outsider','api-keys','GET',undefined],
]) await control(`M1.2-${role}-${method}-${path.split('/').pop()}-denied`,async()=>assert.equal((await request(tenantPath('a',path),role,method,body)).status,403));
// M4.3: the queue reads the current schema for every status.
await control('F10-handover-queue', async () => {
  const r=await request(tenantPath('a','handovers'),'admin'); assert.equal(r.status,200,r.text);
  const item=r.data.find(i=>i.id===f.handover.a.id); assert.ok(item,r.text); assert.equal(item.conversationId,f.conversations.a.id);
  // M4.4: async contact — the queue shows the email from the conversation's lead (both seeded leads share created_at).
  assert.ok(['lead@example.test','unicode@example.test'].includes(item.contactEmail),item.contactEmail);
  assert.ok(!r.text.includes('M0 private handover b'));
});
for(const status of ['assigned','closed']) await control(`F10-original-${status}-queue`,async()=>{const r=await request(tenantPath('a',`handovers?status=${status}`),'viewer');assert.equal(r.status,200,r.text);assert.ok(Array.isArray(r.data));});
await control('M4.3-handover-queue-bad-status',async()=>assert.equal((await request(tenantPath('a','handovers?status=bogus'),'admin')).status,400));
// M4.1: F11 fixed; exports read the current schema, stay in the tenant and honour the filters.
for (const kind of ['conversations','leads','analytics']) {
  await control(`F11-export-${kind}`, async () => {
    const r = await request(tenantPath('a',`export/${kind}`),'viewer'); assert.equal(r.status,200,r.text);
    const lines = r.text.replace(/^﻿/,'').trim().split('\r\n'); assert.ok(lines.length >= 2, r.text);
    assert.ok(!r.text.includes(f.projects.b.projectKey),'other tenant row in export');
    assert.equal((await request(tenantPath('a',`export/${kind}`),'outsider')).status,403);
    const future = await request(tenantPath('a',`export/${kind}?from=2999-01-01`),'viewer'); assert.equal(future.text.replace(/^﻿/,'').trim().split('\r\n').length,1,future.text);
    assert.equal((await request(tenantPath('a',`export/${kind}?from=not-a-date`),'viewer')).status,400);
  });
}
// M5.5: F12 fixed; a stored key opens only its workspace and scopes, and a Bearer header never falls back to the session.
await control('F12-api-key-consumption', async () => {
  const key={Authorization:'Bearer m0-key-a'};
  const r=await request(tenantPath('a','conversations'),null,'GET',null,key); assert.equal(r.status,200,r.text);
  assert.ok(r.text.includes(f.conversations.a.id),r.text); assert.ok(!r.text.includes(f.conversations.b.id));
  for (const path of [`conversations/${f.conversations.a.id}/messages`,'export/conversations']) assert.equal((await request(tenantPath('a',path),null,'GET',null,key)).status,200,path);
  const other=await request(tenantPath('b','conversations'),null,'GET',null,key); assert.equal(other.status,403); assert.ok(!other.text.includes(f.conversations.b.id));
  const scope=await request(tenantPath('a','leads'),null,'GET',null,key); assert.equal(scope.status,403); assert.equal(scope.data.code,'INSUFFICIENT_SCOPE');
  assert.equal((await request(tenantPath('a','projects'),null,'GET',null,key)).status,401,'keys only open the documented endpoints');
  for (const header of ['Bearer tlk_m0_wrong','Bearer ','Basic bTA6bTA=']) {
    const bad=await request(tenantPath('a','conversations'),'admin','GET',null,{Authorization:header}); assert.equal(bad.status,401,header); assert.equal(bad.data.code,'INVALID_API_KEY');
  }
  assert.equal((await request(tenantPath('a','conversations'),'admin')).status,200,'session alone still works');
});
await control('F12-original-created-analytics-key',async()=>{
  const created=await request(tenantPath('a','api-keys'),'admin','POST',{name:'M0 original analytics key',scopes:['analytics:read','analytics:read']});
  assert.equal(created.status,201,created.text); assert.ok(created.data.key.startsWith('tlk_')); assert.deepEqual(created.data.scopes,['analytics:read']);
  const key={Authorization:`Bearer ${created.data.key}`};
  try {
    for (const path of [`analytics/summary?projectKey=${f.projects.a.projectKey}`,'analytics/trends','analytics/satisfaction','analytics/rag-quality','export/analytics']) {
      const r=await request(tenantPath('a',path),null,'GET',null,key); assert.equal(r.status,200,`${path}: ${r.text}`);
    }
    assert.equal((await request(tenantPath('a','conversations'),null,'GET',null,key)).data.code,'INSUFFICIENT_SCOPE');
    const list=await request(tenantPath('a','api-keys'),'admin'); assert.ok(list.data.find(k=>k.id===created.data.id)?.lastUsedAt,list.text);
    assert.ok(!list.text.includes(created.data.key),'secret shown only once');
  } finally { assert.equal((await request(tenantPath('a',`api-keys/${created.data.id}`),'admin','DELETE')).status,204); }
  const revoked=await request(tenantPath('a',`analytics/summary?projectKey=${f.projects.a.projectKey}`),null,'GET',null,key);
  assert.equal(revoked.status,401); assert.equal(revoked.data.code,'INVALID_API_KEY');
});
// M5.6: every curl in docs/talkaris-api-examples.md runs here with its documented status and code; the 200s cover all key endpoints.
await control('M5.6-api-examples', async () => {
  const doc=await readFile(new URL('../../docs/talkaris-api-examples.md',import.meta.url),'utf8');
  const keys=[];
  const createKey=async(name,scopes)=>{const r=await request(tenantPath('a','api-keys'),'admin','POST',{name,scopes});assert.equal(r.status,201,r.text);keys.push(r.data.id);return r.data.key;};
  try {
    const vars={TALKARIS_KEY:await createKey('M0 examples key',['conversations:read','leads:read','analytics:read']),CONVERSATIONS_ONLY_KEY:await createKey('M0 examples conversations key',['conversations:read']),
      TALKARIS_WORKSPACE:f.tenants.a.id,OTHER_WORKSPACE:f.tenants.b.id,TALKARIS_BOT:f.projects.a.projectKey,CONVERSATION_ID:f.conversations.a.id};
    const fill=(text)=>text.replace(/\$([A-Z_]+)/g,(_,name)=>{assert.ok(name in vars,`undocumented variable ${name}`);return vars[name];});
    const lines=doc.split('\n'), examples=[];
    lines.forEach((line,i)=>{
      const m=line.match(/^curl .*-H "Authorization: ([^"]+)".*"\$TALKARIS_API([^"]+)"/); if(!m) return;
      const want=lines[i+1]?.match(/^# → (\d{3})(?: ([A-Z_]+))?/); assert.ok(want,`no expected status after: ${line}`);
      examples.push({raw:m[2],auth:fill(m[1]),path:fill(m[2]),status:Number(want[1]),code:want[2]});
    });
    assert.ok(examples.length>=18,`only ${examples.length} examples parsed`);
    for (const e of examples) {
      const r=await request(e.path,null,'GET',null,{Authorization:e.auth});
      assert.equal(r.status,e.status,`${e.raw}: ${r.text.slice(0,200)}`); if (e.code) assert.equal(r.data.code,e.code,e.raw);
    }
    const covered=new Set(examples.filter(e=>e.status===200).map(e=>e.raw.split('?')[0].replace('/v1/portal/tenants/$TALKARIS_WORKSPACE','').replace('$CONVERSATION_ID',':conversationId')));
    assert.deepEqual([...covered].sort(),['/analytics/rag-quality','/analytics/satisfaction','/analytics/summary','/analytics/trends','/conversations','/conversations/:conversationId/messages','/export/analytics','/export/conversations','/export/leads','/leads']);
    // Documented rate: 120 requests a minute per key, then 429 with Retry-After.
    const burst={Authorization:`Bearer ${await createKey('M0 rate key',['leads:read'])}`};
    for (let n=1;n<=120;n++) assert.equal((await request(tenantPath('a','leads?limit=1'),null,'GET',null,burst)).status,200,`request ${n}`);
    const limited=await fetch(api+tenantPath('a','leads?limit=1'),{headers:burst}); assert.equal(limited.status,429); assert.equal((await limited.json()).code,'RATE_LIMITED');
    assert.ok(Number(limited.headers.get('retry-after'))>0);
  } finally { for (const id of keys) await request(tenantPath('a',`api-keys/${id}`),'admin','DELETE'); }
});
await control('M5.4-api-key-create-validation',async()=>{
  for (const body of [{name:'M0 bad key',scopes:[]},{name:'M0 bad key'},{name:'M0 bad key',scopes:['knowledge:write']},{name:'M0 bad key',scopes:['widget:read']},{name:'  ',scopes:['leads:read']},{name:'M0 bad key',scopes:['leads:read'],expiresAt:'2000-01-01T00:00:00Z'}]) {
    const r=await request(tenantPath('a','api-keys'),'admin','POST',body); assert.equal(r.status,400,JSON.stringify(body)); assert.equal(r.data.code,'INVALID_INPUT');
  }
});
// F20: any cron text and any source id (even another tenant's) were saved, and next_run_at was never set.
await control('F20-M6.1-schedule-validation',async()=>{
  const base={name:'M0 schedule',sourceIds:[f.sources.a.id],cronExpr:'0 2 * * *'}, created=[];
  try {
    for (const [patch,code] of [[{cronExpr:'61 * * * *'},'INVALID_CRON'],[{cronExpr:'* * * * * *'},'INVALID_CRON'],[{cronExpr:'0 2 30 2 *'},'INVALID_CRON'],[{cronExpr:'@daily'},'INVALID_CRON'],[{cronExpr:'0 2 * *'},'INVALID_CRON'],
      [{timezone:'Mars/Base'},'INVALID_TIMEZONE'],[{sourceIds:[f.sources.b.id]},'INVALID_SOURCES'],[{sourceIds:[f.sources.a.id,f.sources.b.id]},'INVALID_SOURCES'],[{sourceIds:[randomUUID()]},'INVALID_SOURCES'],
      [{name:'  '},'INVALID_INPUT'],[{sourceIds:[]},'INVALID_INPUT']]) {
      const r=await request(tenantPath('a','ingestion-schedules'),'editor','POST',{...base,...patch}); assert.equal(r.status,400,JSON.stringify(patch)); assert.equal(r.data.code,code,JSON.stringify(patch));
    }
    const r=await request(tenantPath('a','ingestion-schedules'),'editor','POST',{...base,sourceIds:[f.sources.a.id,f.sources.a.id],timezone:'Europe/Madrid'});
    assert.equal(r.status,201,r.text); created.push(r.data.id);
    assert.deepEqual(r.data.sourceIds,[f.sources.a.id]); assert.equal(r.data.timezone,'Europe/Madrid'); assert.equal(r.data.lastRunAt,null);
    const next=new Date(r.data.nextRunAt); assert.ok(next>Date.now()&&next-Date.now()<=25*3600*1000,r.data.nextRunAt);
    assert.equal(next.toLocaleTimeString('en-GB',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'}),'02:00');
    const utc=await request(tenantPath('a','ingestion-schedules'),'editor','POST',base); assert.equal(utc.status,201,utc.text); created.push(utc.data.id); assert.equal(utc.data.timezone,'UTC');
    const put=(body)=>request(tenantPath('a',`ingestion-schedules/${r.data.id}`),'editor','PUT',body);
    const paused=await put({active:false}); assert.equal(paused.status,200,paused.text); assert.equal(paused.data.active,false); assert.equal(paused.data.nextRunAt,null);
    const resumed=await put({active:true}); assert.equal(resumed.status,200,resumed.text); assert.ok(new Date(resumed.data.nextRunAt)>Date.now());
    for (const [body,code] of [[{cronExpr:'nope'},'INVALID_CRON'],[{timezone:'Nowhere/City'},'INVALID_TIMEZONE'],[{sourceIds:[f.sources.b.id]},'INVALID_SOURCES']]) {
      const bad=await put(body); assert.equal(bad.status,400,JSON.stringify(body)); assert.equal(bad.data.code,code);
    }
    const hourly=await put({cronExpr:'0 * * * *',timezone:'UTC'}); assert.equal(hourly.status,200,hourly.text); assert.ok(new Date(hourly.data.nextRunAt)-Date.now()<=3600*1000);
    const listed=(await request(tenantPath('a','ingestion-schedules'),'viewer')).data.find(s=>s.id===r.data.id);
    assert.equal(listed.cronExpr,'0 * * * *'); assert.deepEqual(listed.sourceIds,[f.sources.a.id]);
  } finally { for (const id of created) await request(tenantPath('a',`ingestion-schedules/${id}`),'editor','DELETE'); }
});
// M4.6: the test-chat endpoint was retired in favour of the widget runtime.
await control('F16-test-chat-retired', async () => assert.equal((await request(tenantPath('a',`projects/${f.projects.a.projectKey}/test-chat`),'admin','POST',{message:'M0 synthetic knowledge'})).status,404));

// M1.7 negative matrix: wrong tenant, foreign ids, malformed ids, viewer writes and unauthorized widget origins.
const tenantB = (suffix) => `/v1/portal/tenants/${f.tenants.b.id}/${suffix}`;
const leaksB = (r) => r.text.includes('m0-bot-b') || r.text.includes(f.sources.b.secretSentinel) || r.text.includes('M0 private handover b');
for (const suffix of ['projects','sources','documents','conversations','leads','members','api-keys','webhooks','ingestion-schedules','handovers','export/conversations',`conversations/${f.conversations.b.id}/messages`]) {
  await control(`M1.7-wrong-tenant-read-${suffix.includes(f.conversations.b.id)?'conversation-messages':suffix.replace('/','-')}`,async()=>{
    const r=await request(tenantB(suffix),'admin'); assert.equal(r.status,403); assert.ok(!leaksB(r),r.text);
  });
}
for (const [method,suffix,body] of [['POST','sources',{projectKey:f.projects.b.projectKey,sourceKey:'m0-cross',kind:'html',entryUrl:'http://m0-source.example/page'}],['PUT','notification-prefs',{emailRecipients:['x@example.test']}],['PUT',`handovers/${f.handover.b.id}/claim`,{}]]) {
  await control(`M1.7-wrong-tenant-${method}-${suffix.split('/')[0]}`,async()=>assert.equal((await request(tenantB(suffix),'admin',method,body)).status,403));
}
// Tenant B ids sent through tenant A paths: 404 or a no-op, never a change in B.
await control('M1.7-foreign-ids-in-own-tenant',async()=>{
  const listB=async(suffix)=>(await request(tenantB(suffix),'outsider')).data;
  const [webhook]=await listB('webhooks'), [schedule]=await listB('ingestion-schedules'), [key]=await listB('api-keys');
  assert.ok(webhook?.id&&schedule?.id&&key?.id,'tenant B fixtures missing');
  for (const [method,suffix,body,status] of [
    ['PUT',`webhooks/${webhook.id}`,{description:'M0 cross-tenant'},404],['POST',`webhooks/${webhook.id}/test`,undefined,404],
    ['PUT',`ingestion-schedules/${schedule.id}`,{name:'M0 cross-tenant'},404],['PUT',`handovers/${f.handover.b.id}/resolve`,{},404],
    ['PUT',`members/${f.users.outsider.id}`,{role:'viewer'},404],['GET',`projects/${f.projects.b.projectKey}/ai-config`,undefined,404],
    ['PUT',`projects/${f.projects.b.projectKey}/features`,{enableHandover:true},404],
    ['DELETE',`webhooks/${webhook.id}`,undefined,204],['DELETE',`ingestion-schedules/${schedule.id}`,undefined,204],['DELETE',`api-keys/${key.id}`,undefined,204],
  ]) { const r=await request(tenantPath('a',suffix),'admin',method,body); assert.equal(r.status,status,`${method} ${suffix}: ${r.text}`); assert.ok(!leaksB(r),r.text); }
  assert.equal((await listB('webhooks')).find(w=>w.id===webhook.id)?.description,webhook.description);
  assert.equal((await listB('ingestion-schedules')).find(s=>s.id===schedule.id)?.name,schedule.name);
  assert.ok((await listB('api-keys')).some(k=>k.id===key.id));
});
for (const [name,path,role] of [['conversation',tenantPath('a','conversations/not-a-uuid/messages'),'admin'],['handover',tenantPath('a','handovers/not-a-uuid/claim'),'editor'],
  ['tenant','/v1/portal/tenants/not-a-uuid/projects','admin'],['tenant-superadmin','/v1/portal/tenants/not-a-uuid/projects','superadmin']]) {
  await control(`M1.7-malformed-id-${name}`,async()=>{
    const r=await request(path,role,name==='handover'?'PUT':'GET',name==='handover'?{}:undefined);
    assert.ok([400,403,404].includes(r.status),`${r.status} ${r.text}`); assert.doesNotMatch(r.text,/syntax|uuid|SELECT|postgres/i);
  });
}
await control('M1.7-unknown-uuid-not-found',async()=>assert.equal((await request(tenantPath('a','conversations/00000000-0000-4000-8000-000000000000/messages'),'admin')).status,404));
await control('M1.7-malformed-json-body',async()=>{
  const r=await fetch(api+tenantPath('a','sources'),{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookies.admin},body:'{"broken"',signal:AbortSignal.timeout(10000)});
  assert.equal(r.status,400); assert.doesNotMatch(await r.text(),/Unexpected|JSON at position/);
});
for (const [name,method,suffix,body] of [
  ['project-create','POST','projects',{name:'M0 viewer project',projectKey:'m0-viewer-project'}],
  ['ingestion-start','POST','ingestions',{projectKey:f.projectKey,sourceKey:'m0-local'}],
  ['ai-config','PUT',`projects/${f.projectKey}/ai-config`,{}],
  ['features','PUT',`projects/${f.projectKey}/features`,{enableHandover:true}],
  ['handover-claim','PUT',`handovers/${f.handover.a.id}/claim`,{}],
  ['channel-create','POST',`projects/${f.projectKey}/channels`,{type:'telegram',config:{}}],
  ['conversation-handover','PUT',`conversations/${f.conversations.a.id}/handover`,{status:'closed'}],
]) await control(`M1.7-viewer-${name}-denied`,async()=>assert.equal((await request(tenantPath('a',suffix),'viewer',method,body)).status,403));
let widgetProbeConversation;
for (const [name,origin,status] of [['unauthorized','https://evil.example',403],['malformed','*',403],['lookalike','https://localhost.evil.example',403],['authorized','http://localhost:45103',201]]) {
  await control(`M1.7-widget-origin-${name}`,async()=>{
    const r=await request('/v1/widget/sessions',null,'POST',{siteKey:f.projects.a.siteKey,origin});
    if (status===201) { assert.ok(r.status<300&&r.data.conversationId,r.text); widgetProbeConversation=r.data.conversationId; return; }
    assert.equal(r.status,status,r.text); assert.equal(r.data.conversationId,undefined);
  });
}
await control('M1.7-widget-unknown-site-key',async()=>assert.equal((await request('/v1/widget/sessions',null,'POST',{siteKey:'m0-no-such-site',origin:'http://localhost:45103'})).status,403));
// M4.6: Playground test sessions are for workspace members, skip the domain check and stay out of metrics.
await control('M4.6-playground-test-session', async () => {
  const body={siteKey:f.projects.a.siteKey,origin:'https://evil.example',test:true};
  assert.equal((await request('/v1/widget/sessions',null,'POST',body)).status,401);
  assert.equal((await request('/v1/widget/sessions','outsider','POST',body)).status,403);
  const before=(await request(tenantPath('a','overview'),'admin')).data.stats;
  const s=await request('/v1/widget/sessions','viewer','POST',body); assert.equal(s.status,201,s.text);
  const id=s.data.conversationId;
  const db=new Client({connectionString:databaseUrl}); await db.connect();
  try {
    assert.equal((await request('/v1/widget/messages',null,'POST',{conversationId:id,message:'M0 playground probe'})).status,200);
    assert.equal((await db.query('SELECT is_test FROM conversations WHERE id=$1',[id])).rows[0].is_test,true);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM messages WHERE conversation_id=$1',[id])).rows[0].n,2);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM analytics_events WHERE conversation_id=$1',[id])).rows[0].n,0);
    const after=(await request(tenantPath('a','overview'),'admin')).data.stats;
    assert.equal(after.conversations,before.conversations); assert.equal(after.unanswered,before.unanswered);
    const list=await request(tenantPath('a',`conversations?projectKey=${f.projectKey}`),'admin');
    assert.equal(list.data.find(c=>c.id===id)?.isTest,true);
  } finally { await db.query('DELETE FROM conversations WHERE id=$1',[id]); await db.end(); }
});

const db = new Client({connectionString:databaseUrl}); await db.connect();
try {
  await verifyDatabase(db);
  // Keep browser fixtures unchanged: remove the conversation the authorized-origin probe created.
  if (widgetProbeConversation) { await db.query("DELETE FROM analytics_events WHERE conversation_id=$1",[widgetProbeConversation]); await db.query("DELETE FROM conversations WHERE id=$1",[widgetProbeConversation]); }
  await control('disabled-session-revoked',async()=>{
    await db.query("UPDATE users SET status='disabled' WHERE id=$1",[f.users.editor.id]);
    try { assert.equal((await request(tenantPath('a','projects'),'editor')).status,401); }
    finally { await db.query("UPDATE users SET status='active' WHERE id=$1",[f.users.editor.id]); }
  });
  await control('foreign-write-persistence-proof', async () => assert.equal((await db.query('SELECT status FROM handover_events WHERE id=$1',[f.handover.b.id])).rows[0].status,'pending'));
  // Only one queued job, pointing at a controlled local 503 receiver.
  const job = (await db.query(`INSERT INTO ingestion_jobs(project_id,source_id,status,requested_by) VALUES($1,$2,'queued','m0-regression') RETURNING id`,[f.projects.a.id,f.sources.a.id])).rows[0];
  // M3.3: every URL failing must end the job as failed, with the outcome recorded.
  await control('F18-all-fetches-fail-worker-status', async () => {
    const worker = spawn(process.execPath,['--import','tsx','apps/ingest-worker/src/main.ts'],{env:process.env,stdio:['ignore','pipe','pipe']});
    let log = ''; worker.stdout.on('data',c=>log+=c); worker.stderr.on('data',c=>log+=c);
    const timeout = setTimeout(()=>worker.kill('SIGKILL'),30000);
    const [code] = await once(worker,'exit'); clearTimeout(timeout); assert.equal(code,0,log);
    const r = (await db.query('SELECT status,summary,error_text FROM ingestion_jobs WHERE id=$1',[job.id])).rows[0];
    assert.equal(r.status,'failed',JSON.stringify(r)); assert.equal(r.summary.outcome,'failed');
    assert.ok(r.summary.failedUrls?.includes('http://127.0.0.1:45124/fail')); assert.match(r.error_text,/All 1 URLs failed/);
  });
  // M3.5: documents are paged, searched and counted on the server, without crossing tenants.
  await control('M3.5-documents-paged-searched-counted', async () => {
    const ids = (await db.query(`INSERT INTO documents(project_id,source_id,canonical_url,title,doc_type,visibility)
      SELECT $1,$2,'http://127.0.0.1:45124/m35-'||n,'M3.5 paging '||n,'markdown','public' FROM generate_series(1,3) n RETURNING id`,[f.projects.a.id,f.sources.a.id])).rows.map(r=>r.id);
    const page = async (key, query) => {
      const response = await fetch(api+tenantPath(key,`documents?${query}`),{headers:{Cookie:cookies.admin},signal:AbortSignal.timeout(10000)});
      assert.equal(response.status,200,query); return { items: await response.json(), total: Number(response.headers.get('x-total-count')) };
    };
    try {
      const all = await page('a','limit=1');
      assert.equal(all.items.length,1); assert.ok(all.total>=4,`total ${all.total}`);
      const searched = await page('a','limit=2&q=m3.5%20PAGING');
      assert.equal(searched.total,3); assert.equal(searched.items.length,2);
      const next = await page('a','limit=2&offset=2&q=m3.5%20paging');
      assert.equal(next.items.length,1); assert.ok(!searched.items.some(d=>d.id===next.items[0].id),'pages overlap');
      assert.equal((await page('a','q=%25')).total,0,'% is matched literally');
      assert.equal((await page('a','q=M3.5%20paging&docType=pdf')).total,0);
      assert.equal((await page('a','limit=1&offset=-1').catch(()=>null)),null,'negative offset rejected');
    } finally {
      await db.query('DELETE FROM documents WHERE id = ANY($1)',[ids]);
    }
  });
  // M3.2: saving a bot never takes over another tenant's key, never resets the site key or language,
  // and a retried wizard create updates the same bot instead of failing or duplicating it.
  await control('M3.2-project-save-safe', async () => {
    const before = (await db.query('SELECT tenant_id,site_key FROM projects WHERE id=$1',[f.projects.b.id])).rows[0];
    const takeover = await request(tenantPath('a','projects'),'editor','POST',{projectKey:f.projects.b.projectKey,name:'M0 takeover attempt'});
    assert.equal(takeover.status,409,takeover.text); assert.equal(takeover.data.code,'PROJECT_KEY_TAKEN');
    assert.deepEqual((await db.query('SELECT tenant_id,site_key FROM projects WHERE id=$1',[f.projects.b.id])).rows[0],before,'foreign project unchanged');
    const key='m0-m32-wizard', siteKey='m0-m32-site-key-1';
    try {
      const created = await request(tenantPath('a','projects'),'editor','POST',{projectKey:key,name:'M0 wizard bot',siteKey,mustCreate:true,language:'en',languageMode:'auto'});
      assert.equal(created.status,201,created.text);
      const retried = await request(tenantPath('a','projects'),'editor','POST',{projectKey:key,name:'M0 wizard bot retry',siteKey,mustCreate:true});
      assert.equal(retried.status,201,retried.text); assert.equal(retried.data.id,created.data.id);
      const duplicate = await request(tenantPath('a','projects'),'editor','POST',{projectKey:key,name:'M0 other wizard',siteKey:'m0-m32-site-key-2',mustCreate:true});
      assert.equal(duplicate.status,409,duplicate.text);
      const edited = await request(tenantPath('a','projects'),'editor','POST',{projectKey:key,name:'M0 wizard bot edited'});
      assert.equal(edited.status,201,edited.text);
      const row=(await db.query('SELECT site_key,language,language_mode,name,tenant_id FROM projects WHERE project_key=$1',[key])).rows[0];
      assert.deepEqual([row.site_key,row.language,row.language_mode,row.name,row.tenant_id],[siteKey,'en','auto','M0 wizard bot edited',f.tenants.a.id]);
    } finally {
      await db.query('DELETE FROM projects WHERE project_key=$1',[key]);
    }
  });
  // M3.1: a source with confirmed pages crawls exactly those (on allowed domains), not its entry URL or sitemap.
  await control('M3.1-selected-pages-restrict-ingestion', async () => {
    const pages=['http://127.0.0.1:45124/m31-a','http://127.0.0.1:45124/m31-b','http://127.0.0.1:45124/m31-a#dup','http://m0-outside.example/m31-c'];
    const source=(await db.query(`INSERT INTO sources(project_id,source_key,kind,entry_url,allowed_domains,source_config) VALUES($1,'m0-m31-selected','sitemap','http://127.0.0.1:45124/m31-sitemap.xml',$2,$3) RETURNING id`,
      [f.projects.a.id,['127.0.0.1'],JSON.stringify({selectedPages:pages})])).rows[0];
    const job=(await db.query(`INSERT INTO ingestion_jobs(project_id,source_id,status,requested_by) VALUES($1,$2,'queued','m0-regression') RETURNING id`,[f.projects.a.id,source.id])).rows[0];
    try {
      const worker = spawn(process.execPath,['--import','tsx','apps/ingest-worker/src/main.ts'],{env:process.env,stdio:['ignore','pipe','pipe']});
      let log = ''; worker.stdout.on('data',c=>log+=c); worker.stderr.on('data',c=>log+=c);
      const timeout = setTimeout(()=>worker.kill('SIGKILL'),30000);
      const [code] = await once(worker,'exit'); clearTimeout(timeout); assert.equal(code,0,log);
      const r=(await db.query('SELECT status,summary FROM ingestion_jobs WHERE id=$1',[job.id])).rows[0];
      assert.notEqual(r.status,'queued',log); assert.equal(r.summary.discovered,2,JSON.stringify(r.summary));
      assert.deepEqual([...r.summary.failedUrls].sort(),['http://127.0.0.1:45124/m31-a','http://127.0.0.1:45124/m31-b']);
    } finally {
      await db.query('DELETE FROM ingestion_jobs WHERE id=$1',[job.id]); await db.query('DELETE FROM sources WHERE id=$1',[source.id]);
    }
  });
  // M3.6: a crawl whose pages fail to fetch must not delete what the source already indexed.
  await control('M3.6-failed-crawl-keeps-indexed-pages', async () => {
    const source=(await db.query(`INSERT INTO sources(project_id,source_key,kind,entry_url,allowed_domains,source_config) VALUES($1,'m0-m36-keep','sitemap','http://127.0.0.1:45124/m36-sitemap.xml',$2,$3) RETURNING id`,
      [f.projects.a.id,['127.0.0.1'],JSON.stringify({selectedPages:['http://127.0.0.1:45124/m36-a']})])).rows[0];
    await db.query(`INSERT INTO documents(project_id,source_id,canonical_url,title,doc_type) VALUES($1,$2,'http://127.0.0.1:45124/m36-unselected','M3.6 kept','html')`,[f.projects.a.id,source.id]);
    const job=(await db.query(`INSERT INTO ingestion_jobs(project_id,source_id,status,requested_by) VALUES($1,$2,'queued','m0-regression') RETURNING id`,[f.projects.a.id,source.id])).rows[0];
    try {
      const worker = spawn(process.execPath,['--import','tsx','apps/ingest-worker/src/main.ts'],{env:process.env,stdio:['ignore','pipe','pipe']});
      let log = ''; worker.stdout.on('data',c=>log+=c); worker.stderr.on('data',c=>log+=c);
      const timeout = setTimeout(()=>worker.kill('SIGKILL'),30000);
      const [code] = await once(worker,'exit'); clearTimeout(timeout); assert.equal(code,0,log);
      const r=(await db.query('SELECT summary FROM ingestion_jobs WHERE id=$1',[job.id])).rows[0];
      assert.equal(r.summary.failedUrls.length,1,JSON.stringify(r.summary)); assert.equal(r.summary.removed,0,JSON.stringify(r.summary));
      assert.equal((await db.query('SELECT 1 FROM documents WHERE source_id=$1',[source.id])).rowCount,1,log);
    } finally {
      await db.query('DELETE FROM ingestion_jobs WHERE id=$1',[job.id]); await db.query('DELETE FROM sources WHERE id=$1',[source.id]);
    }
  });
  // M4.1: CSV cells survive quotes, line breaks and accents, and formulas are neutralized.
  await control('M4.1-export-csv-escaped', async () => {
    const lead=(await db.query(`INSERT INTO lead_events(project_id,payload) VALUES($1,$2) RETURNING id`,
      [f.projects.a.id,JSON.stringify({name:'=HYPERLINK("http://m0.example")',email:'ñandú@example.test',company:'Acme, "Quoted"',need:'line 1\nline 2'})])).rows[0];
    try {
      const r=await request(tenantPath('a',`export/leads?projectKey=${f.projects.a.projectKey}`),'admin'); assert.equal(r.status,200,r.text);
      assert.ok(r.text.includes(`"'=HYPERLINK(""http://m0.example"")"`),r.text);
      assert.ok(r.text.includes('"ñandú@example.test"'),r.text);
      assert.ok(r.text.includes('"Acme, ""Quoted"""'),r.text);
      assert.ok(r.text.includes('"line 1\nline 2"'),r.text);
    } finally { await db.query('DELETE FROM lead_events WHERE id=$1',[lead.id]); }
  });
  // M3.8: installation counts as verified only from a widget session on one of the bot's own domains.
  await control('M3.8-installation-verified-by-allowed-origin', async () => {
    assert.equal((await request(tenantPath('a','deployments'),'outsider')).status,403);
    const stateOf = async () => { const r=await request(tenantPath('a','deployments'),'viewer'); assert.equal(r.status,200,r.text); return r.data.find(s=>s.projectKey===f.projects.a.projectKey); };
    assert.equal((await stateOf()).verifiedOrigin,'http://localhost:45103');
    await db.query(`UPDATE projects SET allowed_domains=ARRAY['m0-shop.example'] WHERE id=$1`,[f.projects.a.id]);
    let conv;
    try {
      assert.equal((await stateOf()).verifiedOrigin,null);
      conv=(await db.query(`INSERT INTO conversations(project_id,site_key,origin) VALUES($1,$2,'https://www.m0-shop.example') RETURNING id`,[f.projects.a.id,f.projects.a.siteKey])).rows[0];
      const s=await stateOf(); assert.equal(s.verifiedOrigin,'https://www.m0-shop.example'); assert.equal(typeof s.indexedDocuments,'number');
    } finally {
      if (conv) await db.query('DELETE FROM conversations WHERE id=$1',[conv.id]);
      await db.query(`UPDATE projects SET allowed_domains=ARRAY['localhost'] WHERE id=$1`,[f.projects.a.id]);
    }
  });
  await control('M3.2-tenant-crawl-guarded', async () => {
    assert.equal((await request(tenantPath('a','crawl'),'viewer','POST',{url:'https://m0-public.example/'})).status,403);
    assert.equal((await request(tenantPath('b','crawl'),'editor','POST',{url:'https://m0-public.example/'})).status,403);
    assert.equal((await request(tenantPath('a','crawl'),'editor','POST',{url:'ftp://127.0.0.1:45124/internal'})).status,400);
    assert.equal((await request(tenantPath('a','crawl'),'editor','POST',{url:'http://127.0.0.1:45124/internal'})).status,400);
  });
  // M3.4: a running job left by a stopped worker is ended with its cause; one a live worker holds is left alone.
  await control('M3.4-abandoned-running-job-recovered', async () => {
    const insertRunning = async () => (await db.query(`INSERT INTO ingestion_jobs(project_id,source_id,status,requested_by,started_at) VALUES($1,$2,'running','m0-regression',NOW()) RETURNING id`,[f.projects.a.id,f.sources.a.id])).rows[0].id;
    const abandoned = await insertRunning(), live = await insertRunning();
    const holder = new Client({connectionString:databaseUrl}); await holder.connect();
    try {
      await holder.query('SELECT pg_advisory_lock(hashtext($1))',[`ingestion_job:${live}`]);
      const worker = spawn(process.execPath,['--import','tsx','apps/ingest-worker/src/main.ts'],{env:process.env,stdio:['ignore','pipe','pipe']});
      let log = ''; worker.stdout.on('data',c=>log+=c); worker.stderr.on('data',c=>log+=c);
      const timeout = setTimeout(()=>worker.kill('SIGKILL'),30000);
      const [code] = await once(worker,'exit'); clearTimeout(timeout); assert.equal(code,0,log);
      const rows = Object.fromEntries((await db.query('SELECT id,status,error_text,finished_at FROM ingestion_jobs WHERE id = ANY($1)',[[abandoned,live]])).rows.map(r=>[r.id,r]));
      assert.equal(rows[abandoned].status,'failed',JSON.stringify(rows[abandoned])); assert.match(rows[abandoned].error_text,/worker stopped/i); assert.ok(rows[abandoned].finished_at);
      assert.equal(rows[live].status,'running',JSON.stringify(rows[live]));
    } finally {
      await holder.end();
      await db.query('DELETE FROM ingestion_jobs WHERE id = ANY($1)',[[abandoned,live]]);
    }
  });
  // F13/M6.2: the worker runs due schedules. The clock is controlled through next_run_at: an overdue schedule runs
  // once (no catch-up, no foreign source), paused/future ones wait, a pre-M6.1 one is only planned, an invalid one is
  // paused; a second run, two workers at once and a source with a queued job never queue the same due time twice.
  await control('F13-M6.2-schedule-runner', async () => {
    const runWorker = async () => {
      const worker = spawn(process.execPath,['--import','tsx','apps/ingest-worker/src/main.ts'],{env:process.env,stdio:['ignore','pipe','pipe']});
      let log = ''; worker.stdout.on('data',c=>log+=c); worker.stderr.on('data',c=>log+=c);
      const timeout = setTimeout(()=>worker.kill('SIGKILL'),30000);
      const [code] = await once(worker,'exit'); clearTimeout(timeout); assert.equal(code,0,log);
    };
    const ids = [], extraJobs = [], hour = 3600*1000;
    const insert = async (name, cron, active, next, sources=[f.sources.a.id]) => {
      const id = (await db.query(`INSERT INTO ingestion_schedules(tenant_id,name,source_ids,cron_expr,timezone,active,next_run_at) VALUES($1,$2,$3,$4,'UTC',$5,$6) RETURNING id`,[f.tenants.a.id,name,sources,cron,active,next])).rows[0].id;
      ids.push(id); return id;
    };
    const row = async (id) => (await db.query('SELECT active,last_run_at,next_run_at FROM ingestion_schedules WHERE id=$1',[id])).rows[0];
    const jobs = async (id) => (await db.query('SELECT source_id,status FROM ingestion_jobs WHERE requested_by=$1',[`schedule:${id}`])).rows;
    try {
      const pastNext = new Date(Date.now()-hour), futureNext = new Date(Date.now()+24*hour);
      const overdue = await insert('M0 M6.2 overdue','0 * * * *',true,new Date(Date.now()-3*24*hour),[f.sources.a.id,f.sources.b.id]);
      const paused = await insert('M0 M6.2 paused','0 * * * *',false,pastNext);
      const future = await insert('M0 M6.2 future','0 * * * *',true,futureNext);
      const legacy = await insert('M0 M6.2 legacy','0 * * * *',true,null);
      const invalid = await insert('M0 M6.2 invalid','every hour',true,pastNext);
      await runWorker();
      const first = await jobs(overdue); assert.equal(first.length,1,JSON.stringify(first)); assert.equal(first[0].source_id,f.sources.a.id);
      const o = await row(overdue); assert.ok(o.last_run_at); assert.ok(o.next_run_at>Date.now()&&o.next_run_at-Date.now()<=hour,String(o.next_run_at));
      assert.deepEqual(await row(paused),{active:false,last_run_at:null,next_run_at:pastNext});
      assert.deepEqual(await row(future),{active:true,last_run_at:null,next_run_at:futureNext});
      const l = await row(legacy); assert.equal(l.last_run_at,null); assert.ok(l.next_run_at>Date.now()&&l.next_run_at-Date.now()<=hour);
      assert.deepEqual(await row(invalid),{active:false,last_run_at:null,next_run_at:null});
      for (const id of [paused,future,legacy,invalid]) assert.equal((await jobs(id)).length,0);
      await runWorker();
      assert.equal((await jobs(overdue)).length,1,'a second run queued the same due time again');
      await db.query(`UPDATE ingestion_jobs SET status='failed' WHERE requested_by=$1 AND status IN ('queued','running')`,[`schedule:${overdue}`]);
      await db.query('UPDATE ingestion_schedules SET next_run_at=$2 WHERE id=$1',[overdue,pastNext]);
      await Promise.all([runWorker(),runWorker()]);
      assert.equal((await jobs(overdue)).length,2,'two workers must queue one due time once');
      await db.query(`UPDATE ingestion_jobs SET status='failed' WHERE requested_by=$1 AND status IN ('queued','running')`,[`schedule:${overdue}`]);
      extraJobs.push((await db.query(`INSERT INTO ingestion_jobs(project_id,source_id,status,requested_by) VALUES($1,$2,'queued','m0-regression') RETURNING id`,[f.projects.a.id,f.sources.a.id])).rows[0].id);
      await db.query('UPDATE ingestion_schedules SET next_run_at=$2 WHERE id=$1',[overdue,pastNext]);
      await runWorker();
      assert.equal((await jobs(overdue)).length,2,'a source with a queued job got another one');
      assert.ok((await row(overdue)).next_run_at>Date.now());
    } finally {
      await db.query('DELETE FROM ingestion_jobs WHERE requested_by = ANY($1) OR id = ANY($2)',[ids.map(id=>`schedule:${id}`),extraJobs]);
      await db.query('DELETE FROM ingestion_schedules WHERE id = ANY($1)',[ids]);
    }
  });
  // M4.2: rating first/update/several scores and CSAT aggregates against a known set; restores the seeded rating.
  await control('M4.2-csat-ratings-aggregate', async () => {
    const pa=f.projects.a, key='m0-m42-empty', csat=(q='')=>request(tenantPath('a',`analytics/satisfaction${q}`),'viewer');
    const rate=(id,score,comment)=>request(`/v1/widget/conversations/${id}/rating`,null,'POST',{score,comment});
    const zero={1:0,2:0,3:0,4:0,5:0}, extra=[];
    try {
      let r=await csat(); assert.equal(r.status,200,r.text);
      assert.deepEqual([r.data.total,r.data.avg,r.data.distribution],[1,4,{...zero,4:1}]);
      assert.equal((await request(tenantPath('a','projects'),'editor','POST',{projectKey:key,name:'M0 CSAT empty',siteKey:'m0-m42-site-key'})).status,201);
      r=await csat(`?projectKey=${key}`); assert.equal(r.status,200,r.text);
      assert.deepEqual([r.data.total,r.data.avg,r.data.distribution,r.data.recentComments],[0,0,zero,[]]);
      for(let i=0;i<2;i++) extra.push((await db.query('INSERT INTO conversations(project_id,site_key,origin) VALUES($1,$2,$3) RETURNING id',[pa.id,pa.siteKey,'http://localhost:45103'])).rows[0].id);
      assert.equal((await rate(extra[0],2)).status,200);
      assert.equal((await rate(extra[1],5,'M0 great')).status,200);
      r=await rate(f.conversations.a.id,1,'M0 updated rating'); assert.equal(r.status,200,r.text);
      assert.equal((await db.query('SELECT COUNT(*)::int n FROM conversation_ratings WHERE conversation_id=$1',[f.conversations.a.id])).rows[0].n,1);
      assert.equal((await rate(f.conversations.a.id,6)).status,400);
      r=await csat(); assert.equal(r.status,200,r.text);
      assert.deepEqual([r.data.total,r.data.avg,r.data.distribution],[3,2.67,{1:1,2:1,3:0,4:0,5:1}]);
      assert.equal(r.data.recentComments[0].comment,'M0 updated rating'); assert.ok(!r.text.includes(f.ratings.b.comment));
      r=await request(tenantPath('b','analytics/satisfaction'),'outsider'); assert.deepEqual([r.data.total,r.data.avg],[1,2]);
    } finally {
      if(extra.length) await db.query('DELETE FROM conversations WHERE id = ANY($1)',[extra]);
      await db.query('UPDATE conversation_ratings SET score=$2,comment=$3 WHERE conversation_id=$1',[f.conversations.a.id,f.ratings.a.score,f.ratings.a.comment]);
      await db.query('DELETE FROM projects WHERE project_key=$1',[key]);
    }
  });
  // M4.3: pending -> assigned -> closed with actor and dates; no second claim, no reopen, no viewer writes.
  await control('M4.3-handover-transitions', async () => {
    const conv=f.conversations.a.id, pa=f.projects.a.id, ids=[];
    const add=async()=>{const id=(await db.query('INSERT INTO handover_events(conversation_id,project_id,reason) VALUES($1,$2,$3) RETURNING id',[conv,pa,'M0 M4.3'])).rows[0].id;ids.push(id);return id;};
    const put=(id,action,role,body={})=>request(tenantPath('a',`handovers/${id}/${action}`),role,'PUT',body);
    try {
      const h=await add();
      let r=await put(h,'claim','editor'); assert.equal(r.status,200,r.text);
      assert.deepEqual([r.data.status,r.data.claimedBy,r.data.claimedByEmail],['assigned',f.users.editor.id,f.users.editor.email]); assert.ok(r.data.claimedAt);
      r=await put(h,'claim','admin'); assert.equal(r.status,409,r.text); assert.equal(r.data.status,'assigned');
      assert.equal((await put(h,'resolve','viewer')).status,403);
      r=await put(h,'resolve','admin',{notes:'M0 solved'}); assert.equal(r.status,200,r.text);
      assert.deepEqual([r.data.status,r.data.resolvedBy,r.data.resolvedByEmail,r.data.claimedBy,r.data.notes],['closed',f.users.admin.id,f.users.admin.email,f.users.editor.id,'M0 solved']); assert.ok(r.data.resolvedAt);
      assert.equal((await put(h,'resolve','admin')).status,409);
      assert.equal((await put(h,'claim','admin')).status,409);
      r=await request(tenantPath('a','handovers?status=closed'),'viewer'); const row=r.data.find(i=>i.id===h);
      assert.deepEqual([row?.claimedByEmail,row?.resolvedByEmail],[f.users.editor.email,f.users.admin.email]);
      const h2=await add();
      const both=await Promise.all([put(h2,'claim','editor'),put(h2,'claim','admin')]);
      assert.deepEqual(both.map(x=>x.status).sort(),[200,409]);
      const convPut=(status,role='editor')=>request(tenantPath('a',`conversations/${conv}/handover`),role,'PUT',{status});
      assert.equal((await convPut('assigned')).status,409);
      assert.equal((await convPut('pending')).status,400);
      r=await convPut('closed'); assert.equal(r.status,200,r.text); assert.deepEqual([r.data.id,r.data.status,r.data.resolvedBy],[h2,'closed',f.users.editor.id]);
      assert.equal((await db.query('SELECT status FROM handover_events WHERE id=$1',[f.handover.a.id])).rows[0].status,'pending');
    } finally {
      if(ids.length) await db.query('DELETE FROM handover_events WHERE id = ANY($1)',[ids]);
    }
  });
  // A tenant lead sink on a private address is stored as failed and never connected to; only the
  // operator's exact DEFAULT_LEAD_WEBHOOK_URL may be local.
  await control('M4.5-tenant-private-lead-sink-refused', async () => {
    const pa=f.projects.a.id, sink=(await db.query('SELECT lead_sink FROM projects WHERE id=$1',[pa])).rows[0].lead_sink;
    try {
      await db.query('UPDATE projects SET lead_sink=$2 WHERE id=$1',[pa,JSON.stringify({webhookUrl:'http://127.0.0.1:45124/webhook?tenant'})]);
      const r=await receiverDelta(()=>request('/v1/widget/leads',null,'POST',{conversationId:f.conversations.a.id,name:'M0 Lead',email:'m45-private@example.test',need:'M0 need text'}));
      assert.equal(r.status,202,r.text); assert.equal(r.data.deliveryStatus,'failed'); assert.deepEqual(r.receiverRequests,[]);
      const rows=(await db.query("SELECT delivery_status,delivery_response FROM lead_events WHERE payload->>'email'='m45-private@example.test'")).rows;
      assert.equal(rows.length,1); assert.equal(rows[0].delivery_status,'failed'); assert.match(rows[0].delivery_response.error,/private or reserved/i);
    } finally {
      await db.query('UPDATE projects SET lead_sink=$2 WHERE id=$1',[pa,sink]);
      await db.query("DELETE FROM analytics_events WHERE event_type='lead_submitted' AND payload->>'leadEventId' IN (SELECT id::text FROM lead_events WHERE payload->>'email'='m45-private@example.test')");
      await db.query("DELETE FROM lead_events WHERE payload->>'email'='m45-private@example.test'");
    }
  });
  // M4.5: leads are stored before delivery, keep the visitor's need, record delivery and can be retried.
  await control('M4.5-lead-stored-delivered-retry', async () => {
    const pa=f.projects.a.id, conv=f.conversations.a.id;
    const lead=(email)=>request('/v1/widget/leads',null,'POST',{conversationId:conv,name:'M0 Lead',email,need:'M0 need text'});
    const row=async(email)=>(await db.query("SELECT id,payload,delivery_status,delivery_response FROM lead_events WHERE payload->>'email'=$1",[email])).rows;
    const sink=(await db.query('SELECT lead_sink FROM projects WHERE id=$1',[pa])).rows[0].lead_sink;
    try {
      let r=await lead('m45-ok@example.test'); assert.equal(r.status,202,r.text); assert.equal(r.data.deliveryStatus,'delivered');
      let rows=await row('m45-ok@example.test'); assert.equal(rows.length,1); assert.equal(rows[0].payload.need,'M0 need text'); assert.equal(rows[0].delivery_status,'delivered');
      assert.equal((await request('/v1/widget/leads',null,'POST',{conversationId:conv,name:'M0 Lead',email:'not-an-email',need:'M0 need text'})).status,400);
      await db.query('UPDATE projects SET lead_sink=$2 WHERE id=$1',[pa,JSON.stringify({webhookUrl:'http://127.0.0.1:45124/fail'})]);
      r=await lead('m45-fail@example.test'); assert.equal(r.status,202,r.text); assert.equal(r.data.deliveryStatus,'failed');
      rows=await row('m45-fail@example.test'); assert.equal(rows.length,1,'lead lost when the receiver failed'); assert.match(rows[0].delivery_response.error,/private or reserved/i);
      const id=rows[0].id, retry=(role,key='a')=>request(tenantPath(key,`leads/${id}/retry`),role,'POST',{});
      assert.equal((await retry('viewer')).status,403);
      assert.equal((await retry('outsider','b')).status,404);
      assert.equal((await retry('editor')).data.deliveryStatus,'failed');
      await db.query('UPDATE projects SET lead_sink=$2 WHERE id=$1',[pa,sink]);
      r=await retry('editor'); assert.equal(r.status,200,r.text); assert.equal(r.data.deliveryStatus,'delivered');
      assert.equal((await row('m45-fail@example.test'))[0].delivery_status,'delivered');
      assert.equal((await retry('editor')).status,409);
    } finally {
      await db.query('UPDATE projects SET lead_sink=$2 WHERE id=$1',[pa,sink]);
      await db.query("DELETE FROM analytics_events WHERE event_type='lead_submitted' AND payload->>'leadEventId' IN (SELECT id::text FROM lead_events WHERE payload->>'email' LIKE 'm45-%')");
      await db.query("DELETE FROM lead_events WHERE payload->>'email' LIKE 'm45-%'");
    }
  });
  // M4.8: analytics against a known set; "answered" (not resolved), zero vs unknown, test and empty chats excluded.
  await control('M4.8-analytics-known-fixtures', async () => {
    const key='m0-m48-analytics', q=(path)=>request(tenantPath('a',`analytics/${path}?projectKey=${key}&period=30d`),'viewer');
    try {
      assert.equal((await request(tenantPath('a','projects'),'editor','POST',{projectKey:key,name:'M0 analytics',siteKey:'m0-m48-site-key'})).status,201);
      let t=await q('trends'); assert.equal(t.status,200,t.text);
      assert.deepEqual([t.data.totalConversations,t.data.answeredRate,t.data.handoverRate,t.data.avgMessagesPerConversation,t.data.avgConversationDurationMinutes],[0,null,null,null,null]);
      let g=await q('rag-quality'); assert.equal(g.status,200,g.text); assert.deepEqual([g.data.totalMessages,g.data.fallbackRate,g.data.coverageScore],[0,null,null]);
      const p=(await db.query('SELECT id,site_key FROM projects WHERE project_key=$1',[key])).rows[0];
      const conv=async(test=false)=>(await db.query("INSERT INTO conversations(project_id,site_key,origin,is_test,created_at) VALUES($1,$2,'http://localhost:45103',$3,NOW()-INTERVAL '2 hours') RETURNING id",[p.id,p.site_key,test])).rows[0].id;
      const msg=(c,role,min)=>db.query("INSERT INTO messages(conversation_id,project_id,role,body,created_at) VALUES($1,$2,$3,'M0',NOW()-INTERVAL '1 hour'+make_interval(mins=>$4::int))",[c,p.id,role,min]);
      const ev=(c,type)=>db.query(`INSERT INTO analytics_events(project_id,conversation_id,event_type,payload) VALUES($1,$2,$3,'{"confidence":0.9}')`,[p.id,c,type]);
      const c1=await conv(); await msg(c1,'user',0); await msg(c1,'assistant',2); await ev(c1,'message_sent'); await ev(c1,'response_served');
      const c2=await conv(); await msg(c2,'user',0); await msg(c2,'assistant',1); await ev(c2,'message_sent'); await ev(c2,'fallback');
      const c3=await conv(); await msg(c3,'user',0); await ev(c3,'message_sent'); await ev(c3,'response_served');
      await db.query('INSERT INTO handover_events(conversation_id,project_id,reason) VALUES($1,$2,$3)',[c3,p.id,'M0 M4.8']);
      await conv();
      const c5=await conv(true); await msg(c5,'user',0); await msg(c5,'assistant',30);
      t=await q('trends'); assert.equal(t.status,200,t.text);
      assert.deepEqual([t.data.totalConversations,t.data.answeredConversations,t.data.answeredRate,t.data.handoverRate,t.data.avgMessagesPerConversation,t.data.avgConversationDurationMinutes],[3,1,33,33,1.67,1.5]);
      const totals=t.data.dailySeries.reduce((a,d)=>({messages:a.messages+d.messages,answers:a.answers+d.answers,handovers:a.handovers+d.handovers}),{messages:0,answers:0,handovers:0});
      assert.deepEqual(totals,{messages:3,answers:2,handovers:1});
      g=await q('rag-quality'); assert.deepEqual([g.data.totalMessages,g.data.fallbackRate,g.data.coverageScore],[3,33.3,67]);
    } finally {
      await db.query('DELETE FROM projects WHERE project_key=$1',[key]);
    }
  });
  // M5.1 (F07): create/resend/revoke, mail to the local Mailpit, accept from a new session; expired, revoked, reused or other-email tokens open nothing.
  await control('F07-invitation-lifecycle', async () => {
    const emails=['m0-new-invite@example.test','m0-revoked-invite@example.test','m0-expired-invite@example.test'], password='M0-invited-password!';
    const mailToken=async(email,previous)=>{
      const deadline=performance.now()+5000;
      while(performance.now()<deadline) {
        const message=(await (await fetch('http://127.0.0.1:45126/api/v1/messages')).json()).messages.find(m=>m.To.some(t=>t.Address===email));
        const token=message&&(await (await fetch(`http://127.0.0.1:45126/api/v1/message/${message.ID}`)).json()).Text.match(/accept-invitation\?token=([0-9a-f]{64})/)?.[1];
        if(token&&token!==previous) return token;
        await delay(50);
      }
      throw new Error(`No invitation email for ${email} in local Mailpit`);
    };
    const pub=(path,body,cookie)=>request(path,null,'POST',body,cookie?{Cookie:cookie}:{});
    const invite=async(email,role='viewer')=>{const r=await request(tenantPath('a','invitations'),'admin','POST',{email,role});assert.equal(r.status,200,r.text);assert.equal(r.data.delivered,true);return r.data.invitation;};
    try {
      const created=await invite(' M0-New-Invite@Example.test ','editor'); assert.equal(created.email,emails[0]);
      const first=await mailToken(emails[0]);
      let r=await request(tenantPath('a',`invitations/${created.id}/resend`),'admin','POST',{}); assert.equal(r.status,200,r.text);
      const token=await mailToken(emails[0],first);
      assert.equal((await pub('/v1/invitations/lookup',{token:first})).status,400,'resend must invalidate the old token');
      assert.equal((await invite(emails[0],'editor')).id,created.id,'one open invitation per email');
      const token2=await mailToken(emails[0],token); // inviting again also replaces the token
      const listed=await request(tenantPath('a','invitations'),'viewer'); assert.equal(listed.status,200); assert.equal(listed.data.filter(i=>i.email===emails[0]).length,1);
      assert.equal((await request(tenantPath('a','invitations'),'admin','POST',{email:f.users.editor.email.toUpperCase(),role:'viewer'})).status,409);
      assert.equal((await request(tenantPath('a',`invitations/${created.id}/resend`),'outsider','POST',{})).status,403);
      r=await pub('/v1/invitations/accept',{token:token2},cookies.viewer); assert.equal(r.status,403,r.text); assert.equal(r.data.code,'EMAIL_MISMATCH');
      r=await pub('/v1/invitations/accept',{token:token2}); assert.equal(r.status,400,r.text); assert.equal(r.data.code,'PASSWORD_REQUIRED');
      r=await pub('/v1/invitations/lookup',{token:token2}); assert.equal(r.status,200,r.text);
      assert.deepEqual([r.data.email,r.data.role,r.data.hasAccount,r.data.signedInAs],[emails[0],'editor',false,null]);
      r=await pub('/v1/invitations/accept',{token:token2,password}); assert.equal(r.status,200,r.text); assert.equal(r.data.tenantId,f.tenants.a.id);
      const session=r.cookie.split(';')[0];
      assert.equal((await request(tenantPath('a','projects'),null,'GET',undefined,{Cookie:session})).status,200);
      assert.equal((await request(tenantPath('b','projects'),null,'GET',undefined,{Cookie:session})).status,403);
      assert.equal((await db.query('SELECT tm.role FROM tenant_memberships tm JOIN users u ON u.id=tm.user_id WHERE tm.tenant_id=$1 AND u.email=$2',[f.tenants.a.id,emails[0]])).rows[0]?.role,'editor');
      r=await pub('/v1/invitations/accept',{token:token2,password}); assert.equal(r.status,400); assert.equal(r.data.state,'used');
      const revoked=await invite(emails[1]); const revokedToken=await mailToken(emails[1]);
      assert.equal((await request(tenantPath('a',`invitations/${revoked.id}`),'admin','DELETE')).status,204);
      r=await pub('/v1/invitations/accept',{token:revokedToken,password}); assert.equal(r.status,400); assert.equal(r.data.state,'revoked');
      const expired=await invite(emails[2]); const expiredToken=await mailToken(emails[2]);
      await db.query("UPDATE invitations SET expires_at=NOW()-INTERVAL '1 minute' WHERE id=$1",[expired.id]);
      r=await pub('/v1/invitations/accept',{token:expiredToken,password}); assert.equal(r.status,400); assert.equal(r.data.state,'expired');
      assert.equal((await db.query('SELECT count(*)::int AS n FROM users WHERE email=ANY($1)',[emails.slice(1)])).rows[0].n,0);
      // Existing account: must sign in as the invited email; then the invitation adds the workspace without touching other memberships.
      await invite(f.users.outsider.email); const outsiderToken=await mailToken(f.users.outsider.email);
      r=await pub('/v1/invitations/accept',{token:outsiderToken,password}); assert.equal(r.status,401,r.text); assert.equal(r.data.code,'LOGIN_REQUIRED');
      r=await pub('/v1/invitations/accept',{token:outsiderToken},cookies.outsider); assert.equal(r.status,200,r.text);
      assert.equal((await request(tenantPath('a','projects'),'outsider')).status,200);
      assert.equal((await request(tenantPath('b','api-keys'),'outsider')).status,200,'existing admin role elsewhere kept');
    } finally {
      await db.query('DELETE FROM tenant_memberships WHERE tenant_id=$1 AND user_id=$2',[f.tenants.a.id,f.users.outsider.id]);
      await db.query('DELETE FROM users WHERE email=ANY($1)',[emails]);
      await db.query('DELETE FROM invitations WHERE email=ANY($1)',[[...emails,f.users.outsider.email,'super-invite@example.test']]);
    }
  });
  // M5.5: an expired key stops working without being deleted.
  await control('M5.5-api-key-expired', async () => {
    const created=await request(tenantPath('a','api-keys'),'admin','POST',{name:'M0 expiring key',scopes:['leads:read'],expiresAt:new Date(Date.now()+3600e3).toISOString()});
    assert.equal(created.status,201,created.text);
    try {
      const key={Authorization:`Bearer ${created.data.key}`};
      assert.equal((await request(tenantPath('a','leads'),null,'GET',null,key)).status,200);
      assert.equal((await request(tenantPath('a','export/leads'),null,'GET',null,key)).status,200);
      await db.query("UPDATE api_keys SET expires_at=NOW()-INTERVAL '1 minute' WHERE id=$1",[created.data.id]);
      const r=await request(tenantPath('a','leads'),null,'GET',null,key); assert.equal(r.status,401); assert.equal(r.data.code,'INVALID_API_KEY');
    } finally { await db.query('DELETE FROM api_keys WHERE id=$1',[created.data.id]); }
  });
  // M5.2: one account per person whatever the letter case of the email, roles kept; disabled accounts stay out.
  await control('M5.2-identity-email-case', async () => {
    const r=await request('/v1/auth/login',null,'POST',{email:'  M0-Editor@Example.TEST ',password:f.users.editor.password}); assert.equal(r.status,200,r.text); assert.equal(r.data.id,f.users.editor.id);
    const users=async()=>(await db.query('SELECT count(*)::int AS n FROM users')).rows[0].n, before=await users();
    const same=await request('/v1/admin/users','superadmin','POST',{email:' M0-Viewer@Example.TEST',displayName:'M0 viewer',platformRole:'member',status:'active'});
    assert.equal(same.status,201,same.text); assert.equal(same.data.id,f.users.viewer.id); assert.equal(await users(),before);
    assert.deepEqual(same.data.memberships.map(m=>[m.tenantId,m.role]),[[f.tenants.a.id,'viewer']]);
    const legacy=(await db.query(`INSERT INTO users(email,display_name,status) VALUES('M0-Legacy@Example.test','M0 legacy','active') RETURNING id`)).rows[0].id;
    try {
      const l=await request('/v1/admin/users','superadmin','POST',{email:'m0-legacy@example.test',displayName:'M0 legacy',status:'active'});
      assert.equal(l.status,201,l.text); assert.equal(l.data.id,legacy,'stored mixed-case account reused'); assert.equal(await users(),before+1);
    } finally { await db.query('DELETE FROM users WHERE id=$1',[legacy]); }
  });
  await control('M5.2-disabled-user-invitation', async () => {
    const token='m0-disabled-invitation-token-0001';
    const inv=(await db.query(`INSERT INTO invitations(tenant_id,email,role,token_hash) VALUES($1,$2,'viewer',$3) RETURNING id`,[f.tenants.b.id,f.users.disabled.email.toUpperCase(),createHash('sha256').update(token).digest('hex')])).rows[0].id;
    try {
      const r=await request('/v1/invitations/accept',null,'POST',{token,password:'M0-other-password!'}); assert.equal(r.status,403,r.text); assert.equal(r.data.code,'USER_DISABLED');
      assert.equal((await db.query('SELECT count(*)::int AS n FROM tenant_memberships WHERE tenant_id=$1 AND user_id=$2',[f.tenants.b.id,f.users.disabled.id])).rows[0].n,0);
      assert.equal((await db.query('SELECT accepted_at FROM invitations WHERE id=$1',[inv])).rows[0].accepted_at,null);
    } finally { await db.query('DELETE FROM invitations WHERE id=$1',[inv]); }
  });
  // M5.3: a workspace keeps one active admin, also under concurrent demotions; malformed roles are 400.
  await control('M5.3-last-admin-protected', async () => {
    const member=(id)=>tenantPath('a',`members/${id}`);
    const activeAdmins=async()=>(await db.query(`SELECT count(*)::int AS n FROM tenant_memberships tm JOIN users u ON u.id=tm.user_id WHERE tm.tenant_id=$1 AND tm.role='admin' AND u.status='active'`,[f.tenants.a.id])).rows[0].n;
    try {
      let r=await request(member(f.users.admin.id),'admin','PUT',{role:'viewer'}); assert.equal(r.status,409,r.text); assert.equal(r.data.code,'LAST_ADMIN');
      assert.equal((await request(member(f.users.admin.id),'admin','DELETE')).data.code,'LAST_ADMIN');
      assert.equal((await request(tenantPath('b',`members/${f.users.outsider.id}`),'outsider','DELETE')).status,409);
      assert.equal((await request(member(f.users.admin.id),'superadmin','PUT',{role:'editor'})).status,409,'superadmin too');
      await db.query(`UPDATE tenant_memberships SET role='admin' WHERE tenant_id=$1 AND user_id=$2`,[f.tenants.a.id,f.users.disabled.id]);
      assert.equal((await request(member(f.users.admin.id),'admin','PUT',{role:'viewer'})).status,409,'a disabled admin does not count');
      assert.equal((await request(member(f.users.admin.id),'admin','PUT',{role:'owner'})).status,400);
      assert.equal((await request(member(f.users.outsider.id),'admin','DELETE')).status,404);
      assert.equal((await request(member(f.users.editor.id),'admin','PUT',{role:'admin'})).status,200);
      const both=await Promise.all([request(member(f.users.admin.id),'admin','PUT',{role:'editor'}),request(member(f.users.editor.id),'editor','PUT',{role:'editor'})]);
      assert.equal(both.filter(x=>x.status===200).length,1,both.map(x=>x.text).join(' | ')); assert.equal(await activeAdmins(),1);
    } finally {
      for (const role of ['admin','editor','disabled']) await db.query('UPDATE tenant_memberships SET role=$1 WHERE tenant_id=$2 AND user_id=$3',[role==='disabled'?'viewer':role,f.tenants.a.id,f.users[role].id]);
    }
  });
} finally { await db.end(); }
await control('mail-delivered-only-to-local-receiver',async()=>{
  assert.equal((await request('/v1/auth/password/request-reset',null,'POST',{email:f.users.admin.email})).status,202);
  const response=await fetch('http://127.0.0.1:45126/api/v1/messages'); assert.equal(response.status,200);
  assert.ok((await response.text()).includes(f.users.admin.email),'Synthetic reset email not in local Mailpit');
});
await control('webhook-delivered-to-local-receiver',async()=>{
  assert.equal((await request(`/v1/widget/conversations/${f.conversations.a.id}/handover`,null,'POST',{reason:'M0 controlled local delivery'})).status,200);
  const deadline=performance.now()+5000; let received=false;
  while(performance.now()<deadline) {
    const items=await (await fetch('http://127.0.0.1:45124/state')).json();
    if(items.some(item=>item.url==='/webhook'&&item.body.includes(f.conversations.a.id))) {received=true;break;}
    await delay(50);
  }
  assert.ok(received,'Local webhook receiver did not receive synthetic event');
});
await control('F02-new-private-upload-public', async () => {
  const sentinel='M0 private original uploaded through actual endpoint';
  const uploaded=await fetch(api+tenantPath('a',`projects/${f.projects.a.projectKey}/assets/document`),{
    method:'POST',headers:{Cookie:cookies.admin,'Content-Type':'text/plain','x-upload-filename':'m0-upload.txt'},body:sentinel});
  assert.equal(uploaded.status,201); const asset=await uploaded.json();
  const db=new Client({connectionString:databaseUrl});await db.connect();
  try {await verifyDatabase(db);assert.equal((await db.query('SELECT visibility FROM sources WHERE project_id=$1 AND source_key=$2',[f.projects.a.id,asset.sourceKey])).rows[0].visibility,'private');}
  finally {await db.end();}
  const path=new URL(asset.url).pathname.replace(/^\/api/,'');
  const downloaded=await fetch(api+path);
  assert.ok([401,403,404].includes(downloaded.status)); assert.match(downloaded.headers.get('cache-control') || '', /no-store/);
  const authorized=await fetch(api+path,{headers:{Cookie:cookies.admin}}); assert.equal(authorized.status,200); assert.equal(await authorized.text(),sentinel);
});
// M1.3: private knowledge still answers visitors, but its original URL never reaches them.
await control('F02-private-original-not-cited', async () => {
  const r=await request('/v1/widget/messages',null,'POST',{conversationId:f.conversations.a.id,message:'M0 synthetic knowledge'});
  assert.equal(r.status,200); const answer=r.text.split('\n').filter(l=>l.startsWith('data: ')).map(l=>JSON.parse(l.slice(6))).find(e=>e.type==='answer')?.payload;
  assert.match(answer?.message??'',/synthetic knowledge/i,r.text);
  assert.ok(!r.text.includes('v1/assets/documents'), r.text);
});
// M1.5: the shared outbound policy rejects private destinations before any request reaches them.
async function receiverDelta(action){
  const before=await (await fetch('http://127.0.0.1:45124/state')).json();
  const r=await action();
  const after=await (await fetch('http://127.0.0.1:45124/state')).json();
  return {...r,receiverRequests:after.slice(before.length).map(item=>item.url)};
}
await control('F03-loopback-website-fetch', async () => {
  const r=await receiverDelta(()=>request(tenantPath('a',`projects/${f.projects.a.projectKey}/website-integration`),'admin','POST',{baseUrl:'http://127.0.0.1:45124/ssrf-probe'}));
  assert.equal(r.status,400); assert.equal(r.data.code,'INVALID_INPUT'); assert.deepEqual(r.receiverRequests,[]);
});
await control('F03-unsupported-scheme', async () => {
  const r=await request(tenantPath('a',`projects/${f.projects.a.projectKey}/crawl`),'editor','POST',{url:'ftp://127.0.0.1:45124/internal'});
  assert.equal(r.status,400); assert.equal(r.data.code,'INVALID_INPUT');
});
for(const [scenario,url] of [['original-loopback','http://127.0.0.1:45124/internal'],['dns-localhost','http://localhost:45124/internal'],['ipv6-loopback','http://[::1]:45124/internal'],['mapped-loopback','http://[::ffff:127.0.0.1]:45124/internal'],['credentials','http://user:pass@m0-public.example/'],['redirect-to-loopback','http://127.0.0.1:45124/redirect'],['slow-private-input','http://127.0.0.1:45124/slow'],['large-private-input','http://127.0.0.1:45124/large']]) {
  await control(`F03-${scenario}`, async () => {
    const r=await receiverDelta(()=>request(tenantPath('a',`projects/${f.projects.a.projectKey}/crawl`),'editor','POST',{url}));
    assert.equal(r.status,400,r.text); assert.equal(r.data.code,'INVALID_INPUT'); assert.deepEqual(r.receiverRequests,[]);
  });
}
await control('F03-missing-project-crawl', async () => assert.equal((await request(tenantPath('a','projects/m0-nonexistent-project/crawl'),'editor','POST',{url:'https://m0-public.example/'})).status,404));
await control('F03-private-source-rejected', async () => {
  const r=await request(tenantPath('a','sources'),'admin','POST',{projectKey:f.projectKey,sourceKey:'m0-private-entry',kind:'html',entryUrl:'http://169.254.169.254/latest/meta-data'});
  assert.equal(r.status,400,r.text);
});
for (const id of ['F05','F17']) rows.push({id,status:'browser-suite',detail:'See browser.json: populated route direct navigation and reload at 390/768/1440'});
rows.push({id:'original-audit',status:'source-reviewed',detail:'INFORME.md found in Windows Talkaris evidence workspace; SHA256 21e9a8c843ca37d171205e632ea37de8efc6152c0d22ce536cdec653e1161689. Original F01–F12/F16–F18 flows mapped; no production tests rerun.'});
// F03 public-origin timeout, size, redirect and DNS-rebinding limits: apps/chat-api/src/safe-fetch.test.ts (M1.5).
await saveResults('regressions',rows);
console.log(JSON.stringify(rows.map(({id,status})=>({id,status})),null,2));
