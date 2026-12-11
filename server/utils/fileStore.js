import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_DIR = path.resolve(__dirname, '../db');
const USERS_FILE = path.join(DB_DIR, 'users.json');

let writeQueue = Promise.resolve();

/**
 * Ensure the db directory and users.json exist on disk.
 * @returns {Promise<void>}
 */
async function ensureStore() {
  await mkdir(DB_DIR, { recursive: true });
  try {
    await readFile(USERS_FILE, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') {
      await atomicWrite({ users: [] });
    } else {
      throw err;
    }
  }
}

/**
 * Write JSON atomically via temp file + rename.
 * @param {{ users: Array }} data
 * @returns {Promise<void>}
 */
async function atomicWrite(data) {
  const tempPath = `${USERS_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
  await rename(tempPath, USERS_FILE);
}

/**
 * Serialize all mutations through a sequential promise queue.
 * @template T
 * @param {(db: { users: Array }) => Promise<T> | T} mutator
 * @returns {Promise<T>}
 */
export function withUsersDb(mutator) {
  const task = writeQueue.then(async () => {
    await ensureStore();
    const raw = await readFile(USERS_FILE, 'utf8');
    let db;
    try {
      db = JSON.parse(raw);
      if (!db || !Array.isArray(db.users)) db = { users: [] };
    } catch {
      db = { users: [] };
    }

    const result = await mutator(db);
    await atomicWrite(db);
    return result;
  });

  // Prevent a failed task from breaking subsequent queued writes
  writeQueue = task.catch(() => {});
  return task;
}

/**
 * Read the current users array safely.
 * @returns {Promise<Array>}
 */
export async function readUsers() {
  await ensureStore();
  const raw = await readFile(USERS_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.users) ? parsed.users : [];
  } catch {
    return [];
  }
}

export async function findUserByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  const users = await readUsers();
  return users.find((u) => u.email.toLowerCase() === normalized) || null;
}

export async function findUserById(id) {
  const users = await readUsers();
  return users.find((u) => u.id === id) || null;
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    preferredState: user.preferredState || 'all',
    phone: user.phone || '',
    district: user.district || '',
    educationStage: user.educationStage || '',
    stream: user.stream || '',
    board: user.board || '',
    category: user.category || '',
    careerGoal: user.careerGoal || '',
    bookmarks: Array.isArray(user.bookmarks) ? user.bookmarks : [],
    testResults: Array.isArray(user.testResults) ? user.testResults : [],
    roadmapProgress: Array.isArray(user.roadmapProgress) ? user.roadmapProgress : [],
    documentChecklist: Array.isArray(user.documentChecklist) ? user.documentChecklist : []
  };
}
