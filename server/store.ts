import fs from 'fs';
import path from 'path';
import type { DatabaseState } from '../src/types/arbitalis.ts';
import { createSeedDatabase } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'arbitalis-db.json');

let cachedDb: DatabaseState | null = null;

export function isGeminiKeyAvailable(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim() && key !== 'MY_GEMINI_API_KEY');
}

const VALID_VERIFICATION_STATUSES = new Set([
  'Source verified',
  'Partially supported',
  'Requires verification',
  'Conflicting evidence',
]);

function isValidRedesignedSchema(parsed: unknown): parsed is DatabaseState {
  if (!parsed || typeof parsed !== 'object') return false;
  const db = parsed as Partial<DatabaseState>;
  if (!Array.isArray(db.cases) || db.cases.length === 0) return false;
  if (!Array.isArray(db.liveUploads) || !Array.isArray(db.liveAnalyses)) return false;
  const firstCaseId = db.cases[0]?.id;
  const agents = firstCaseId ? db.agentsByCase?.[firstCaseId] : undefined;
  if (!Array.isArray(agents) || agents.length !== 5) return false;
  if (Array.isArray(db.facts) && db.facts.length > 0) {
    if (!VALID_VERIFICATION_STATUSES.has(db.facts[0].verificationStatus)) {
      return false;
    }
  }
  return true;
}

export function loadDatabase(): DatabaseState {
  if (cachedDb) {
    // Always reflect current server environment key availability
    cachedDb.settings.geminiConfigured = isGeminiKeyAvailable();
    return cachedDb;
  }

  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (isValidRedesignedSchema(parsed)) {
        parsed.settings.geminiConfigured = isGeminiKeyAvailable();
        cachedDb = parsed;
        return cachedDb;
      }
      console.warn('Detected legacy Arbitalis DB schema on disk; re-seeding redesigned state.');
    }
  } catch (err) {
    console.error('Failed to read persisted Arbitalis database, re-seeding:', err);
  }

  const seeded = createSeedDatabase(isGeminiKeyAvailable());
  saveDatabase(seeded);
  return seeded;
}

export function saveDatabase(db: DatabaseState): DatabaseState {
  db.settings.geminiConfigured = isGeminiKeyAvailable();
  cachedDb = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.error('Failed to persist Arbitalis database to disk:', err);
  }
  return cachedDb;
}

export function resetDatabaseToDemo(): DatabaseState {
  const fresh = createSeedDatabase(isGeminiKeyAvailable());
  return saveDatabase(fresh);
}
