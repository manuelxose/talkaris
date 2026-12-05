// M1.4: move legacy flat private originals (assets/documents/<file>) into the owning
// tenant/project folder and rewrite their references. Dry run unless --apply is passed.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

export function sanitizePathSegment(value: string): string {
  const normalized = value
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return normalized || "asset";
}

export type MigrationReport = {
  moved: Array<{ from: string; to: string; references: number }>;
  orphaned: string[];
  ambiguous: string[];
  conflicts: string[];
  unexpected: string[];
};

type Db = Pick<Client, "query">;
const SAFE_NAME = /^[a-zA-Z0-9_.-]+$/;
// Same normalisation as the download route: strip origin and the optional /api proxy prefix.
const PATH_OF = (column: string) => `regexp_replace(${column}, '^https?://[^/]+(/api)?', '')`;

export async function migratePrivateAssets(db: Db, uploadsRoot: string, apply: boolean): Promise<MigrationReport> {
  const report: MigrationReport = { moved: [], orphaned: [], ambiguous: [], conflicts: [], unexpected: [] };
  const assetsRoot = path.join(uploadsRoot, "assets");
  const documentsRoot = path.join(assetsRoot, "documents");
  for (const entry of await fs.readdir(assetsRoot, { withFileTypes: true }).catch(() => [])) {
    if (!(entry.isDirectory() && ["documents", "logos"].includes(entry.name))) report.unexpected.push(`assets/${entry.name}`);
  }
  for (const entry of await fs.readdir(documentsRoot, { withFileTypes: true }).catch(() => [])) {
    if (entry.isDirectory()) continue;
    if (!entry.isFile() || !SAFE_NAME.test(entry.name)) { report.unexpected.push(`assets/documents/${entry.name}`); continue; }
    const oldPath = `/v1/assets/documents/${entry.name}`;
    const owners = await db.query<{ tenant_id: string; project_key: string }>(
      `SELECT DISTINCT p.tenant_id, p.project_key FROM projects p JOIN sources s ON s.project_id = p.id WHERE ${PATH_OF("s.entry_url")} = $1
       UNION SELECT DISTINCT p.tenant_id, p.project_key FROM projects p JOIN documents d ON d.project_id = p.id WHERE ${PATH_OF("d.canonical_url")} = $1`,
      [oldPath]);
    if (owners.rows.length === 0) { report.orphaned.push(oldPath); continue; }
    if (owners.rows.length > 1) { report.ambiguous.push(oldPath); continue; }
    const { tenant_id, project_key } = owners.rows[0];
    const folder = path.join(documentsRoot, sanitizePathSegment(tenant_id), sanitizePathSegment(project_key));
    const newPath = `/v1/assets/documents/${sanitizePathSegment(tenant_id)}/${sanitizePathSegment(project_key)}/${entry.name}`;
    const source = path.join(documentsRoot, entry.name);
    const target = path.join(folder, entry.name);
    if (await fs.stat(target).then(() => true, () => false)) { report.conflicts.push(oldPath); continue; }
    if (!apply) { report.moved.push({ from: oldPath, to: newPath, references: 0 }); continue; }
    // Copy first, then repoint references, then delete: a crash leaves a duplicate, never a dangling reference.
    await fs.mkdir(folder, { recursive: true });
    await fs.copyFile(source, target, fs.constants.COPYFILE_EXCL);
    let references = 0;
    try {
      await db.query("BEGIN");
      for (const [table, column] of [["sources", "entry_url"], ["documents", "canonical_url"]] as const) {
        const updated = await db.query(
          `UPDATE ${table} SET ${column} = left(${column}, length(${column}) - length($1)) || $2 WHERE ${PATH_OF(column)} = $1`,
          [oldPath, newPath]);
        references += updated.rowCount ?? 0;
      }
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK").catch(() => undefined);
      await fs.rm(target, { force: true });
      throw error;
    }
    await fs.rm(source);
    report.moved.push({ from: oldPath, to: newPath, references });
  }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const databaseUrl = process.env["DATABASE_URL"];
  const uploadsRoot = process.env["CHAT_API_UPLOAD_DIR"];
  if (!databaseUrl || !uploadsRoot) throw new Error("DATABASE_URL and CHAT_API_UPLOAD_DIR are required");
  const apply = process.argv.includes("--apply");
  const db = new Client({ connectionString: databaseUrl });
  await db.connect();
  try {
    const report = await migratePrivateAssets(db, path.resolve(uploadsRoot), apply);
    console.log(JSON.stringify({ apply, ...report }, null, 2));
    if (report.ambiguous.length || report.conflicts.length || report.unexpected.length) process.exitCode = 2;
  } finally {
    await db.end();
  }
}
