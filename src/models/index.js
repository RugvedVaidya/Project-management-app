/**
 * ORBIT — Data Models
 * ===================
 * Core entity definitions for the Orbit project management app.
 * All entities follow a consistent shape so the persistence layer
 * can serialise/deserialise them uniformly.
 *
 * Entities
 * --------
 *  Workspace  — top-level container, one per installation (Phase 1)
 *  Project    — a named collection of tasks with metadata
 *  Task       — the primary unit of work
 *  User       — a team member (stubbed in Phase 1, real auth in Phase 3)
 *
 * Design decisions
 * ----------------
 *  • IDs are prefixed strings ("task_abc123") so they're human-readable
 *    in DevTools and debug logs.
 *  • Timestamps are Unix ms (Date.now()) — easy to sort, diff, and format.
 *  • Nullable foreign keys use null rather than undefined for clean JSON round-trips.
 *  • Every factory function returns a plain object (no class instances)
 *    so Zustand can freeze/immer them without issues.
 */

// ── ID GENERATION ──────────────────────────────────────────────────────────────

/**
 * Generate a short, unique, prefixed ID.
 * Format: "<prefix>_<timestamp36><random5>"
 * Example: "task_lk2x7abc9"
 *
 * @param {string} prefix
 * @returns {string}
 */
export function generateId(prefix = 'id') {
  const ts = Date.now().toString(36);                    // base-36 timestamp
  const rnd = Math.random().toString(36).slice(2, 7);   // 5 random chars
  return `${prefix}_${ts}${rnd}`;
}

// ── CONSTANTS ─────────────────────────────────────────────────────────────────

/** All valid task statuses, in board column order. */
export const TASK_STATUSES = ['backlog', 'todo', 'in_progress', 'review', 'done'];

/** Human-readable labels for each status. */
export const STATUS_LABELS = {
  backlog:     'Backlog',
  todo:        'To Do',
  in_progress: 'In Progress',
  review:      'Review',
  done:        'Done',
};

/** All valid priority levels. */
export const TASK_PRIORITIES = ['low', 'medium', 'high'];

/** Human-readable labels for each priority. */
export const PRIORITY_LABELS = {
  low:    'Low',
  medium: 'Medium',
  high:   'High',
};

/** All valid task categories. */
export const TASK_CATEGORIES = [
  'Design',
  'Engineering',
  'Marketing',
  'Data',
  'Research',
  'Operations',
  'Other',
];

/** Palette of project accent colours (cycles on creation). */
export const PROJECT_COLORS = [
  '#7C6DFA', // violet
  '#3ECF8E', // emerald
  '#F0A840', // amber
  '#F04F4F', // red
  '#4F9CF0', // sky
  '#E060C0', // pink
  '#4FC0A0', // teal
  '#C08040', // brown
];

// ── WORKSPACE ─────────────────────────────────────────────────────────────────

/**
 * Create a new Workspace entity.
 * There is exactly one workspace in Phase 1 (multi-workspace is Phase 3+).
 *
 * @param {Partial<Workspace>} [overrides]
 * @returns {Workspace}
 *
 * @typedef {Object} Workspace
 * @property {string}   id
 * @property {string}   name
 * @property {string}   createdAt   - ISO timestamp
 * @property {number}   createdMs   - Unix ms (for sorting)
 */
export function createWorkspace(overrides = {}) {
  const now = Date.now();
  return {
    id:        generateId('ws'),
    name:      'My Workspace',
    createdAt: new Date(now).toISOString(),
    createdMs: now,
    ...overrides,
  };
}

// ── PROJECT ───────────────────────────────────────────────────────────────────

/**
 * Create a new Project entity.
 *
 * @param {Partial<Project>} [overrides]
 * @returns {Project}
 *
 * @typedef {Object} Project
 * @property {string}      id
 * @property {string}      workspaceId
 * @property {string}      name
 * @property {string}      description
 * @property {string}      color         - hex accent colour
 * @property {string}      status        - 'active' | 'archived'
 * @property {string[]}    memberIds     - array of User IDs
 * @property {string}      createdAt
 * @property {number}      createdMs
 * @property {string}      updatedAt
 * @property {number}      updatedMs
 */
export function createProject(overrides = {}) {
  const now = Date.now();
  return {
    id:          generateId('proj'),
    workspaceId: null,
    name:        'Untitled project',
    description: '',
    color:       PROJECT_COLORS[0],
    status:      'active',
    memberIds:   [],
    createdAt:   new Date(now).toISOString(),
    createdMs:   now,
    updatedAt:   new Date(now).toISOString(),
    updatedMs:   now,
    ...overrides,
  };
}

// ── TASK ──────────────────────────────────────────────────────────────────────

/**
 * Create a new Task entity.
 *
 * @param {Partial<Task>} [overrides]
 * @returns {Task}
 *
 * @typedef {Object} Task
 * @property {string}      id
 * @property {string}      projectId
 * @property {string}      title
 * @property {string}      description
 * @property {string}      status          - one of TASK_STATUSES
 * @property {string}      priority        - one of TASK_PRIORITIES
 * @property {string}      category        - one of TASK_CATEGORIES
 * @property {string|null} assigneeId      - User ID or null
 * @property {string|null} dueDate         - ISO date string "YYYY-MM-DD" or null
 * @property {number}      progress        - 0–100
 * @property {string[]}    tags            - free-form string tags
 * @property {ChecklistItem[]} checklist
 * @property {string}      createdAt
 * @property {number}      createdMs
 * @property {string}      updatedAt
 * @property {number}      updatedMs
 *
 * @typedef {Object} ChecklistItem
 * @property {string}  id
 * @property {string}  text
 * @property {boolean} done
 */
export function createTask(overrides = {}) {
  const now = Date.now();
  return {
    id:          generateId('task'),
    projectId:   null,
    title:       '',
    description: '',
    status:      'backlog',
    priority:    'medium',
    category:    'Other',
    assigneeId:  null,
    dueDate:     null,
    progress:    0,
    tags:        [],
    checklist:   [],
    createdAt:   new Date(now).toISOString(),
    createdMs:   now,
    updatedAt:   new Date(now).toISOString(),
    updatedMs:   now,
    ...overrides,
  };
}

/**
 * Create a checklist item.
 *
 * @param {string} text
 * @returns {ChecklistItem}
 */
export function createChecklistItem(text = '') {
  return {
    id:   generateId('chk'),
    text,
    done: false,
  };
}

// ── USER ──────────────────────────────────────────────────────────────────────

/**
 * Create a new User entity.
 * Phase 1: users are created manually (no real auth).
 * Phase 3: this will be replaced by Clerk/Auth0 JWT payloads.
 *
 * @param {Partial<User>} [overrides]
 * @returns {User}
 *
 * @typedef {Object} User
 * @property {string} id
 * @property {string} name
 * @property {string} initials      - 2-char display abbreviation
 * @property {string} email
 * @property {string} avatarColor   - hex for avatar background
 * @property {string} role          - 'owner' | 'admin' | 'member'
 * @property {string} createdAt
 * @property {number} createdMs
 */
export function createUser(overrides = {}) {
  const now = Date.now();
  return {
    id:          generateId('user'),
    name:        'New Member',
    initials:    'NM',
    email:       '',
    avatarColor: '#7C6DFA',
    role:        'member',
    createdAt:   new Date(now).toISOString(),
    createdMs:   now,
    ...overrides,
  };
}

/**
 * Derive initials from a full name.
 * "Anika Joshi" → "AJ", "Marcus" → "MA"
 *
 * @param {string} name
 * @returns {string}
 */
export function initialsFromName(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
