import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'node:http';
import { Client } from 'pg';
import assert from 'node:assert/strict';

// This smoke uses only the dedicated synthetic database created for M0.
const base = join(process.env.LOCALAPPDATA, 'TalkarisTools');
const secret = (await readFile(join(base, 'talkaris-password'), 'utf8')).trim();
const userPassword = (await readFile(join(base, 'native-user-password'), 'utf8')).trim();
const restoredFiles = process.argv.includes('--restored-files');
const restored = process.argv.includes('--restored') || restoredFiles;
const database = restoredFiles ? 'talkaris_restore_files' : restored ? 'talkaris_restore' : 'talkaris_dev';
const port = restored ? 45435 : 45434;
const common = Object.fromEntries(['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'USERPROFILE', 'LOCALAPPDATA'].filter(k => process.env[k]).map(k => [k, process.env[k]]));
const env = { ...common, NODE_ENV: 'development', DATABASE_URL: `postgresql://talkaris:${encodeURIComponent(secret)}@127.0.0.1:${port}/${database}`, ADMIN_BEARER_TOKEN: secret, LEAD_WEBHOOK_SHARED_SECRET: secret, JWT_SECRET: secret, INGEST_SERVICE_SECRET: (await import('node:crypto')).createHash('sha256').update(`synthetic-ingestion:${secret}`).digest('hex'), INGEST_API_ORIGIN: 'http://127.0.0.1:46101', CHAT_API_UPLOAD_DIR: join(base, restoredFiles ? 'restore-files-uploads' : restored ? 'restore-uploads' : 'uploads'), PORTAL_PUBLIC_URL: 'http://localhost:46103', API_INTERNAL_URL: 'http://127.0.0.1:46101', WIDGET_INTERNAL_URL: 'http://127.0.0.1:46102', CANONICAL_HOST: 'localhost', CORS_ORIGIN: 'http://localhost:46103' };
const children = [];
const db = new Client({ connectionString: env.DATABASE_URL });
const fixture = createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/markdown' });
  res.end('# Synthetic knowledge\n\nThe local test service answers questions about synthetic knowledge. This is a development-only document.');
});
function start(name, args, extra = {}) {
  const child = spawn(process.execPath, args, { cwd: resolve('.'), env: { ...env, ...extra }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.on('data', data => process.stderr.write(`[${name}] ${data}`));
  child.stdout.on('data', data => process.stdout.write(`[${name}] ${data}`));
  children.push({ name, child });
  return child;
}
async function ready(url, child) {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) throw new Error(`${url}: process exited with ${child.exitCode}`);
    try { const response = await fetch(url, { signal: AbortSignal.timeout(1000) }); if (response.ok) return; } catch {}
    await delay(500);
  }
  throw new Error(`${url}: readiness timeout`);
}
try {
  await db.connect();
  const identity = (await db.query('SELECT current_database() db, current_user usr, inet_server_port() port')).rows[0];
  assert.deepEqual(identity, { db: database, usr: 'talkaris', port });
  const tenant = (await db.query("SELECT id FROM tenants WHERE slug='platform-default'")).rows[0];
  assert.ok(tenant, 'synthetic tenant missing');
  await db.query(`INSERT INTO projects(tenant_id,project_key,name,site_key,bot_name,welcome_message,allowed_domains,prompt_policy)
    VALUES($1,'m0-native-bot','M0 native bot','m0-native-site','M0 bot','Welcome',ARRAY['localhost'], '{"guardrails":[],"outOfScopeMessage":"M0 fallback"}') ON CONFLICT (project_key) DO NOTHING`, [tenant.id]);
  const project = (await db.query("SELECT id, tenant_id, site_key FROM projects WHERE project_key='m0-native-bot'")).rows[0];
  assert.equal(project.tenant_id, tenant.id);
  assert.equal(project.site_key, 'm0-native-site');
  await db.query(`INSERT INTO sources(project_id,source_key,kind,entry_url,allowed_domains) VALUES($1,'m0-native-source','markdown','http://127.0.0.1:46124/document',ARRAY['127.0.0.1']) ON CONFLICT (project_id,source_key) DO NOTHING`, [project.id]);
  const source = (await db.query("SELECT id, entry_url FROM sources WHERE project_id=$1 AND source_key='m0-native-source'", [project.id])).rows[0];
  assert.equal(source.entry_url, 'http://127.0.0.1:46124/document');
  await new Promise((resolveListen, reject) => fixture.once('error', reject).listen(46124, '127.0.0.1', resolveListen));
  const api = start('api', ['--import', 'tsx', 'apps/chat-api/src/main.ts'], { PORT: '46101' });
  const worker = start('worker', ['--import', 'tsx', 'apps/ingest-worker/src/main.ts', '--watch']);
  const widget = start('widget', ['apps/widget/server.mjs'], { PORT: '46102', HOST: '127.0.0.1' });
  const portal = start('portal', ['apps/portal/dist/portal/server/server.mjs'], { PORT: '46103' });
  await Promise.all([ready('http://127.0.0.1:46101/health', api), ready('http://127.0.0.1:46102/frame.html', widget), ready('http://127.0.0.1:46103/health', portal)]);
  if (worker.exitCode !== null) throw new Error(`worker exited with ${worker.exitCode}`);
  for (const path of ['/', '/login', '/widget/frame.html']) {
    const response = await fetch(`http://localhost:46103${path}`);
    if (!response.ok) throw new Error(`portal ${path}: HTTP ${response.status}`);
  }
  const login = await fetch('http://localhost:46103/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'manuelxgon@gmail.com', password: userPassword }) });
  if (!login.ok) throw new Error(`synthetic login failed: HTTP ${login.status}`);
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('synthetic login did not return a session cookie');
  const tenants = await fetch('http://localhost:46103/api/v1/admin/tenants', { headers: { cookie } });
  if (!tenants.ok) throw new Error(`authenticated tenant request: HTTP ${tenants.status}`);
  const uploadText = 'M0 synthetic uploaded file for backup and restore.';
  let uploadUrl;
  if (restoredFiles) {
    uploadUrl = (await db.query("SELECT entry_url FROM sources WHERE project_id=$1 AND source_key='m0-native-upload-markdown'", [project.id])).rows[0]?.entry_url;
    assert.ok(uploadUrl, 'restored upload source missing');
  } else if (!restored) {
    const upload = await fetch(`http://localhost:46103/api/v1/portal/tenants/${tenant.id}/projects/m0-native-bot/assets/document`, { method: 'POST', headers: { cookie, 'content-type': 'text/plain', 'x-upload-filename': 'm0-native-upload.txt' }, body: uploadText });
    assert.equal(upload.status, 201, 'synthetic file upload');
    uploadUrl = (await upload.json()).url;
  }
  if (uploadUrl) {
    const downloaded = await fetch(uploadUrl, { headers: { cookie } });
    assert.equal(downloaded.status, 200, 'synthetic file download');
    assert.equal(await downloaded.text(), uploadText);
  }
  const session = await fetch('http://localhost:46103/api/v1/widget/sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ siteKey: 'm0-native-site', origin: 'http://localhost:46103' }) });
  assert.equal(session.status, 201, 'widget session');
  const { conversationId } = await session.json();
  const answers = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const message = await fetch('http://localhost:46103/api/v1/widget/messages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ conversationId, message: 'Synthetic test question' }) });
    assert.equal(message.status, 200, 'widget message');
    const event = JSON.parse((await message.text()).trim().replace(/^data: /, ''));
    assert.equal(event.type, 'answer');
    assert.ok(event.payload.message);
    answers.push(event.payload.message);
  }
  assert.equal(answers[0], answers[1], 'synthetic response must be deterministic');
  assert.equal(Number((await db.query('SELECT count(*) FROM messages WHERE conversation_id=$1', [conversationId])).rows[0].count), 4);
  const job = (await db.query("INSERT INTO ingestion_jobs(project_id,source_id,status,requested_by) VALUES($1,$2,'queued','m0-native-smoke') RETURNING id", [project.id, source.id])).rows[0];
  let jobStatus;
  for (let attempt = 0; attempt < 75; attempt++) {
    jobStatus = (await db.query('SELECT status, error_text FROM ingestion_jobs WHERE id=$1', [job.id])).rows[0];
    if (jobStatus.status === 'done' || jobStatus.status === 'failed') break;
    await delay(1000);
  }
  assert.equal(jobStatus.status, 'done', `ingestion: ${jobStatus.error_text || jobStatus.status}`);
  assert.ok(Number((await db.query('SELECT count(*) FROM chunks WHERE project_id=$1', [project.id])).rows[0].count) > 0, 'ingestion produced no chunks');
  if (worker.exitCode !== null) throw new Error(`worker exited with ${worker.exitCode}`);
  console.log('Native smoke: portal, authentication, widget conversation, message persistence and synthetic ingestion passed.');
  if (process.argv.includes('--serve')) {
    console.log('Synthetic portal: http://localhost:46103 (Ctrl+C to stop)');
    await new Promise(resolveStop => {
      process.once('SIGINT', resolveStop);
      process.once('SIGTERM', resolveStop);
    });
  }
} finally {
  for (const { child } of children) if (child.exitCode === null) child.kill();
  fixture.close();
  await db.end();
}
