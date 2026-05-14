/**
 * ORBIT — Utility Functions
 * =========================
 * Pure, side-effect-free helpers used across the app.
 * No imports from app code — this file is the bottom of the dependency tree.
 */

// ── DATE & TIME ───────────────────────────────────────────────────────────────

/**
 * Format an ISO date string ("YYYY-MM-DD") to a human-readable short form.
 *
 * @param {string|null} isoDate - "2024-06-15" or null
 * @param {object} [opts]
 * @param {boolean} [opts.includeYear=false]
 * @returns {string}  e.g. "Jun 15" or "Jun 15, 2024"
 */
export function formatDate(isoDate, { includeYear = false } = {}) {
  if (!isoDate) return '';
  // Append T00:00:00 to avoid timezone-offset date shifting
  const d = new Date(`${isoDate}T00:00:00`);
  if (isNaN(d.getTime())) return '';
  const opts = { month: 'short', day: 'numeric' };
  if (includeYear) opts.year = 'numeric';
  return d.toLocaleDateString('en-US', opts);
}

/**
 * Return a relative label for a date: "Today", "Tomorrow", "3 days ago", etc.
 *
 * @param {string|null} isoDate
 * @returns {string}
 */
export function relativeDateLabel(isoDate) {
  if (!isoDate) return '';
  const target = new Date(`${isoDate}T00:00:00`);
  if (isNaN(target.getTime())) return '';
  const today  = new Date(); today.setHours(0, 0, 0, 0);
  const diff   = Math.round((target - today) / 86_400_000); // days
  if (diff === 0)  return 'Today';
  if (diff === 1)  return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1)    return `In ${diff} days`;
  return `${Math.abs(diff)} days ago`;
}

/**
 * Return true if the task's dueDate is in the past AND the task is not done.
 *
 * @param {string|null} dueDate - "YYYY-MM-DD"
 * @param {string}      status
 * @returns {boolean}
 */
export function isOverdue(dueDate, status) {
  if (!dueDate || status === 'done') return false;
  const d = new Date(`${dueDate}T00:00:00`);
  return d < new Date(new Date().toDateString());
}

/**
 * Return true if the due date is today.
 *
 * @param {string|null} dueDate
 * @returns {boolean}
 */
export function isDueToday(dueDate) {
  if (!dueDate) return false;
  return dueDate === new Date().toISOString().slice(0, 10);
}

/**
 * Format a Unix ms timestamp as "MMM DD, YYYY at HH:MM".
 *
 * @param {number} ms
 * @returns {string}
 */
export function formatTimestamp(ms) {
  if (!ms) return '';
  return new Date(ms).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ── STRING ────────────────────────────────────────────────────────────────────

/**
 * Escape HTML special characters to prevent XSS when rendering into innerHTML.
 *
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Truncate a string to maxLen characters, appending "…" if truncated.
 *
 * @param {string} str
 * @param {number} maxLen
 * @returns {string}
 */
export function truncate(str, maxLen = 80) {
  if (!str) return '';
  return str.length > maxLen ? str.slice(0, maxLen - 1) + '…' : str;
}

/**
 * Convert a kebab-case or snake_case string to Title Case.
 * "in_progress" → "In Progress"
 *
 * @param {string} str
 * @returns {string}
 */
export function toTitleCase(str = '') {
  return str.replace(/[_-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// ── SEARCH & FILTER ───────────────────────────────────────────────────────────

/**
 * Check whether a task matches a search query.
 * Searches: title, description, category, tags.
 *
 * @param {import('../models').Task} task
 * @param {string} query
 * @returns {boolean}
 */
export function taskMatchesSearch(task, query) {
  if (!query || !query.trim()) return true;
  const q = query.toLowerCase();
  return (
    task.title.toLowerCase().includes(q) ||
    (task.description || '').toLowerCase().includes(q) ||
    (task.category || '').toLowerCase().includes(q) ||
    (task.tags || []).some(t => t.toLowerCase().includes(q))
  );
}

/**
 * Filter an array of tasks based on a filter descriptor.
 *
 * @param {Task[]} tasks
 * @param {TaskFilter} filter
 * @returns {Task[]}
 *
 * @typedef {Object} TaskFilter
 * @property {string}   [projectId]   - only tasks in this project
 * @property {string}   [status]      - exact status match
 * @property {string}   [priority]    - exact priority match
 * @property {string}   [category]    - exact category match
 * @property {string}   [assigneeId]  - exact assignee match
 * @property {boolean}  [overdue]     - only overdue tasks
 * @property {boolean}  [dueToday]    - only tasks due today
 * @property {string}   [search]      - text search query
 */
export function filterTasks(tasks, filter = {}) {
  return tasks.filter(task => {
    if (filter.projectId  && task.projectId  !== filter.projectId)  return false;
    if (filter.status     && task.status     !== filter.status)     return false;
    if (filter.priority   && task.priority   !== filter.priority)   return false;
    if (filter.category   && task.category   !== filter.category)   return false;
    if (filter.assigneeId && task.assigneeId !== filter.assigneeId) return false;
    if (filter.overdue    && !isOverdue(task.dueDate, task.status)) return false;
    if (filter.dueToday   && !isDueToday(task.dueDate))             return false;
    if (filter.search     && !taskMatchesSearch(task, filter.search)) return false;
    return true;
  });
}

// ── SORT ──────────────────────────────────────────────────────────────────────

const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };

/**
 * Sort tasks by a given field.
 *
 * @param {Task[]} tasks
 * @param {'createdMs'|'updatedMs'|'dueDate'|'priority'|'title'} [by='createdMs']
 * @param {'asc'|'desc'} [dir='desc']
 * @returns {Task[]}
 */
export function sortTasks(tasks, by = 'createdMs', dir = 'desc') {
  const sorted = [...tasks].sort((a, b) => {
    let av, bv;
    switch (by) {
      case 'priority':
        av = PRIORITY_WEIGHT[a.priority] ?? 0;
        bv = PRIORITY_WEIGHT[b.priority] ?? 0;
        break;
      case 'dueDate':
        av = a.dueDate ? new Date(`${a.dueDate}T00:00:00`).getTime() : Infinity;
        bv = b.dueDate ? new Date(`${b.dueDate}T00:00:00`).getTime() : Infinity;
        break;
      case 'title':
        return dir === 'asc'
          ? a.title.localeCompare(b.title)
          : b.title.localeCompare(a.title);
      default: // 'createdMs' | 'updatedMs'
        av = a[by] ?? 0;
        bv = b[by] ?? 0;
    }
    return dir === 'asc' ? av - bv : bv - av;
  });
  return sorted;
}

// ── STATS ─────────────────────────────────────────────────────────────────────

/**
 * Compute aggregate statistics for a set of tasks.
 *
 * @param {Task[]} tasks
 * @returns {TaskStats}
 *
 * @typedef {Object} TaskStats
 * @property {number} total
 * @property {number} done
 * @property {number} inProgress
 * @property {number} overdue
 * @property {number} completionRate   0–100
 * @property {Record<string,number>} byStatus
 * @property {Record<string,number>} byPriority
 * @property {Record<string,number>} byCategory
 * @property {Record<string,number>} byAssignee
 */
export function computeTaskStats(tasks) {
  const byStatus   = {};
  const byPriority = {};
  const byCategory = {};
  const byAssignee = {};
  let overdue = 0;

  for (const t of tasks) {
    byStatus[t.status]       = (byStatus[t.status]       || 0) + 1;
    byPriority[t.priority]   = (byPriority[t.priority]   || 0) + 1;
    byCategory[t.category]   = (byCategory[t.category]   || 0) + 1;
    const aid = t.assigneeId || 'unassigned';
    byAssignee[aid]          = (byAssignee[aid]           || 0) + 1;
    if (isOverdue(t.dueDate, t.status)) overdue++;
  }

  const total      = tasks.length;
  const done       = byStatus['done'] || 0;
  const inProgress = byStatus['in_progress'] || 0;

  return {
    total,
    done,
    inProgress,
    overdue,
    completionRate: total > 0 ? Math.round((done / total) * 100) : 0,
    byStatus,
    byPriority,
    byCategory,
    byAssignee,
  };
}

// ── COLOUR ────────────────────────────────────────────────────────────────────

/**
 * Lighten or darken a hex colour by a given amount (-255 to 255).
 * Used to generate hover states programmatically.
 *
 * @param {string} hex   - "#RRGGBB"
 * @param {number} amount
 * @returns {string}
 */
export function adjustHex(hex, amount) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r   = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g   = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amount));
  const b   = Math.min(255, Math.max(0, (num & 0x0000ff) + amount));
  return '#' + [r, g, b].map(c => c.toString(16).padStart(2, '0')).join('');
}

/**
 * Return true if a hex colour is "dark" (luminance < 0.5),
 * so you can choose white or black text on top of it.
 *
 * @param {string} hex
 * @returns {boolean}
 */
export function isHexDark(hex) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = (num >> 16) / 255;
  const g = ((num >> 8) & 0xff) / 255;
  const b = (num & 0xff) / 255;
  // Relative luminance (sRGB)
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance < 0.5;
}

// ── VALIDATION ────────────────────────────────────────────────────────────────

/**
 * Validate a task payload before saving.
 * Returns an object: { valid: boolean, errors: Record<string, string> }
 *
 * @param {Partial<Task>} data
 * @returns {{ valid: boolean, errors: Record<string,string> }}
 */
export function validateTask(data) {
  const errors = {};
  if (!data.title || !data.title.trim()) {
    errors.title = 'Title is required';
  } else if (data.title.trim().length > 255) {
    errors.title = 'Title must be 255 characters or fewer';
  }
  if (data.description && data.description.length > 5000) {
    errors.description = 'Description must be 5000 characters or fewer';
  }
  if (data.progress !== undefined) {
    const p = Number(data.progress);
    if (isNaN(p) || p < 0 || p > 100) {
      errors.progress = 'Progress must be between 0 and 100';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validate a project payload before saving.
 *
 * @param {Partial<Project>} data
 * @returns {{ valid: boolean, errors: Record<string,string> }}
 */
export function validateProject(data) {
  const errors = {};
  if (!data.name || !data.name.trim()) {
    errors.name = 'Project name is required';
  } else if (data.name.trim().length > 100) {
    errors.name = 'Name must be 100 characters or fewer';
  }
  if (data.description && data.description.length > 1000) {
    errors.description = 'Description must be 1000 characters or fewer';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
