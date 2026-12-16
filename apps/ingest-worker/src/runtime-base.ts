// @ts-nocheck
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Pool } from "pg";
import jwt from "jsonwebtoken";
import { inferLanguage, nextScheduleRun, normalizeDocumentText, splitIntoSemanticChunks } from "@tecnoria-chat/core";
import { z } from "zod";
import { YoutubeTranscript } from "youtube-transcript";
import { Client as NotionClient } from "@notionhq/client";
import { PDFParse } from "pdf-parse";
import { safeFetch } from "@tecnoria-chat/infrastructure";
import { jobOutcome } from "./job-outcome.js";
import { selectedPageEntries } from "./selected-pages.js";
import { urlsToRemove } from "./source-sync.js";
const envSchema = z.object({
    DATABASE_URL: z.string().min(1),
    FETCH_TIMEOUT_MS: z.coerce.number().default(15000),
    CRAWLER_USER_AGENT: z.string().default("TalkarisIngest/0.1 (+https://talkaris.com)"),
    YOUTUBE_API_KEY: z.string().optional(),
    NOTION_TOKEN: z.string().optional(),
    GOOGLE_AI_API_KEY: z.string().optional(),
    INGEST_SERVICE_SECRET: z.string().optional(),
    INGEST_API_ORIGIN: z.string().optional(),
    FETCH_MAX_BYTES: z.coerce.number().int().positive().default(20 * 1024 * 1024),
    CRAWL_MAX_PAGES: z.coerce.number().int().positive().default(500),
});
const env = envSchema.parse(process.env);
const pool = new Pool({ connectionString: env.DATABASE_URL });
function hashText(input) {
    return createHash("sha256").update(input).digest("hex");
}
function compilePattern(pattern) {
    try {
        return new RegExp(pattern, "i");
    }
    catch {
        const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(escaped, "i");
    }
}
function urlAllowed(url, allowedDomains) {
    if (!allowedDomains.length) {
        return true;
    }
    const hostname = new URL(url).hostname;
    return allowedDomains.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`));
}
function shouldInclude(url, includePatterns, excludePatterns) {
    const included = includePatterns.length === 0 || includePatterns.some((pattern) => compilePattern(pattern).test(url));
    if (!included) {
        return false;
    }
    return !excludePatterns.some((pattern) => compilePattern(pattern).test(url));
}
function inferCategoryFromUrl(url, fallback) {
    const pathname = new URL(url).pathname;
    if (pathname.includes("/servicios/"))
        return "servicios";
    if (pathname.includes("/faq"))
        return "faq";
    if (pathname.includes("/blog"))
        return "blog";
    if (pathname.includes("/contacto"))
        return "contacto";
    return fallback;
}
function decodeHtml(input) {
    return input
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}
function extractTagText(html, tag) {
    const match = html.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
    return match ? decodeHtml(match[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim() : "";
}
function extractCanonical(html, fallback) {
    const match = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["'][^>]*>/i)
        ?? html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["'][^>]*>/i);
    return match?.[1]?.trim() || fallback;
}
function stripToMeaningfulText(html) {
    return decodeHtml(html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<(nav|footer|header|aside|noscript|form)[\s\S]*?<\/\1>/gi, " ")
        .replace(/<!--([\s\S]*?)-->/g, " ")
        .replace(/<[^>]+>/g, " "))
        .replace(/\s+/g, " ")
        .trim();
}
function deriveTitleFromUrl(url) {
    try {
        const pathname = new URL(url).pathname;
        const last = pathname.split("/").filter(Boolean).pop() ?? url;
        const cleaned = decodeURIComponent(last).replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
        return cleaned || url;
    }
    catch {
        return url;
    }
}
function extractMarkdownTitle(text, url) {
    const heading = text.match(/^\s{0,3}#\s+(.+)$/m)?.[1]?.trim();
    return heading || deriveTitleFromUrl(url);
}
function extractTextDocument(url, text, defaultCategory, headers, sourceType) {
    const normalized = normalizeDocumentText(text);
    const title = sourceType === "markdown" ? extractMarkdownTitle(normalized, url) : deriveTitleFromUrl(url);
    const category = inferCategoryFromUrl(url, defaultCategory);
    return {
        canonicalUrl: url,
        title,
        h1: title,
        language: inferLanguage(normalized, "es"),
        text: normalized,
        docType: sourceType,
        sectionPath: [title],
        category,
        metadata: {
            title,
            category: category ?? "general",
            sourceType,
        },
        rawChecksum: hashText(normalized),
        etag: headers.etag ?? null,
        lastModified: headers.lastModified ?? null,
    };
}
async function extractPdfDocument(job, url, fetched, headers) {
    const parser = new PDFParse({ data: fetched.buffer });
    try {
        const result = await parser.getText();
        const normalized = normalizeDocumentText(result.text ?? "");
        const title = result.info?.Title?.trim() || deriveTitleFromUrl(url);
        const category = inferCategoryFromUrl(url, job.default_category);
        return {
            canonicalUrl: url,
            title,
            h1: title,
            language: inferLanguage(normalized, "es"),
            text: normalized,
            docType: "pdf",
            sectionPath: [title],
            category,
            metadata: {
                title,
                category: category ?? "general",
                pages: result.total,
                sourceType: "pdf",
            },
            rawChecksum: hashText(normalized),
            etag: headers.etag ?? null,
            lastModified: headers.lastModified ?? null,
        };
    }
    finally {
        await parser.destroy();
    }
}
async function fetchText(url, job) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.FETCH_TIMEOUT_MS);
    try {
        const upload = job?.source_config?.upload;
        if (!upload) {
            // M1.5: tenant-supplied URLs go through the shared outbound policy.
            const response = await safeFetch(url, { headers: { "user-agent": env.CRAWLER_USER_AGENT }, timeoutMs: env.FETCH_TIMEOUT_MS, maxBytes: env.FETCH_MAX_BYTES });
            if (!response.ok) {
                throw Object.assign(new Error(`Fetch failed for ${url}: ${response.status}`), { status: response.status });
            }
            return {
                body: response.text(),
                buffer: response.body,
                etag: response.headers.get("etag"),
                lastModified: response.headers.get("last-modified"),
                contentType: response.headers.get("content-type"),
            };
        }
        let target = url;
        const headers = { "user-agent": env.CRAWLER_USER_AGENT };
        if (upload) {
            if (!env.INGEST_SERVICE_SECRET || env.INGEST_SERVICE_SECRET.length < 32 || !env.INGEST_API_ORIGIN) throw new Error("Private ingestion service is not configured");
            const origin = new URL(env.INGEST_API_ORIGIN);
            if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw new Error("Invalid private ingestion API origin");
            target = new URL(`/v1/internal/ingestion/${job.id}/asset`, origin).toString();
            headers.authorization = `Bearer ${jwt.sign({ sourceId: job.source_id, projectId: job.project_id }, env.INGEST_SERVICE_SECRET, { algorithm: 'HS256', subject: job.id, issuer: 'talkaris-worker', audience: 'talkaris-ingestion', expiresIn: 60 })}`;
        }
        const response = await fetch(target, {
            headers,
            ...(upload ? { redirect: 'error' } : {}),
            signal: controller.signal,
        });
        if (!response.ok) {
            throw new Error(`Fetch failed for ${url}: ${response.status}`);
        }
        const clone = response.clone();
        const buffer = Buffer.from(await response.arrayBuffer());
        let body = "";
        try {
            body = await clone.text();
        }
        catch {
            body = "";
        }
        return {
            body,
            buffer,
            etag: response.headers.get("etag"),
            lastModified: response.headers.get("last-modified"),
            contentType: response.headers.get("content-type"),
        };
    }
    finally {
        clearTimeout(timeout);
    }
}
function parseSitemap(xml) {
    const matches = [...xml.matchAll(/<url>(.*?)<\/url>/gms)];
    const urls = matches.map((match) => {
        const block = match[1];
        const url = block.match(/<loc>(.*?)<\/loc>/i)?.[1]?.trim();
        const lastModified = block.match(/<lastmod>(.*?)<\/lastmod>/i)?.[1]?.trim() ?? null;
        return url ? { url, lastModified } : null;
    });
    return urls.filter((item) => Boolean(item));
}
async function discoverUrls(job) {
    const allowedDomains = [...new Set([...(job.source_domains ?? []), ...(job.project_domains ?? [])])];
    // M3.1: pages confirmed in the wizard are the crawl, not metadata: only those are fetched.
    const selected = job.source_config?.selectedPages;
    if (Array.isArray(selected) && selected.length) {
        return selectedPageEntries(selected, allowedDomains, env.CRAWL_MAX_PAGES);
    }
    if (job.kind !== "sitemap") {
        return [{ url: job.entry_url }];
    }
    const { body } = await fetchText(job.entry_url);
    return parseSitemap(body).filter((entry) => {
        return urlAllowed(entry.url, allowedDomains) && shouldInclude(entry.url, job.include_patterns ?? [], job.exclude_patterns ?? []);
    }).slice(0, env.CRAWL_MAX_PAGES);
}
function extractDocument(url, html, defaultCategory, headers) {
    const title = extractTagText(html, "title") || extractTagText(html, "h1") || url;
    const h1 = extractTagText(html, "h1") || title;
    const canonicalUrl = extractCanonical(html, url);
    const text = stripToMeaningfulText(html);
    const language = html.match(/<html[^>]+lang=["']([^"']+)["']/i)?.[1] || inferLanguage(text, "es");
    const category = inferCategoryFromUrl(canonicalUrl, defaultCategory);
    const metadata = {
        title,
        h1,
        category: category ?? "general",
    };
    return {
        canonicalUrl,
        title,
        h1,
        language,
        text,
        docType: "html",
        sectionPath: [h1],
        category,
        metadata,
        rawChecksum: hashText(text),
        etag: headers.etag ?? null,
        lastModified: headers.lastModified ?? null,
    };
}
async function claimNextJob() {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const result = await client.query(`
        SELECT
          j.id,
          j.project_id,
          j.source_id,
          s.source_key,
          s.kind,
          s.entry_url,
          s.include_patterns,
          s.exclude_patterns,
          s.allowed_domains AS source_domains,
          s.visibility,
          s.default_category,
          s.source_config,
          p.allowed_domains AS project_domains
        FROM ingestion_jobs j
        INNER JOIN sources s ON s.id = j.source_id
        INNER JOIN projects p ON p.id = j.project_id
        WHERE j.status = 'queued'
        ORDER BY j.created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      `);
        if (!result.rowCount) {
            await client.query("ROLLBACK");
            client.release();
            return null;
        }
        const job = result.rows[0];
        await client.query(`UPDATE ingestion_jobs
       SET status = 'running', started_at = NOW(), error_text = NULL
       WHERE id = $1`, [job.id]);
        // M3.4: the session lock lives as long as this worker's connection, so a crashed worker releases it.
        await client.query("SELECT pg_advisory_lock(hashtext($1))", [jobLockKey(job.id)]);
        await client.query("COMMIT");
        return { job, lockClient: client };
    }
    catch (error) {
        await client.query("ROLLBACK").catch(() => { });
        client.release();
        throw error;
    }
}
function jobLockKey(jobId) {
    return `ingestion_job:${jobId}`;
}
// M3.4: a running job whose lock nobody holds was left behind by a worker that stopped; end it with the cause.
async function recoverAbandonedJobs() {
    const running = await pool.query("SELECT id FROM ingestion_jobs WHERE status = 'running'");
    const recovered = [];
    for (const { id } of running.rows) {
        const result = await pool.query(`UPDATE ingestion_jobs
       SET status = 'failed', finished_at = NOW(),
           error_text = 'The worker stopped before finishing this job; queue it again'
       WHERE id = $1 AND status = 'running' AND pg_try_advisory_xact_lock(hashtext($2))`, [id, jobLockKey(id)]);
        if (result.rowCount) recovered.push(id);
    }
    return recovered;
}
async function upsertDocument(client, job, document) {
    const normalizedText = normalizeDocumentText(document.text);
    if (!normalizedText) {
        return "skipped";
    }
    const existing = await client.query(`SELECT id, current_version, latest_checksum
     FROM documents
     WHERE project_id = $1 AND canonical_url = $2
     LIMIT 1`, [job.project_id, document.canonicalUrl]);
    let documentId;
    let nextVersion;
    if (!existing.rowCount) {
        const insertDocument = await client.query(`INSERT INTO documents (project_id, source_id, canonical_url, title, doc_type, language, category, visibility, current_version, latest_checksum, metadata, last_ingested_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, NULL, $9::jsonb, NOW())
       RETURNING id`, [
            job.project_id,
            job.source_id,
            document.canonicalUrl,
            document.title,
            document.docType,
            document.language,
            document.category,
            job.visibility,
            JSON.stringify(document.metadata),
        ]);
        documentId = insertDocument.rows[0].id;
        nextVersion = 1;
    }
    else {
        documentId = existing.rows[0].id;
        if (existing.rows[0].latest_checksum === document.rawChecksum) {
            await client.query(`UPDATE documents
         SET last_ingested_at = NOW(), updated_at = NOW(), metadata = $2::jsonb
         WHERE id = $1`, [documentId, JSON.stringify(document.metadata)]);
            return "skipped";
        }
        nextVersion = Number(existing.rows[0].current_version) + 1;
    }
    const versionInsert = await client.query(`INSERT INTO document_versions (document_id, version_no, checksum, etag, last_modified, raw_text, normalized_text, section_path, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
     RETURNING id`, [
        documentId,
        nextVersion,
        document.rawChecksum,
        document.etag ?? null,
        document.lastModified ?? null,
        document.text,
        normalizedText,
        document.sectionPath,
        JSON.stringify(document.metadata),
    ]);
    const documentVersionId = versionInsert.rows[0].id;
    const chunks = splitIntoSemanticChunks(normalizedText, document.sectionPath, {
        targetSize: 900,
        overlap: 120,
    });
    for (const chunk of chunks) {
        const tokenEstimate = Math.ceil(chunk.body.length / 4);
        await client.query(`INSERT INTO chunks (project_id, document_id, document_version_id, chunk_index, heading, body, section_path, tokens_estimate, search_vector)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, to_tsvector('simple', $9))`, [
            job.project_id,
            documentId,
            documentVersionId,
            chunk.orderIndex,
            chunk.heading ?? null,
            chunk.body,
            chunk.sectionPath,
            tokenEstimate,
            `${chunk.heading ?? ""} ${chunk.body}`,
        ]);
    }
    await client.query(`UPDATE documents
     SET title = $2,
         doc_type = $3,
         language = $4,
         category = $5,
         visibility = $6,
         current_version = $7,
         latest_checksum = $8,
         metadata = $9::jsonb,
         last_ingested_at = NOW(),
         updated_at = NOW()
     WHERE id = $1`, [
        documentId,
        document.title,
        document.docType,
        document.language,
        document.category,
        job.visibility,
        nextVersion,
        document.rawChecksum,
        JSON.stringify(document.metadata),
    ]);
    return "processed";
}
async function finishWithOutcome(jobId, summary) {
    summary.outcome = jobOutcome(summary);
    if (summary.outcome === "failed") {
        await finishJob(jobId, "failed", summary, `All ${summary.failedUrls.length} URLs failed to fetch or index`);
        return;
    }
    await finishJob(jobId, "done", summary);
}
async function finishJob(jobId, status, summary, errorText) {
    await pool.query(`UPDATE ingestion_jobs
     SET status = $2,
         summary = $3::jsonb,
         error_text = $4,
         finished_at = NOW()
     WHERE id = $1`, [jobId, status, JSON.stringify(summary), errorText ?? null]);
}
// ── youtube handler ───────────────────────────────────────────────────────────
function extractYouTubeVideoId(url) {
    try {
        const u = new URL(url);
        if (u.hostname.includes("youtu.be"))
            return u.pathname.slice(1).split("?")[0] || null;
        return u.searchParams.get("v");
    }
    catch {
        return null;
    }
}
function extractYouTubePlaylistId(url) {
    try {
        return new URL(url).searchParams.get("list");
    }
    catch {
        return null;
    }
}
async function listPlaylistVideoIds(playlistId) {
    const apiKey = env.YOUTUBE_API_KEY;
    if (!apiKey)
        return [];
    const ids = [];
    let pageToken;
    do {
        const params = new URLSearchParams({
            part: "snippet",
            playlistId,
            maxResults: "50",
            key: apiKey,
            ...(pageToken ? { pageToken } : {}),
        });
        const res = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params}`, {
            signal: AbortSignal.timeout(env.FETCH_TIMEOUT_MS),
        });
        if (!res.ok)
            break;
        const data = (await res.json());
        for (const item of data.items ?? []) {
            const vid = item.snippet?.resourceId?.videoId;
            if (vid)
                ids.push(vid);
        }
        pageToken = data.nextPageToken;
    } while (pageToken);
    return ids;
}
async function fetchYouTube(job) {
    const cfg = job.source_config ?? {};
    const lang = cfg["lang"] ?? "es";
    const customTitle = cfg["title"];
    // Collect video IDs
    const videoIds = [];
    const playlistId = extractYouTubePlaylistId(job.entry_url);
    const directId = extractYouTubeVideoId(job.entry_url);
    if (playlistId) {
        const fromPlaylist = await listPlaylistVideoIds(playlistId);
        videoIds.push(...fromPlaylist);
        // Also add the video in the URL if present
        if (directId && !videoIds.includes(directId))
            videoIds.push(directId);
    }
    else if (directId) {
        videoIds.push(directId);
    }
    else {
        throw new Error(`Cannot extract video or playlist ID from URL: ${job.entry_url}`);
    }
    const docs = [];
    for (const videoId of videoIds) {
        try {
            const segments = await YoutubeTranscript.fetchTranscript(videoId, { lang });
            if (!segments.length)
                continue;
            const rawText = segments.map((s) => s.text).join(" ").replace(/\s+/g, " ").trim();
            const normalized = normalizeDocumentText(rawText);
            if (!normalized.trim())
                continue;
            const title = customTitle ?? `YouTube video ${videoId}`;
            const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
            docs.push({
                canonicalUrl: videoUrl,
                title,
                h1: title,
                language: inferLanguage(normalized, lang),
                text: normalized,
                docType: "youtube",
                sectionPath: [title],
                category: job.default_category,
                metadata: { title, videoId, sourceKey: job.source_key },
                rawChecksum: hashText(normalized),
                etag: null,
                lastModified: null,
            });
        }
        catch {
            // Skip videos without transcripts (private, restricted, etc.)
        }
    }
    return docs;
}
// ── notion handler ────────────────────────────────────────────────────────────
function extractNotionId(urlOrId) {
    // Strip hyphens and extract 32-char hex ID from URL or plain ID
    const raw = urlOrId.split("?")[0].split("#")[0];
    const last = raw.split("/").pop() ?? raw;
    const cleaned = last.replace(/-/g, "").slice(-32);
    // Re-insert hyphens: 8-4-4-4-12
    if (cleaned.length === 32) {
        return `${cleaned.slice(0, 8)}-${cleaned.slice(8, 12)}-${cleaned.slice(12, 16)}-${cleaned.slice(16, 20)}-${cleaned.slice(20)}`;
    }
    return urlOrId;
}
function richTextToString(richText) {
    return richText.map((rt) => rt.plain_text).join("");
}
function blocksToText(blocks) {
    const lines = [];
    for (const block of blocks) {
        const type = block.type;
        const b = block;
        const content = b[type];
        const rt = content?.["rich_text"];
        const text = rt ? richTextToString(rt) : "";
        if (text.trim())
            lines.push(text);
    }
    return lines.join("\n");
}
async function fetchNotion(job) {
    const cfg = job.source_config ?? {};
    const token = cfg["token"] ?? env.NOTION_TOKEN;
    if (!token)
        throw new Error("Notion integration token required in source_config.token");
    const notion = new NotionClient({ auth: token });
    const notionId = extractNotionId(job.entry_url);
    const docs = [];
    // Try as data source (database) first, then as page
    let pageIds = [];
    try {
        const dbResult = await notion.dataSources.query({ data_source_id: notionId, page_size: 100 });
        pageIds = dbResult.results.map((r) => r.id);
    }
    catch {
        // Not a database — treat as single page
        pageIds = [notionId];
    }
    for (const pageId of pageIds) {
        try {
            const page = await notion.pages.retrieve({ page_id: pageId });
            const blocksResult = await notion.blocks.children.list({ block_id: pageId, page_size: 100 });
            const rawText = blocksToText(blocksResult.results);
            const normalized = normalizeDocumentText(rawText);
            if (!normalized.trim())
                continue;
            // Extract page title from properties
            const props = page["properties"];
            const titleProp = props?.["Name"] ?? props?.["title"] ?? props?.["Title"];
            const titleRt = titleProp?.["title"];
            const title = titleRt ? richTextToString(titleRt) : pageId;
            const pageUrl = `https://www.notion.so/${pageId.replace(/-/g, "")}`;
            docs.push({
                canonicalUrl: pageUrl,
                title,
                h1: title,
                language: inferLanguage(normalized, "es"),
                text: normalized,
                docType: "notion",
                sectionPath: [title],
                category: job.default_category,
                metadata: { title, pageId, sourceKey: job.source_key },
                rawChecksum: hashText(normalized),
                etag: null,
                lastModified: null,
            });
        }
        catch {
            // Skip inaccessible pages
        }
    }
    return docs;
}
// ── api_endpoint handler ──────────────────────────────────────────────────────
async function fetchApiEndpoint(job) {
    const cfg = job.source_config ?? {};
    const customHeaders = cfg["headers"] ?? {};
    const method = (cfg["method"] ?? "GET").toUpperCase();
    const body = cfg["body"] ? JSON.stringify(cfg["body"]) : undefined;
    const contentPath = cfg["contentPath"]; // e.g. "data.items"
    const response = await safeFetch(job.entry_url, {
        method,
        headers: {
            "User-Agent": env.CRAWLER_USER_AGENT,
            "Accept": "application/json, text/plain, */*",
            ...customHeaders,
            ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body,
        timeoutMs: env.FETCH_TIMEOUT_MS,
        maxBytes: env.FETCH_MAX_BYTES,
    });
    if (!response.ok) {
        throw new Error(`API endpoint returned ${response.status}: ${job.entry_url}`);
    }
    const contentType = response.headers.get("content-type") ?? "";
    const rawText = response.text();
    let textContent;
    if (contentType.includes("application/json") || rawText.trimStart().startsWith("{") || rawText.trimStart().startsWith("[")) {
        try {
            let data = JSON.parse(rawText);
            // Optionally navigate a nested path like "data.items"
            if (contentPath) {
                for (const key of contentPath.split(".")) {
                    data = data?.[key];
                }
            }
            // Flatten to text: if array of objects, join their string values; else JSON.stringify
            if (Array.isArray(data)) {
                textContent = data.map((item) => typeof item === "string" ? item : Object.values(item).filter(v => typeof v === "string").join("\n")).join("\n\n");
            }
            else if (typeof data === "string") {
                textContent = data;
            }
            else {
                textContent = JSON.stringify(data, null, 2);
            }
        }
        catch {
            textContent = rawText;
        }
    }
    else {
        textContent = rawText;
    }
    const normalized = normalizeDocumentText(textContent);
    if (!normalized.trim())
        return [];
    const title = cfg["title"] ?? job.source_key;
    const checksum = hashText(normalized);
    return [{
            canonicalUrl: job.entry_url,
            title,
            h1: title,
            language: inferLanguage(normalized, "es"),
            text: normalized,
            docType: "api_endpoint",
            sectionPath: [title],
            category: job.default_category,
            metadata: { title, sourceKey: job.source_key },
            rawChecksum: checksum,
            etag: null,
            lastModified: null,
        }];
}
async function fetchGeminiFile(job) {
    if (!env.GOOGLE_AI_API_KEY)
        throw new Error("GOOGLE_AI_API_KEY not configured");
    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    const genAI = new GoogleGenerativeAI(env.GOOGLE_AI_API_KEY);
    const gemini = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const cfg = job.source_config;
    const extractionPrompt = cfg.prompt ??
        "Extrae todo el contenido informativo de este archivo. Devuelve texto estructurado con secciones y puntos clave en el idioma original del contenido.";
    // Fetch the raw file bytes
    const resp = await safeFetch(job.entry_url, { timeoutMs: 120_000, maxBytes: env.FETCH_MAX_BYTES });
    if (!resp.ok)
        throw new Error(`HTTP ${resp.status} fetching ${job.entry_url}`);
    const base64 = resp.body.toString("base64");
    const mimeType = (cfg.mediaType ?? resp.headers.get("content-type") ?? "application/octet-stream");
    const result = await gemini.generateContent([
        extractionPrompt,
        { inlineData: { data: base64, mimeType } },
    ]);
    const text = result.response.text()?.trim();
    if (!text)
        return [];
    const title = cfg.title ?? job.entry_url.split("/").pop() ?? job.source_key;
    const checksum = hashText(text);
    const docType = mimeType.split("/")[0] ?? "media";
    return [{
            canonicalUrl: job.entry_url,
            title,
            h1: title,
            language: inferLanguage(text, "es"),
            text,
            docType,
            sectionPath: [title],
            category: job.default_category,
            metadata: { mimeType, source: "gemini_file", sourceKey: job.source_key },
            rawChecksum: checksum,
            etag: null,
            lastModified: null,
        }];
}
async function processJob(job) {
    const summary = {
        discovered: 0,
        fetched: 0,
        processed: 0,
        skipped: 0,
        failedUrls: [],
    };
    try {
        // notion: fetch pages from database or single page
        if (job.kind === "notion") {
            const client = await pool.connect();
            try {
                const docs = await fetchNotion(job);
                summary.discovered = docs.length;
                summary.fetched = docs.length;
                for (const doc of docs) {
                    const result = await upsertDocument(client, job, doc);
                    summary[result] += 1;
                }
            }
            finally {
                client.release();
            }
            await finishWithOutcome(job.id, summary);
            return;
        }
        // youtube: fetch transcripts and index as documents
        if (job.kind === "youtube") {
            const client = await pool.connect();
            try {
                const docs = await fetchYouTube(job);
                summary.discovered = docs.length;
                summary.fetched = docs.length;
                for (const doc of docs) {
                    const result = await upsertDocument(client, job, doc);
                    summary[result] += 1;
                }
            }
            finally {
                client.release();
            }
            await finishWithOutcome(job.id, summary);
            return;
        }
        // gemini_file: send media file to Gemini for multimodal extraction
        if (job.kind === "gemini_file") {
            const client = await pool.connect();
            try {
                const docs = await fetchGeminiFile(job);
                summary.discovered = docs.length;
                summary.fetched = docs.length;
                for (const doc of docs) {
                    const result = await upsertDocument(client, job, doc);
                    summary[result] += 1;
                }
            }
            finally {
                client.release();
            }
            await finishWithOutcome(job.id, summary);
            return;
        }
        // api_endpoint: fetch once and index the response as a single document
        if (job.kind === "api_endpoint") {
            const client = await pool.connect();
            try {
                const docs = await fetchApiEndpoint(job);
                summary.discovered = docs.length;
                summary.fetched = docs.length;
                for (const doc of docs) {
                    const result = await upsertDocument(client, job, doc);
                    summary[result] += 1;
                }
            }
            finally {
                client.release();
            }
            await finishWithOutcome(job.id, summary);
            return;
        }
        const urls = await discoverUrls(job);
        summary.discovered = urls.length;
        const seen = [], gone = [];
        const client = await pool.connect();
        try {
            for (const entry of urls) {
                try {
                    const fetched = await fetchText(entry.url, job);
                    summary.fetched += 1;
                    seen.push(entry.url);
                    if (!fetched.contentType?.includes("text/html") && job.kind === "sitemap") {
                        summary.skipped += 1;
                        continue;
                    }
                    const headers = {
                        etag: fetched.etag,
                        lastModified: fetched.lastModified ?? entry.lastModified,
                    };
                    let document;
                    if (job.kind === "pdf") {
                        document = await extractPdfDocument(job, entry.url, fetched, headers);
                    }
                    else if (job.kind === "markdown") {
                        document = extractTextDocument(entry.url, fetched.body, job.default_category, headers, "markdown");
                    }
                    else if (job.kind === "html") {
                        document = extractTextDocument(entry.url, fetched.body, job.default_category, headers, "html");
                    }
                    else {
                        document = extractDocument(entry.url, fetched.body, job.default_category, headers);
                    }
                    seen.push(document.canonicalUrl);
                    const result = await upsertDocument(client, job, document);
                    summary[result] += 1;
                }
                catch (error) {
                    // M3.6: a public page that answers 404/410 was deleted on the site, not a failed fetch.
                    if (!job.source_config?.upload && (error?.status === 404 || error?.status === 410)) gone.push(entry.url);
                    else summary.failedUrls.push(entry.url);
                }
            }
            // M3.6: a sitemap or confirmed page list is the source's whole page set unless the crawl cap cut it.
            // An empty list is never complete, so a broken sitemap cannot empty the source.
            const complete = (job.kind === "sitemap" || Boolean(job.source_config?.selectedPages?.length)) && urls.length > 0 && urls.length < env.CRAWL_MAX_PAGES;
            const indexed = (await client.query(`SELECT canonical_url FROM documents WHERE project_id = $1 AND source_id = $2`, [job.project_id, job.source_id])).rows.map((row) => row.canonical_url);
            const removed = urlsToRemove(indexed, { seen, gone, failed: summary.failedUrls.length, complete });
            if (removed.length) {
                await client.query(`DELETE FROM documents WHERE project_id = $1 AND source_id = $2 AND canonical_url = ANY($3)`, [job.project_id, job.source_id, removed]);
            }
            summary.removed = removed.length;
        }
        finally {
            client.release();
        }
        await finishWithOutcome(job.id, summary);
    }
    catch (error) {
        await finishJob(job.id, "failed", summary, error instanceof Error ? error.message : "Unknown ingestion error");
    }
}
// M6.2: due schedules are claimed with row locks, so two workers never queue the same due time. Each claim queues
// one job per source still in the tenant (unless one is already queued or running) and plans the next run from
// now: a worker that was stopped runs an overdue schedule once instead of catching up every missed time.
async function enqueueDueSchedules() {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const due = await client.query(`SELECT id, tenant_id, source_ids, cron_expr, timezone, next_run_at
       FROM ingestion_schedules
       WHERE active AND (next_run_at IS NULL OR next_run_at <= NOW())
       ORDER BY next_run_at NULLS FIRST
       LIMIT 50
       FOR UPDATE SKIP LOCKED`);
        let queued = 0;
        for (const schedule of due.rows) {
            const next = nextScheduleRun(schedule.cron_expr, schedule.timezone);
            if (!next) {
                // Rows saved before M6.1 validation can hold a cron or timezone that never runs.
                await client.query("UPDATE ingestion_schedules SET active = false, next_run_at = NULL, updated_at = NOW() WHERE id = $1", [schedule.id]);
                console.warn(`Paused ingestion schedule ${schedule.id}: invalid cron or timezone.`);
                continue;
            }
            // An active schedule without next_run_at (saved before M6.1) is only planned, not run.
            if (schedule.next_run_at) {
                const jobs = await client.query(`INSERT INTO ingestion_jobs (project_id, source_id, status, requested_by)
           SELECT s.project_id, s.id, 'queued', $3
           FROM sources s INNER JOIN projects p ON p.id = s.project_id
           WHERE p.tenant_id = $1 AND s.id = ANY($2::uuid[])
             AND NOT EXISTS (SELECT 1 FROM ingestion_jobs j WHERE j.source_id = s.id AND j.status IN ('queued', 'running'))`, [schedule.tenant_id, schedule.source_ids, `schedule:${schedule.id}`]);
                queued += jobs.rowCount;
            }
            await client.query(`UPDATE ingestion_schedules
         SET next_run_at = $2, last_run_at = CASE WHEN next_run_at IS NULL THEN last_run_at ELSE NOW() END
         WHERE id = $1`, [schedule.id, next]);
        }
        await client.query("COMMIT");
        return { due: due.rowCount, queued };
    }
    catch (error) {
        await client.query("ROLLBACK").catch(() => { });
        throw error;
    }
    finally {
        client.release();
    }
}
async function runOnce() {
    const recovered = await recoverAbandonedJobs();
    if (recovered.length) console.log(`Marked ${recovered.length} abandoned ingestion job(s) as failed.`);
    const schedules = await enqueueDueSchedules();
    if (schedules.due) console.log(`Ingestion schedules: ${schedules.due} due, ${schedules.queued} job(s) queued.`);
    const claimed = await claimNextJob();
    if (!claimed) {
        console.log("No queued ingestion jobs.");
        return;
    }
    const { job, lockClient } = claimed;
    console.log(`Processing ingestion job ${job.id} for source ${job.source_key}`);
    try {
        await processJob(job);
    }
    finally {
        await lockClient.query("SELECT pg_advisory_unlock(hashtext($1))", [jobLockKey(job.id)]).catch(() => { });
        lockClient.release();
    }
}
async function runLoop() {
    while (true) {
        // M3.4: a database blip must not end the watcher.
        await runOnce().catch((error) => console.error("[ingest-worker] run failed", error));
        await delay(15000);
    }
}
if (process.argv.includes("--watch")) {
    runLoop().catch((error) => {
        console.error(error);
        process.exitCode = 1;
    });
}
else {
    runOnce()
        .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
        .finally(async () => {
        await pool.end();
    });
}
