/**
 * ORBIT — Phase 1 Unit Tests
 * ==========================
 * Tests for models, utilities, and store logic.
 * Run with: npm test
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// ── MODEL TESTS ───────────────────────────────────────────────────────────────

import {
  generateId,
  createWorkspace,
  createProject,
  createTask,
  createUser,
  createChecklistItem,
  initialsFromName,
  TASK_STATUSES,
  TASK_PRIORITIES,
  PROJECT_COLORS,
} from '../models/index.js';

describe('generateId', () => {
  it('produces a string', () => {
    expect(typeof generateId('test')).toBe('string');
  });
  it('starts with the given prefix', () => {
    expect(generateId('task').startsWith('task_')).toBe(true);
  });
  it('generates unique IDs', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => generateId('x')));
    expect(ids.size).toBe(1000);
  });
});

describe('createWorkspace', () => {
  it('has required fields', () => {
    const ws = createWorkspace();
    expect(ws.id).toBeTruthy();
    expect(ws.name).toBeTruthy();
    expect(typeof ws.createdMs).toBe('number');
  });
  it('applies overrides', () => {
    const ws = createWorkspace({ name: 'Acme' });
    expect(ws.name).toBe('Acme');
  });
});

describe('createProject', () => {
  it('has required fields', () => {
    const p = createProject({ name: 'Test' });
    expect(p.id.startsWith('proj_')).toBe(true);
    expect(p.status).toBe('active');
    expect(Array.isArray(p.memberIds)).toBe(true);
  });
  it('applies overrides correctly', () => {
    const p = createProject({ name: 'Rebrand', color: '#ff0000' });
    expect(p.name).toBe('Rebrand');
    expect(p.color).toBe('#ff0000');
  });
});

describe('createTask', () => {
  it('has required fields with correct defaults', () => {
    const t = createTask({ title: 'Do something', projectId: 'proj_1' });
    expect(t.id.startsWith('task_')).toBe(true);
    expect(t.status).toBe('backlog');
    expect(t.priority).toBe('medium');
    expect(t.progress).toBe(0);
    expect(Array.isArray(t.tags)).toBe(true);
    expect(Array.isArray(t.checklist)).toBe(true);
  });
  it('status must be one of TASK_STATUSES', () => {
    const t = createTask({ status: 'in_progress' });
    expect(TASK_STATUSES).toContain(t.status);
  });
});

describe('createUser', () => {
  it('generates an id starting with user_', () => {
    const u = createUser({ name: 'Alice' });
    expect(u.id.startsWith('user_')).toBe(true);
  });
});

describe('createChecklistItem', () => {
  it('creates with done=false', () => {
    const item = createChecklistItem('Buy milk');
    expect(item.done).toBe(false);
    expect(item.text).toBe('Buy milk');
  });
});

describe('initialsFromName', () => {
  it('handles two-word names', () => {
    expect(initialsFromName('Anika Joshi')).toBe('AJ');
  });
  it('handles single-word names', () => {
    expect(initialsFromName('Marcus')).toBe('MA');
  });
  it('handles empty string', () => {
    expect(initialsFromName('')).toBe('??');
  });
  it('handles multi-word names (first + last)', () => {
    expect(initialsFromName('Jean Luc Picard')).toBe('JP');
  });
});

// ── UTILITY TESTS ─────────────────────────────────────────────────────────────

import {
  formatDate,
  relativeDateLabel,
  isOverdue,
  isDueToday,
  escapeHtml,
  truncate,
  toTitleCase,
  filterTasks,
  sortTasks,
  computeTaskStats,
  validateTask,
  validateProject,
  isHexDark,
} from '../utils/helpers.js';

describe('formatDate', () => {
  it('formats a valid date', () => {
    expect(formatDate('2024-06-15')).toBe('Jun 15');
  });
  it('returns empty string for null', () => {
    expect(formatDate(null)).toBe('');
  });
  it('includes year when requested', () => {
    expect(formatDate('2024-06-15', { includeYear: true })).toContain('2024');
  });
});

describe('isOverdue', () => {
  it('returns false for null date', () => {
    expect(isOverdue(null, 'in_progress')).toBe(false);
  });
  it('returns false for done tasks', () => {
    expect(isOverdue('2020-01-01', 'done')).toBe(false);
  });
  it('returns true for past date on open task', () => {
    expect(isOverdue('2020-01-01', 'in_progress')).toBe(true);
  });
  it('returns false for future date', () => {
    expect(isOverdue('2099-12-31', 'in_progress')).toBe(false);
  });
});

describe('escapeHtml', () => {
  it('escapes angle brackets', () => {
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;');
  });
  it('escapes ampersands', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });
  it('handles null/undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });
});

describe('truncate', () => {
  it('truncates long strings', () => {
    const result = truncate('Hello World', 8);
    expect(result.length).toBeLessThanOrEqual(8);
    expect(result.endsWith('…')).toBe(true);
  });
  it('leaves short strings unchanged', () => {
    expect(truncate('Hi', 80)).toBe('Hi');
  });
});

describe('toTitleCase', () => {
  it('converts snake_case', () => {
    expect(toTitleCase('in_progress')).toBe('In Progress');
  });
  it('converts kebab-case', () => {
    expect(toTitleCase('in-progress')).toBe('In Progress');
  });
});

describe('filterTasks', () => {
  const tasks = [
    createTask({ title: 'Alpha', status: 'backlog',     priority: 'high',   category: 'Design',      projectId: 'p1' }),
    createTask({ title: 'Beta',  status: 'in_progress', priority: 'medium', category: 'Engineering', projectId: 'p1' }),
    createTask({ title: 'Gamma', status: 'done',        priority: 'low',    category: 'Design',      projectId: 'p2' }),
  ];

  it('filters by projectId', () => {
    const result = filterTasks(tasks, { projectId: 'p1' });
    expect(result).toHaveLength(2);
  });
  it('filters by status', () => {
    const result = filterTasks(tasks, { status: 'done' });
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Gamma');
  });
  it('filters by priority', () => {
    const result = filterTasks(tasks, { priority: 'high' });
    expect(result).toHaveLength(1);
  });
  it('filters by category', () => {
    const result = filterTasks(tasks, { category: 'Design' });
    expect(result).toHaveLength(2);
  });
  it('filters by search query', () => {
    const result = filterTasks(tasks, { search: 'bet' });
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Beta');
  });
  it('returns all tasks with empty filter', () => {
    expect(filterTasks(tasks, {})).toHaveLength(3);
  });
});

describe('sortTasks', () => {
  const tasks = [
    createTask({ title: 'C', priority: 'low',    createdMs: 100 }),
    createTask({ title: 'A', priority: 'high',   createdMs: 300 }),
    createTask({ title: 'B', priority: 'medium', createdMs: 200 }),
  ];

  it('sorts by createdMs desc', () => {
    const result = sortTasks(tasks, 'createdMs', 'desc');
    expect(result[0].title).toBe('A');
  });
  it('sorts by title asc', () => {
    const result = sortTasks(tasks, 'title', 'asc');
    expect(result.map(t => t.title)).toEqual(['A', 'B', 'C']);
  });
  it('sorts by priority desc', () => {
    const result = sortTasks(tasks, 'priority', 'desc');
    expect(result[0].priority).toBe('high');
  });
  it('does not mutate the original array', () => {
    const original = [...tasks];
    sortTasks(tasks, 'title', 'asc');
    expect(tasks[0].title).toBe(original[0].title);
  });
});

describe('computeTaskStats', () => {
  const tasks = [
    createTask({ status: 'done',        priority: 'high',   category: 'Design',  dueDate: '2020-01-01' }),
    createTask({ status: 'in_progress', priority: 'medium', category: 'Design' }),
    createTask({ status: 'backlog',     priority: 'low',    category: 'Eng' }),
  ];

  it('counts total', () => {
    expect(computeTaskStats(tasks).total).toBe(3);
  });
  it('counts done', () => {
    expect(computeTaskStats(tasks).done).toBe(1);
  });
  it('computes completion rate', () => {
    expect(computeTaskStats(tasks).completionRate).toBe(33);
  });
  it('counts overdue', () => {
    expect(computeTaskStats(tasks).overdue).toBe(0); // done task excluded
  });
  it('groups by category', () => {
    const stats = computeTaskStats(tasks);
    expect(stats.byCategory['Design']).toBe(2);
  });
});

describe('validateTask', () => {
  it('rejects empty title', () => {
    expect(validateTask({ title: '' }).valid).toBe(false);
  });
  it('rejects title > 255 chars', () => {
    expect(validateTask({ title: 'x'.repeat(256) }).valid).toBe(false);
  });
  it('accepts valid task', () => {
    expect(validateTask({ title: 'Valid task' }).valid).toBe(true);
  });
  it('rejects progress out of range', () => {
    expect(validateTask({ title: 'x', progress: 150 }).valid).toBe(false);
  });
});

describe('validateProject', () => {
  it('rejects empty name', () => {
    expect(validateProject({ name: '' }).valid).toBe(false);
  });
  it('accepts valid project', () => {
    expect(validateProject({ name: 'My Project' }).valid).toBe(true);
  });
});

describe('isHexDark', () => {
  it('identifies dark colours', () => {
    expect(isHexDark('#000000')).toBe(true);
    expect(isHexDark('#222222')).toBe(true);
  });
  it('identifies light colours', () => {
    expect(isHexDark('#ffffff')).toBe(false);
    expect(isHexDark('#f0f0f0')).toBe(false);
  });
});

// ── PERSISTENCE TESTS ─────────────────────────────────────────────────────────

import { storage } from '../utils/persistence.js';

// Mock localStorage for tests
// Uses a Proxy so Object.keys(localStorage) works — needed by storage.clear()
let _store = {};
const localStorageMock = new Proxy({
  getItem:    (k) => _store[k] ?? null,
  setItem:    (k, v) => { _store[k] = String(v); },
  removeItem: (k) => { delete _store[k]; },
  clear:      () => { _store = {}; },
  get length() { return Object.keys(_store).length; },
  key:        (i) => Object.keys(_store)[i] ?? null,
}, {
  ownKeys:          () => Object.keys(_store),
  getOwnPropertyDescriptor: (t, k) =>
    k in _store ? { configurable: true, enumerable: true, value: _store[k] } : undefined,
});

Object.defineProperty(global, 'localStorage', { value: localStorageMock, writable: true });

describe('storage', () => {
  beforeEach(() => localStorageMock.clear());

  it('returns null on first load (empty storage)', () => {
    expect(storage.load()).toBeNull();
  });

  it('saves and loads state', () => {
    const state = { projects: [{ id: 'p1', name: 'Test' }], tasks: [], users: [] };
    storage.save(state);
    const loaded = storage.load();
    expect(loaded).toMatchObject({ projects: [{ id: 'p1', name: 'Test' }] });
  });

  it('returns null for corrupt data', () => {
    localStorageMock.setItem('orbit:appState', 'NOT_VALID_JSON{{{');
    expect(storage.load()).toBeNull();
  });

  it('clears orbit keys', () => {
    storage.save({ projects: [] });
    storage.clear();
    expect(storage.load()).toBeNull();
  });

  it('exports and reimports state', () => {
    const state = { workspace: null, projects: [{ id: 'p1', name: 'Export Test' }], tasks: [], users: [] };
    storage.save(state);

    // Simulate export → import round trip via JSON string
    const raw = localStorageMock.getItem('orbit:appState');
    const imported = storage.importJson(raw);
    expect(imported.projects[0].name).toBe('Export Test');
  });
});
