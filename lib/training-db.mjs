import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { localStorageEnabled } from './admin.mjs';

const table = 'poker_training_hands';
let sqlite;

function localDatabase() {
  sqlite ??= (async () => {
    const path = resolve(process.env.PPOKER_DB_PATH || '.data/training.sqlite');
    await mkdir(dirname(path), { recursive: true });
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(path);
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS ${table} (
        id TEXT PRIMARY KEY,
        opponent TEXT NOT NULL,
        mode TEXT NOT NULL,
        outcome TEXT NOT NULL,
        pot INTEGER NOT NULL,
        showdown INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
    return db;
  })().catch((error) => {
    sqlite = undefined;
    throw error;
  });
  return sqlite;
}

const cloudAvailable = () =>
  !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
export const trainingAvailable = () =>
  cloudAvailable() || localStorageEnabled();

async function cloud(query, options) {
  const url = new URL(`/rest/v1/${table}${query}`, process.env.SUPABASE_URL);
  const res = await fetch(url, {
    ...options,
    headers: { apikey: process.env.SUPABASE_SECRET_KEY, ...options?.headers },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Training database returned HTTP ${res.status}`);
  return res;
}

export async function saveTrainingHand(hand) {
  const createdAt = new Date().toISOString();
  if (cloudAvailable()) {
    await cloud('?on_conflict=id', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates,return=minimal',
      },
      body: JSON.stringify({ ...hand, created_at: createdAt }),
    });
    return;
  }

  const db = await localDatabase();
  db.prepare(
    `
    INSERT INTO ${table} (id, opponent, mode, outcome, pot, showdown, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO NOTHING
  `,
  ).run(
    hand.id,
    hand.opponent,
    hand.mode,
    hand.outcome,
    hand.pot,
    Number(hand.showdown),
    createdAt,
  );
}

export async function recentTrainingHands() {
  if (cloudAvailable()) {
    const res = await cloud('?select=*&order=created_at.desc&limit=100');
    return res.json();
  }

  const db = await localDatabase();
  return db
    .prepare(`SELECT * FROM ${table} ORDER BY created_at DESC LIMIT 100`)
    .all();
}
