import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { AuditLogEntry, DatabaseSchema, UserRecord } from './types.ts';
import { createSeedDatabase } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'ugsot-db.json');

let dbCache: DatabaseSchema | null = null;

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.courses)) {
        dbCache = parsed;
        return dbCache;
      }
    } catch {
      // Corrupt or partial file; fall back to clean seed
    }
  }
  dbCache = createSeedDatabase();
  saveDb();
  return dbCache;
}

export function saveDb(): void {
  if (!dbCache) return;
  ensureDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(dbCache, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

export function logAudit(
  actor: UserRecord,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  campusOverride?: 'tumkur' | 'pune' | 'all'
): AuditLogEntry {
  const db = getDb();
  const entry: AuditLogEntry = {
    id: makeId('aud'),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    campus: campusOverride ?? actor.campus,
    action,
    entityType,
    entityId,
    summary,
    createdAt: new Date().toISOString(),
  };
  db.auditLogs.unshift(entry);
  if (db.auditLogs.length > 400) {
    db.auditLogs = db.auditLogs.slice(0, 400);
  }
  saveDb();
  return entry;
}
