/**
 * ORBIT — Global State Store (Zustand)
 * =====================================
 * Single source of truth for the entire application.
 *
 * Architecture
 * ------------
 * • One flat store (no slices in Phase 1 — easy to split later)
 * • Zustand with immer middleware for ergonomic mutation syntax
 * • Persist middleware wired to our custom localStorage adapter
 *   (not Zustand's built-in persist — gives us migration control)
 * • Every mutating action updates `updatedAt`/`updatedMs` on the entity
 * • Selectors are plain functions (not hooks) so they're testable
 *
 * State shape
 * -----------
 *   {
 *     workspace:  Workspace | null
 *     projects:   Project[]
 *     tasks:      Task[]
 *     users:      User[]
 *
 *     ui: {
 *       activeProjectId: string | null
 *       view:            'board' | 'list' | 'overview'
 *       filter:          TaskFilter
 *       searchQuery:     string
 *       sortBy:          string
 *       sortDir:         'asc' | 'desc'
 *       selectedTaskId:  string | null   (detail panel)
 *       editingTaskId:   string | null   (modal)
 *     }
 *   }
 *
 * Naming conventions
 * ------------------
 *   set*    — replaces a field (setView, setFilter)
 *   add*    — inserts a new entity
 *   update* — merges partial data into an entity
 *   delete* — removes an entity
 *   move*   — repositions (e.g. moveTask changes status)
 *   reset*  — returns something to its default
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import { storage } from '../utils/persistence.js';
import {
  createWorkspace,
  createProject,
  createTask,
  createUser,
  createChecklistItem,
  generateId,
  PROJECT_COLORS,
} from '../models/index.js';
import { validateTask, validateProject } from '../utils/helpers.js';

// ── SEED DATA (first run only) ────────────────────────────────────────────────

function buildSeedData() {
  const ws = createWorkspace({ name: 'Orbit Workspace' });

  const users = [
    createUser({ name: 'Anika Joshi',  initials: 'AJ', email: 'anika@orbit.dev',  avatarColor: '#7C6DFA', role: 'owner' }),
    createUser({ name: 'Marcus Lin',   initials: 'ML', email: 'marcus@orbit.dev', avatarColor: '#3ECF8E', role: 'admin' }),
    createUser({ name: 'Sara Reyes',   initials: 'SR', email: 'sara@orbit.dev',   avatarColor: '#F04F4F', role: 'member' }),
    createUser({ name: 'Tom Kim',      initials: 'TK', email: 'tom@orbit.dev',    avatarColor: '#4F9CF0', role: 'member' }),
  ];

  const [anika, marcus, sara, tom] = users;

  const proj1 = createProject({
    workspaceId: ws.id,
    name: 'Website Rebrand',
    description: 'Complete visual identity overhaul for the marketing site.',
    color: PROJECT_COLORS[0],
    memberIds: users.map(u => u.id),
  });

  const proj2 = createProject({
    workspaceId: ws.id,
    name: 'Mobile App v2',
    description: 'Second-generation iOS and Android application.',
    color: PROJECT_COLORS[1],
    memberIds: [anika.id, tom.id],
  });

  const proj3 = createProject({
    workspaceId: ws.id,
    name: 'Data Pipeline',
    description: 'ETL infrastructure for user analytics.',
    color: PROJECT_COLORS[2],
    memberIds: [marcus.id, sara.id],
  });

  const now = Date.now();
  const day = 86_400_000;

  const tasks = [
    // ── Website Rebrand ──
    createTask({ projectId: proj1.id, title: 'Audit existing brand assets and colour palette', status: 'backlog',     priority: 'low',    category: 'Design',      assigneeId: anika.id,  dueDate: '2024-06-05', progress: 15,  createdMs: now - 8 * day }),
    createTask({ projectId: proj1.id, title: 'Define brand positioning and messaging framework', status: 'backlog',   priority: 'medium', category: 'Marketing',   assigneeId: sara.id,   dueDate: '2024-06-10', progress: 0,   createdMs: now - 7 * day }),
    createTask({ projectId: proj1.id, title: 'Set up design system token infrastructure',       status: 'backlog',   priority: 'medium', category: 'Engineering', assigneeId: tom.id,    dueDate: null,         progress: 0,   createdMs: now - 6 * day }),
    createTask({ projectId: proj1.id, title: 'Benchmark current website performance metrics',   status: 'backlog',   priority: 'low',    category: 'Data',        assigneeId: null,      dueDate: '2024-06-03', progress: 0,   createdMs: now - 5 * day }),
    createTask({ projectId: proj1.id, title: 'Create new logo variants and usage guidelines',   status: 'in_progress', priority: 'high', category: 'Design',      assigneeId: anika.id,  dueDate: '2024-05-30', progress: 60,  createdMs: now - 4 * day }),
    createTask({ projectId: proj1.id, title: 'Build component library with new visual language', status: 'in_progress', priority: 'high', category: 'Engineering', assigneeId: tom.id,   dueDate: '2024-06-15', progress: 35,  createdMs: now - 3 * day }),
    createTask({ projectId: proj1.id, title: 'Write copy for updated homepage hero section',    status: 'in_progress', priority: 'medium', category: 'Marketing', assigneeId: sara.id,  dueDate: '2024-05-20', progress: 80,  createdMs: now - 2 * day }),
    createTask({ projectId: proj1.id, title: 'Typography scale and font pairing decisions',     status: 'review',    priority: 'medium', category: 'Design',      assigneeId: anika.id,  dueDate: '2024-05-18', progress: 95,  createdMs: now - 1.5 * day }),
    createTask({ projectId: proj1.id, title: 'Dark mode implementation across all pages',       status: 'review',    priority: 'high',   category: 'Engineering', assigneeId: marcus.id, dueDate: '2024-05-15', progress: 100, createdMs: now - day }),
    createTask({ projectId: proj1.id, title: 'Stakeholder kickoff and goal alignment workshop', status: 'done',      priority: 'high',   category: 'Design',      assigneeId: anika.id,  dueDate: '2024-04-20', progress: 100, createdMs: now - 10 * day }),
    createTask({ projectId: proj1.id, title: 'Competitive landscape analysis',                  status: 'done',      priority: 'medium', category: 'Marketing',   assigneeId: sara.id,   dueDate: '2024-04-25', progress: 100, createdMs: now - 9 * day }),
    createTask({ projectId: proj1.id, title: 'User research interviews — 12 participants',      status: 'done',      priority: 'high',   category: 'Research',    assigneeId: marcus.id, dueDate: '2024-05-01', progress: 100, createdMs: now - 8.5 * day }),

    // ── Mobile App v2 ──
    createTask({ projectId: proj2.id, title: 'Set up CI/CD pipeline for mobile builds', status: 'in_progress', priority: 'high',   category: 'Engineering', assigneeId: tom.id,   dueDate: '2024-06-01', progress: 45, createdMs: now - 2 * day }),
    createTask({ projectId: proj2.id, title: 'Design onboarding flow for new users',    status: 'todo',        priority: 'medium', category: 'Design',      assigneeId: anika.id, dueDate: '2024-06-08', progress: 0,  createdMs: now - day }),

    // ── Data Pipeline ──
    createTask({ projectId: proj3.id, title: 'ETL pipeline for user events data', status: 'in_progress', priority: 'high', category: 'Data', assigneeId: marcus.id, dueDate: '2024-06-12', progress: 30, createdMs: now - 1.5 * day }),
    createTask({ projectId: proj3.id, title: 'Schema design for analytics warehouse', status: 'todo', priority: 'medium', category: 'Data', assigneeId: sara.id, dueDate: '2024-06-20', progress: 0, createdMs: now - day }),
  ];

  // Fix up timestamps: ensure updatedAt matches createdAt for seed data
  tasks.forEach(t => {
    t.updatedAt = t.createdAt;
    t.updatedMs = t.createdMs;
  });

  return { workspace: ws, projects: [proj1, proj2, proj3], tasks, users };
}

// ── DEFAULT UI STATE ──────────────────────────────────────────────────────────

const DEFAULT_UI = {
  activeProjectId: null,
  view:            'board',
  filter:          {},
  searchQuery:     '',
  sortBy:          'createdMs',
  sortDir:         'desc',
  selectedTaskId:  null,
  editingTaskId:   null,
  isTaskModalOpen: false,
  notification:    null, // { message, type: 'success'|'error'|'info', id }
};

// ── STORE ─────────────────────────────────────────────────────────────────────

export const useStore = create(
  subscribeWithSelector(
    immer((set, get) => {

      // ── HELPERS (internal) ───────────────────────────────────────────────

      /** Touch an entity's updatedAt/updatedMs. Mutates the draft in-place. */
      function touch(entity) {
        const now = Date.now();
        entity.updatedAt = new Date(now).toISOString();
        entity.updatedMs = now;
      }

      /** Find an entity by id in an array. Returns index or -1. */
      function findIdx(arr, id) {
        return arr.findIndex(e => e.id === id);
      }

      // ── INIT ─────────────────────────────────────────────────────────────

      // Load persisted state or build seed data
      const persisted = storage.load();
      const seed      = persisted || buildSeedData();

      // ── INITIAL STATE ────────────────────────────────────────────────────

      const initialState = {
        workspace: seed.workspace || null,
        projects:  seed.projects  || [],
        tasks:     seed.tasks     || [],
        users:     seed.users     || [],
        ui:        { ...DEFAULT_UI, ...(seed.ui || {}) },
      };

      return {
        ...initialState,

        // ────────────────────────────────────────────────────────────────────
        // WORKSPACE ACTIONS
        // ────────────────────────────────────────────────────────────────────

        updateWorkspace(partial) {
          set(state => {
            if (state.workspace) {
              Object.assign(state.workspace, partial);
              touch(state.workspace);
            }
          });
          get()._persist();
        },

        // ────────────────────────────────────────────────────────────────────
        // PROJECT ACTIONS
        // ────────────────────────────────────────────────────────────────────

        /**
         * Add a new project.
         * @param {Partial<Project>} data
         * @returns {{ success: boolean, project?: Project, errors?: object }}
         */
        addProject(data) {
          const { valid, errors } = validateProject(data);
          if (!valid) return { success: false, errors };

          const wsId  = get().workspace?.id || null;
          const color = PROJECT_COLORS[get().projects.length % PROJECT_COLORS.length];
          const project = createProject({
            ...data,
            name:        data.name.trim(),
            workspaceId: wsId,
            color:       data.color || color,
          });

          set(state => { state.projects.push(project); });
          get()._persist();
          get().notify(`Project "${project.name}" created`, 'success');
          return { success: true, project };
        },

        /**
         * Update an existing project.
         * @param {string} id
         * @param {Partial<Project>} partial
         */
        updateProject(id, partial) {
          const { valid, errors } = validateProject({ name: 'placeholder', ...partial });
          if (!valid) return { success: false, errors };

          set(state => {
            const idx = findIdx(state.projects, id);
            if (idx === -1) return;
            Object.assign(state.projects[idx], partial);
            touch(state.projects[idx]);
          });
          get()._persist();
          return { success: true };
        },

        /**
         * Archive a project (soft delete). Tasks remain.
         * @param {string} id
         */
        archiveProject(id) {
          set(state => {
            const idx = findIdx(state.projects, id);
            if (idx === -1) return;
            state.projects[idx].status = 'archived';
            touch(state.projects[idx]);
            // Deselect if this was the active project
            if (state.ui.activeProjectId === id) {
              state.ui.activeProjectId = null;
            }
          });
          get()._persist();
          get().notify('Project archived', 'info');
        },

        /**
         * Permanently delete a project and all its tasks.
         * @param {string} id
         */
        deleteProject(id) {
          const proj = get().projects.find(p => p.id === id);
          set(state => {
            state.projects = state.projects.filter(p => p.id !== id);
            state.tasks    = state.tasks.filter(t => t.projectId !== id);
            if (state.ui.activeProjectId === id) state.ui.activeProjectId = null;
          });
          get()._persist();
          get().notify(`Project "${proj?.name}" deleted`, 'error');
        },

        /**
         * Restore an archived project.
         * @param {string} id
         */
        restoreProject(id) {
          set(state => {
            const idx = findIdx(state.projects, id);
            if (idx === -1) return;
            state.projects[idx].status = 'active';
            touch(state.projects[idx]);
          });
          get()._persist();
        },

        // ────────────────────────────────────────────────────────────────────
        // TASK ACTIONS
        // ────────────────────────────────────────────────────────────────────

        /**
         * Add a new task.
         * @param {Partial<Task>} data
         * @returns {{ success: boolean, task?: Task, errors?: object }}
         */
        addTask(data) {
          const { valid, errors } = validateTask(data);
          if (!valid) return { success: false, errors };

          const task = createTask({
            ...data,
            title: data.title.trim(),
          });

          set(state => { state.tasks.push(task); });
          get()._persist();
          get().notify('Task created', 'success');
          return { success: true, task };
        },

        /**
         * Update fields on an existing task.
         * @param {string} id
         * @param {Partial<Task>} partial
         */
        updateTask(id, partial) {
          // If title is being updated, validate it
          if ('title' in partial) {
            const { valid, errors } = validateTask({ title: partial.title });
            if (!valid) return { success: false, errors };
            partial.title = partial.title.trim();
          }

          set(state => {
            const idx = findIdx(state.tasks, id);
            if (idx === -1) return;
            Object.assign(state.tasks[idx], partial);
            touch(state.tasks[idx]);
          });
          get()._persist();
          return { success: true };
        },

        /**
         * Move a task to a different status column.
         * Auto-sets progress=100 when moved to 'done'.
         *
         * @param {string} id
         * @param {string} newStatus
         */
        moveTask(id, newStatus) {
          set(state => {
            const idx = findIdx(state.tasks, id);
            if (idx === -1) return;
            state.tasks[idx].status = newStatus;
            if (newStatus === 'done' && state.tasks[idx].progress < 100) {
              state.tasks[idx].progress = 100;
            }
            touch(state.tasks[idx]);
          });
          get()._persist();
        },

        /**
         * Permanently delete a task.
         * @param {string} id
         */
        deleteTask(id) {
          set(state => {
            state.tasks = state.tasks.filter(t => t.id !== id);
            if (state.ui.selectedTaskId  === id) state.ui.selectedTaskId  = null;
            if (state.ui.editingTaskId   === id) state.ui.editingTaskId   = null;
          });
          get()._persist();
          get().notify('Task deleted', 'error');
        },

        /**
         * Update the progress value of a task (0–100).
         * Auto-promotes to 'done' at 100%.
         *
         * @param {string} id
         * @param {number} progress
         */
        setTaskProgress(id, progress) {
          const p = Math.min(100, Math.max(0, Math.round(progress)));
          set(state => {
            const idx = findIdx(state.tasks, id);
            if (idx === -1) return;
            state.tasks[idx].progress = p;
            if (p === 100) state.tasks[idx].status = 'done';
            touch(state.tasks[idx]);
          });
          get()._persist();
        },

        // ── CHECKLIST ──────────────────────────────────────────────────────

        /**
         * Add a checklist item to a task.
         * @param {string} taskId
         * @param {string} text
         */
        addChecklistItem(taskId, text) {
          const item = createChecklistItem(text.trim());
          set(state => {
            const idx = findIdx(state.tasks, taskId);
            if (idx === -1) return;
            state.tasks[idx].checklist.push(item);
            touch(state.tasks[idx]);
          });
          get()._persist();
        },

        /**
         * Toggle a checklist item's done state.
         * @param {string} taskId
         * @param {string} itemId
         */
        toggleChecklistItem(taskId, itemId) {
          set(state => {
            const taskIdx = findIdx(state.tasks, taskId);
            if (taskIdx === -1) return;
            const itemIdx = state.tasks[taskIdx].checklist.findIndex(i => i.id === itemId);
            if (itemIdx === -1) return;
            state.tasks[taskIdx].checklist[itemIdx].done =
              !state.tasks[taskIdx].checklist[itemIdx].done;
            // Auto-update progress based on checklist completion
            const list  = state.tasks[taskIdx].checklist;
            const done  = list.filter(i => i.done).length;
            state.tasks[taskIdx].progress = list.length > 0
              ? Math.round((done / list.length) * 100)
              : state.tasks[taskIdx].progress;
            touch(state.tasks[taskIdx]);
          });
          get()._persist();
        },

        /**
         * Remove a checklist item.
         * @param {string} taskId
         * @param {string} itemId
         */
        deleteChecklistItem(taskId, itemId) {
          set(state => {
            const idx = findIdx(state.tasks, taskId);
            if (idx === -1) return;
            state.tasks[idx].checklist = state.tasks[idx].checklist.filter(i => i.id !== itemId);
            touch(state.tasks[idx]);
          });
          get()._persist();
        },

        // ── TAGS ───────────────────────────────────────────────────────────

        /**
         * Add a tag string to a task.
         * @param {string} taskId
         * @param {string} tag
         */
        addTag(taskId, tag) {
          const clean = tag.trim().toLowerCase();
          if (!clean) return;
          set(state => {
            const idx = findIdx(state.tasks, taskId);
            if (idx === -1) return;
            if (!state.tasks[idx].tags.includes(clean)) {
              state.tasks[idx].tags.push(clean);
              touch(state.tasks[idx]);
            }
          });
          get()._persist();
        },

        /**
         * Remove a tag from a task.
         * @param {string} taskId
         * @param {string} tag
         */
        removeTag(taskId, tag) {
          set(state => {
            const idx = findIdx(state.tasks, taskId);
            if (idx === -1) return;
            state.tasks[idx].tags = state.tasks[idx].tags.filter(t => t !== tag);
            touch(state.tasks[idx]);
          });
          get()._persist();
        },

        // ────────────────────────────────────────────────────────────────────
        // USER ACTIONS
        // ────────────────────────────────────────────────────────────────────

        /**
         * Add a team member.
         * @param {Partial<User>} data
         */
        addUser(data) {
          const user = createUser(data);
          set(state => { state.users.push(user); });
          get()._persist();
          return user;
        },

        /**
         * Update a user's details.
         * @param {string} id
         * @param {Partial<User>} partial
         */
        updateUser(id, partial) {
          set(state => {
            const idx = findIdx(state.users, id);
            if (idx === -1) return;
            Object.assign(state.users[idx], partial);
          });
          get()._persist();
        },

        /**
         * Remove a user from the workspace.
         * Unassigns their tasks.
         * @param {string} id
         */
        deleteUser(id) {
          set(state => {
            state.users = state.users.filter(u => u.id !== id);
            state.tasks.forEach(t => {
              if (t.assigneeId === id) t.assigneeId = null;
            });
            state.projects.forEach(p => {
              p.memberIds = p.memberIds.filter(mid => mid !== id);
            });
          });
          get()._persist();
        },

        // ────────────────────────────────────────────────────────────────────
        // UI ACTIONS
        // ────────────────────────────────────────────────────────────────────

        setView(view) {
          set(state => { state.ui.view = view; });
        },

        setActiveProject(id) {
          set(state => {
            state.ui.activeProjectId = id;
            state.ui.selectedTaskId  = null;   // close detail panel on project switch
          });
        },

        setFilter(filter) {
          set(state => { state.ui.filter = { ...state.ui.filter, ...filter }; });
        },

        clearFilter() {
          set(state => { state.ui.filter = {}; });
        },

        setSearchQuery(q) {
          set(state => { state.ui.searchQuery = q; });
        },

        setSort(by, dir) {
          set(state => {
            state.ui.sortBy  = by;
            state.ui.sortDir = dir || (state.ui.sortBy === by && state.ui.sortDir === 'asc' ? 'desc' : 'asc');
          });
        },

        selectTask(id) {
          set(state => { state.ui.selectedTaskId = id; });
        },

        deselectTask() {
          set(state => { state.ui.selectedTaskId = null; });
        },

        openTaskModal(taskId = null) {
          set(state => {
            state.ui.isTaskModalOpen = true;
            state.ui.editingTaskId   = taskId;
          });
        },

        closeTaskModal() {
          set(state => {
            state.ui.isTaskModalOpen = false;
            state.ui.editingTaskId   = null;
          });
        },

        // ────────────────────────────────────────────────────────────────────
        // NOTIFICATIONS
        // ────────────────────────────────────────────────────────────────────

        /**
         * Show a transient notification.
         * @param {string} message
         * @param {'success'|'error'|'info'} [type='success']
         * @param {number} [duration=3000]
         */
        notify(message, type = 'success', duration = 3000) {
          const id = generateId('notif');
          set(state => {
            state.ui.notification = { id, message, type };
          });
          setTimeout(() => {
            set(state => {
              if (state.ui.notification?.id === id) {
                state.ui.notification = null;
              }
            });
          }, duration);
        },

        dismissNotification() {
          set(state => { state.ui.notification = null; });
        },

        // ────────────────────────────────────────────────────────────────────
        // DATA MANAGEMENT
        // ────────────────────────────────────────────────────────────────────

        /**
         * Reset the entire store to seed data (useful for demo/testing).
         */
        resetToSeed() {
          const seed = buildSeedData();
          set(state => {
            state.workspace = seed.workspace;
            state.projects  = seed.projects;
            state.tasks     = seed.tasks;
            state.users     = seed.users;
            state.ui        = { ...DEFAULT_UI };
          });
          get()._persist();
          get().notify('Workspace reset to demo data', 'info');
        },

        /**
         * Wipe all data.
         */
        clearAll() {
          set(state => {
            state.projects = [];
            state.tasks    = [];
            state.users    = [];
            state.ui       = { ...DEFAULT_UI };
          });
          storage.clear();
        },

        /**
         * Export current state as a downloadable JSON blob URL.
         * @returns {string} Object URL
         */
        exportData() {
          const { workspace, projects, tasks, users } = get();
          return storage.exportBlob({ workspace, projects, tasks, users });
        },

        /**
         * Import state from a JSON string.
         * @param {string} jsonString
         */
        importData(jsonString) {
          try {
            const imported = storage.importJson(jsonString);
            set(state => {
              state.workspace = imported.workspace || state.workspace;
              state.projects  = imported.projects  || [];
              state.tasks     = imported.tasks     || [];
              state.users     = imported.users     || [];
              state.ui        = { ...DEFAULT_UI };
            });
            get()._persist();
            get().notify('Data imported successfully', 'success');
            return { success: true };
          } catch (err) {
            get().notify('Import failed: invalid file', 'error');
            return { success: false, error: err.message };
          }
        },

        // ────────────────────────────────────────────────────────────────────
        // INTERNAL
        // ────────────────────────────────────────────────────────────────────

        /** Persist current state to localStorage. */
        _persist() {
          const { workspace, projects, tasks, users, ui } = get();
          storage.save({ workspace, projects, tasks, users, ui });
        },
      };
    })
  )
);

// ── SELECTORS ─────────────────────────────────────────────────────────────────
// Plain functions (not hooks) — import and call directly.
// These are memoised by the caller using useMemo or useShallow.

export const selectors = {

  /** Active project entity or null. */
  activeProject: (state) =>
    state.projects.find(p => p.id === state.ui.activeProjectId) || null,

  /** All active (non-archived) projects. */
  activeProjects: (state) =>
    state.projects.filter(p => p.status === 'active'),

  /** Tasks visible given current project/filter/search. */
  visibleTasks: (state) => {
    const { filterTasks, taskMatchesSearch, sortTasks } = require('../utils/helpers.js');
    let tasks = state.tasks;
    if (state.ui.activeProjectId) {
      tasks = tasks.filter(t => t.projectId === state.ui.activeProjectId);
    }
    tasks = filterTasks(tasks, state.ui.filter);
    if (state.ui.searchQuery) {
      tasks = tasks.filter(t => taskMatchesSearch(t, state.ui.searchQuery));
    }
    return sortTasks(tasks, state.ui.sortBy, state.ui.sortDir);
  },

  /** Tasks for a specific project. */
  projectTasks: (projectId) => (state) =>
    state.tasks.filter(t => t.projectId === projectId),

  /** Single task by id. */
  task: (id) => (state) =>
    state.tasks.find(t => t.id === id) || null,

  /** Currently selected task (for detail panel). */
  selectedTask: (state) =>
    state.tasks.find(t => t.id === state.ui.selectedTaskId) || null,

  /** User by id. */
  user: (id) => (state) =>
    state.users.find(u => u.id === id) || null,

  /** Number of open (non-done) tasks per project. */
  openTaskCountByProject: (state) => {
    const counts = {};
    for (const t of state.tasks) {
      if (t.status !== 'done') {
        counts[t.projectId] = (counts[t.projectId] || 0) + 1;
      }
    }
    return counts;
  },
};
