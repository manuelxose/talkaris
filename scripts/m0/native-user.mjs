import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { Client } from 'pg';

const base = join(process.env.LOCALAPPDATA, 'TalkarisTools');
const dbPassword = (await readFile(join(base, 'talkaris-password'), 'utf8')).trim();
const passwordPath = join(base, 'native-user-password');
try { await writeFile(passwordPath, randomBytes(24).toString('hex'), { flag: 'wx' }); }
catch (error) { if (error.code !== 'EEXIST') throw error; }
const password = (await readFile(passwordPath, 'utf8')).trim();
assert.ok(password.length >= 16, 'Synthetic password is invalid');
const restored = process.argv.includes('--restored');
const database = process.argv.includes('--security') ? 'talkaris_security' : restored ? 'talkaris_restore' : 'talkaris_dev';
const port = restored ? 45435 : 45434;
const client = new Client({ connectionString: `postgresql://talkaris:${encodeURIComponent(dbPassword)}@127.0.0.1:${port}/${database}` });
try {
  await client.connect();
  const identity = (await client.query('SELECT current_database() db, current_user usr, inet_server_port() port')).rows[0];
  assert.deepEqual(identity, { db: database, usr: 'talkaris', port });
  const hash = await bcrypt.hash(password, 10);
  await client.query('BEGIN');
  const tenant = (await client.query("INSERT INTO tenants(slug,name) VALUES('platform-default','Talkaris local') ON CONFLICT (slug) DO UPDATE SET slug=EXCLUDED.slug RETURNING id")).rows[0];
  await client.query("INSERT INTO tenants(slug,name) VALUES('m0-local-second','M0 synthetic second tenant') ON CONFLICT (slug) DO NOTHING");
  await client.query(`INSERT INTO projects(tenant_id,project_key,name,site_key,bot_name,welcome_message,allowed_domains,prompt_policy)
    VALUES($1,'m0-native-bot','M0 native bot','m0-native-site','M0 bot','Welcome',ARRAY['localhost'], '{"guardrails":[],"outOfScopeMessage":"M0 fallback"}') ON CONFLICT (project_key) DO NOTHING`, [tenant.id]);
  const project = (await client.query("SELECT id, tenant_id, site_key FROM projects WHERE project_key='m0-native-bot'")).rows[0];
  assert.equal(project.tenant_id, tenant.id);
  assert.equal(project.site_key, 'm0-native-site');
  await client.query(`INSERT INTO sources(project_id,source_key,kind,entry_url,allowed_domains) VALUES($1,'m0-native-source','markdown','http://127.0.0.1:46124/document',ARRAY['127.0.0.1']) ON CONFLICT (project_id,source_key) DO NOTHING`, [project.id]);
  await client.query("UPDATE platform_settings SET demo_project_key='m0-native-bot', demo_site_key='m0-native-site' WHERE id='default'");
  await client.query(`INSERT INTO users(email,password_hash,display_name,platform_role,status,email_verified_at)
    VALUES($1,$2,'Manuel (synthetic test)','superadmin','active',NOW())
    ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash, platform_role='superadmin', status='active', email_verified_at=NOW(), updated_at=NOW()`, ['manuelxgon@gmail.com', hash]);
  for (const role of ['admin', 'editor', 'viewer']) {
    const user = (await client.query(`INSERT INTO users(email,password_hash,display_name,platform_role,status,email_verified_at)
      VALUES($1,$2,$3,'member','active',NOW()) ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash, platform_role='member', status='active', email_verified_at=NOW() RETURNING id`, [`m0-${role}@example.test`, hash, `M0 ${role}`])).rows[0];
    await client.query('INSERT INTO tenant_memberships(tenant_id,user_id,role) VALUES($1,$2,$3) ON CONFLICT (tenant_id,user_id) DO UPDATE SET role=EXCLUDED.role', [tenant.id, user.id, role]);
  }
  await client.query('COMMIT');
  console.log(`Synthetic user configured in ${database}. Password file: ${passwordPath}`);
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  throw error;
} finally { await client.end(); }
