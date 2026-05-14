/**
 * ORBIT — Custom Hooks
 * ====================
 * Thin wrappers over the Zustand store that:
 *   • Select only the data a component needs (prevents over-rendering)
 *   • Combine store state + helper logic in one place
 *   • Provide a clean, documented API surface for components
 *
 * All hooks follow the React convention of starting with "use".
 * They call useStore internally — never use useStore directly in components.
 *
 * Import pattern:
 *   import { useTasks, useActiveProject } from '../hooks';
 */

import { useMemo } from 'react';
import { useStore } from '../store/index.js';
import { filterTasks, sortTasks, taskMatchesSearch, computeTaskStats, isOverdue } from '../utils/helpers.js';

// ── WORKSPACE ─────────────────────────────────────────────────────────────────

/** Returns the current workspace entity. */
export function useWorkspace() {
  return useStore(s => s.workspace);
}

// ── PROJECTS ──────────────────────────────────────────────────────────────────

/** Returns all non-archived projects. */
export function useProjects() {
  return useStore(s => s.projects.filter(p => p.status === 'active'));
}

/** Returns all projects including archived. */
export function useAllProjects() {
  return useStore(s => s.projects);
}

/** Returns a single project by ID, or null. */
export function useProject(id) {
  return useStore(s => s.projects.find(p => p.id === id) ?? null);
}

/** Returns the currently active project, or null. */
export function useActiveProject() {
  const id = useStore(s => s.ui.activeProjectId);
  return useStore(s => s.projects.find(p => p.id === id) ?? null);
}

/** Returns the ID of the active project. */
export function useActiveProjectId() {
  return useStore(s => s.ui.activeProjectId);
}

/** Returns open-task count keyed by project ID. */
export function useProjectTaskCounts() {
  const tasks = useStore(s => s.tasks);
  return useMemo(() => {
    const counts = {};
    for (const t of tasks) {
      if (t.status !== 'done') {
        counts[t.projectId] = (counts[t.projectId] || 0) + 1;
      }
    }
    return counts;
  }, [tasks]);
}

// ── TASKS ─────────────────────────────────────────────────────────────────────

/**
 * Returns tasks filtered and sorted according to current UI state.
 * This is the main hook for board/list views.
 */
export function useVisibleTasks() {
  const tasks      = useStore(s => s.tasks);
  const filter     = useStore(s => s.ui.filter);
  const search     = useStore(s => s.ui.searchQuery);
  const sortBy     = useStore(s => s.ui.sortBy);
  const sortDir    = useStore(s => s.ui.sortDir);
  const projectId  = useStore(s => s.ui.activeProjectId);

  return useMemo(() => {
    let result = tasks;
    if (projectId) result = result.filter(t => t.projectId === projectId);
    result = filterTasks(result, filter);
    if (search) result = result.filter(t => taskMatchesSearch(t, search));
    return sortTasks(result, sortBy, sortDir);
  }, [tasks, filter, search, sortBy, sortDir, projectId]);
}

/**
 * Returns tasks for a specific project (no UI filter applied).
 * Useful for stats and per-project views.
 *
 * @param {string} projectId
 */
export function useProjectTasks(projectId) {
  return useStore(s => s.tasks.filter(t => t.projectId === projectId));
}

/**
 * Returns tasks for the active project grouped by status.
 * Shape: { backlog: Task[], todo: Task[], in_progress: Task[], review: Task[], done: Task[] }
 */
export function useTasksByStatus() {
  const tasks = useVisibleTasks();
  return useMemo(() => {
    const groups = { backlog: [], todo: [], in_progress: [], review: [], done: [] };
    for (const t of tasks) {
      if (groups[t.status]) groups[t.status].push(t);
    }
    return groups;
  }, [tasks]);
}

/**
 * Returns a single task by ID, or null.
 * @param {string|null} id
 */
export function useTask(id) {
  return useStore(s => (id ? s.tasks.find(t => t.id === id) ?? null : null));
}

/** Returns the currently selected task (for detail panel). */
export function useSelectedTask() {
  const id = useStore(s => s.ui.selectedTaskId);
  return useTask(id);
}

/** Returns the task being edited in the modal, or null. */
export function useEditingTask() {
  const id = useStore(s => s.ui.editingTaskId);
  return useTask(id);
}

/**
 * Returns aggregate statistics for the current view's tasks.
 */
export function useTaskStats() {
  const tasks = useVisibleTasks();
  return useMemo(() => computeTaskStats(tasks), [tasks]);
}

/**
 * Returns statistics for all tasks in a specific project.
 * @param {string} projectId
 */
export function useProjectStats(projectId) {
  const tasks = useProjectTasks(projectId);
  return useMemo(() => computeTaskStats(tasks), [tasks]);
}

// ── USERS ─────────────────────────────────────────────────────────────────────

/** Returns all users. */
export function useUsers() {
  return useStore(s => s.users);
}

/**
 * Returns a single user by ID, or null.
 * @param {string|null} id
 */
export function useUser(id) {
  return useStore(s => (id ? s.users.find(u => u.id === id) ?? null : null));
}

/** Returns a map of userId → User for O(1) lookup in lists. */
export function useUsersMap() {
  const users = useStore(s => s.users);
  return useMemo(() => {
    const map = {};
    for (const u of users) map[u.id] = u;
    return map;
  }, [users]);
}

// ── UI STATE ──────────────────────────────────────────────────────────────────

/** Returns the current view name: 'board' | 'list' | 'overview'. */
export function useView() {
  return useStore(s => s.ui.view);
}

/** Returns the current filter object. */
export function useFilter() {
  return useStore(s => s.ui.filter);
}

/** Returns the current search query string. */
export function useSearchQuery() {
  return useStore(s => s.ui.searchQuery);
}

/** Returns current sort state. */
export function useSort() {
  const sortBy  = useStore(s => s.ui.sortBy);
  const sortDir = useStore(s => s.ui.sortDir);
  return { sortBy, sortDir };
}

/** Returns whether the task modal is open. */
export function useTaskModalOpen() {
  return useStore(s => s.ui.isTaskModalOpen);
}

/** Returns the current notification, or null. */
export function useNotification() {
  return useStore(s => s.ui.notification);
}

// ── ACTIONS ───────────────────────────────────────────────────────────────────
// Return only action functions (no state) — these never trigger re-renders.

/** Returns all project-related action functions. */
export function useProjectActions() {
  return useStore(s => ({
    addProject:     s.addProject,
    updateProject:  s.updateProject,
    archiveProject: s.archiveProject,
    deleteProject:  s.deleteProject,
    restoreProject: s.restoreProject,
  }));
}

/** Returns all task-related action functions. */
export function useTaskActions() {
  return useStore(s => ({
    addTask:              s.addTask,
    updateTask:           s.updateTask,
    deleteTask:           s.deleteTask,
    moveTask:             s.moveTask,
    setTaskProgress:      s.setTaskProgress,
    addChecklistItem:     s.addChecklistItem,
    toggleChecklistItem:  s.toggleChecklistItem,
    deleteChecklistItem:  s.deleteChecklistItem,
    addTag:               s.addTag,
    removeTag:            s.removeTag,
  }));
}

/** Returns all UI action functions. */
export function useUIActions() {
  return useStore(s => ({
    setView:            s.setView,
    setActiveProject:   s.setActiveProject,
    setFilter:          s.setFilter,
    clearFilter:        s.clearFilter,
    setSearchQuery:     s.setSearchQuery,
    setSort:            s.setSort,
    selectTask:         s.selectTask,
    deselectTask:       s.deselectTask,
    openTaskModal:      s.openTaskModal,
    closeTaskModal:     s.closeTaskModal,
    notify:             s.notify,
    dismissNotification: s.dismissNotification,
  }));
}

/** Returns data management actions. */
export function useDataActions() {
  return useStore(s => ({
    resetToSeed: s.resetToSeed,
    clearAll:    s.clearAll,
    exportData:  s.exportData,
    importData:  s.importData,
  }));
}

// ── DERIVED / COMPUTED ────────────────────────────────────────────────────────

/**
 * Returns the count of overdue tasks across all visible tasks.
 */
export function useOverdueCount() {
  const tasks = useVisibleTasks();
  return useMemo(
    () => tasks.filter(t => isOverdue(t.dueDate, t.status)).length,
    [tasks]
  );
}

/**
 * Returns all unique tags used across all visible tasks.
 */
export function useAllTags() {
  const tasks = useStore(s => s.tasks);
  return useMemo(() => {
    const set = new Set();
    for (const t of tasks) for (const tag of (t.tags || [])) set.add(tag);
    return [...set].sort();
  }, [tasks]);
}

/**
 * Returns all unique categories used across tasks.
 */
export function useUsedCategories() {
  const tasks = useStore(s => s.tasks);
  return useMemo(() => {
    const set = new Set();
    for (const t of tasks) if (t.category) set.add(t.category);
    return [...set].sort();
  }, [tasks]);
}
