/**
 * ORBIT — Persistence Layer
 * =========================
 * Wraps localStorage with:
 *   • Namespaced keys (no collisions with other apps)
 *   • Schema versioning (safe migrations as the data model evolves)
 *   • Atomic reads/writes (all-or-nothing per save)
 *   • Error boundaries (corrupt data → fresh state, never a crash)
 *   • Capacity warning (localStorage ≈ 5MB limit)
 *
 * Usage
 * -----
 *   import { storage } from './persistence';
 *
 *   const state = storage.load();          // returns current state or null
 *   storage.save(state);                   // serialise + persist
 *   storage.clear();                       // wipe all orbit data
 *   storage.getStorageStats();             // bytes used, % of budget
 *
 * Migration pattern
 * -----------------
 * When the schema changes, bump CURRENT_VERSION and add a migration
 * function to MIGRATIONS. Each migration receives the previous state
 * and returns the upgraded state. They run in sequence.
 *
 *   MIGRATIONS[2] = (state) => ({
 *     ...state,
 *     tasks: state.tasks.map(t => ({ ...t, newField: 'default' }))
 *   });
 */

// ── CONFIG ────────────────────────────────────────────────────────────────────

/** localStorage key that holds the entire app state. */
const STORAGE_KEY = 'orbit:appState';

/**
 * Current schema version.
 * Increment whenever the shape of persisted state changes.
 */
const CURRENT_VERSION = 1;

/**
 * Approximate localStorage budget in bytes.
 * Most browsers cap at 5–10 MB; we warn at 80% of 5 MB.
 */
const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024;
const WARN_THRESHOLD = 0.8;

// ── MIGRATIONS ────────────────────────────────────────────────────────────────

/**
 * Migration functions indexed by the VERSION they produce.
 * migrate[1] upgrades v0 → v1, migrate[2] upgrades v1 → v2, etc.
 *
 * @type {Record<number, (state: any) => any>}
 */
const MIGRATIONS = {
  // v0 → v1: initial version, no structural changes needed
  1: (state) => state,
};

/**
 * Run all migrations from `fromVersion` up to CURRENT_VERSION.
 *
 * @param {any} state  - raw parsed state from localStorage
 * @param {number} fromVersion
 * @returns {any}      - migrated state
 */
function runMigrations(state, fromVersion) {
  let current = state;
  for (let v = fromVersion + 1; v <= CURRENT_VERSION; v++) {
    if (typeof MIGRATIONS[v] === 'function') {
      try {
        current = MIGRATIONS[v](current);
        console.info(`[orbit/persistence] migrated state v${v - 1} → v${v}`);
      } catch (err) {
        console.error(`[orbit/persistence] migration v${v} failed:`, err);
        // Stop here — return whatever we have rather than continuing blindly
        return current;
      }
    }
  }
  return current;
}

// ── SERIALISE / DESERIALISE ───────────────────────────────────────────────────

/**
 * Wrap raw app state in the persistence envelope.
 *
 * @param {object} appState
 * @returns {string}   JSON string ready for localStorage.setItem()
 */
function serialise(appState) {
  const envelope = {
    version:   CURRENT_VERSION,
    savedAt:   new Date().toISOString(),
    savedAtMs: Date.now(),
    state:     appState,
  };
  return JSON.stringify(envelope);
}

/**
 * Parse and validate a raw localStorage string.
 * Returns null if the data is absent, corrupt, or unreadable.
 *
 * @param {string|null} raw
 * @returns {{ version: number, state: object }|null}
 */
function deserialise(raw) {
  if (!raw) return null;
  try {
    const envelope = JSON.parse(raw);
    if (typeof envelope !== 'object' || envelope === null) return null;
    if (typeof envelope.state !== 'object') return null;
    return {
      version: typeof envelope.version === 'number' ? envelope.version : 0,
      state:   envelope.state,
    };
  } catch {
    console.warn('[orbit/persistence] failed to parse stored state — starting fresh');
    return null;
  }
}

// ── CAPACITY CHECK ────────────────────────────────────────────────────────────

/**
 * Estimate bytes used by all orbit keys in localStorage.
 * UTF-16 strings: each char ≈ 2 bytes.
 *
 * @returns {{ usedBytes: number, budgetBytes: number, usedPercent: number }}
 */
function getStorageStats() {
  try {
    let usedBytes = 0;
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('orbit')) {
        usedBytes += (key.length + (localStorage.getItem(key) || '').length) * 2;
      }
    }
    return {
      usedBytes,
      budgetBytes:  STORAGE_BUDGET_BYTES,
      usedPercent:  usedBytes / STORAGE_BUDGET_BYTES,
    };
  } catch {
    return { usedBytes: 0, budgetBytes: STORAGE_BUDGET_BYTES, usedPercent: 0 };
  }
}

// ── PUBLIC API ────────────────────────────────────────────────────────────────

export const storage = {

  /**
   * Load the persisted state.
   * Returns null if nothing is stored yet (first run).
   *
   * @returns {object|null}
   */
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = deserialise(raw);
      if (!parsed) return null;

      const { version, state } = parsed;

      // Run migrations if the stored schema is older than current
      if (version < CURRENT_VERSION) {
        const migrated = runMigrations(state, version);
        // Immediately persist the migrated state so we don't re-migrate next load
        this.save(migrated);
        return migrated;
      }

      return state;
    } catch (err) {
      console.error('[orbit/persistence] load error:', err);
      return null;
    }
  },

  /**
   * Persist the current app state.
   * Silently fails on QuotaExceededError after logging a warning.
   *
   * @param {object} appState
   * @returns {boolean} true if saved successfully
   */
  save(appState) {
    try {
      const json = serialise(appState);
      localStorage.setItem(STORAGE_KEY, json);

      // Capacity warning
      const stats = getStorageStats();
      if (stats.usedPercent > WARN_THRESHOLD) {
        console.warn(
          `[orbit/persistence] storage is ${Math.round(stats.usedPercent * 100)}% full ` +
          `(${Math.round(stats.usedBytes / 1024)} KB of ${Math.round(stats.budgetBytes / 1024)} KB used)`
        );
      }

      return true;
    } catch (err) {
      if (err.name === 'QuotaExceededError') {
        console.error('[orbit/persistence] localStorage quota exceeded — data NOT saved');
      } else {
        console.error('[orbit/persistence] save error:', err);
      }
      return false;
    }
  },

  /**
   * Remove all orbit data from localStorage.
   */
  clear() {
    try {
      const keysToRemove = Object.keys(localStorage).filter(k => k.startsWith('orbit'));
      keysToRemove.forEach(k => localStorage.removeItem(k));
    } catch (err) {
      console.error('[orbit/persistence] clear error:', err);
    }
  },

  /**
   * Expose storage stats for the settings/debug panel.
   */
  getStorageStats,

  /**
   * Export all state as a downloadable JSON blob.
   * Useful for backup before clearing.
   *
   * @param {object} appState
   * @returns {string}  Object URL (remember to URL.revokeObjectURL after download)
   */
  exportBlob(appState) {
    const json  = serialise(appState);
    const blob  = new Blob([json], { type: 'application/json' });
    return URL.createObjectURL(blob);
  },

  /**
   * Import state from a JSON string (from an export blob).
   * Returns the state object if valid, throws on invalid input.
   *
   * @param {string} jsonString
   * @returns {object}
   */
  importJson(jsonString) {
    const parsed = deserialise(jsonString);
    if (!parsed) throw new Error('Invalid import file');
    const migrated = runMigrations(parsed.state, parsed.version);
    return migrated;
  },
};
