# Orbit — Phase 1: Foundation & Core Data

## Folder structure

```
orbit-pm/                        ← your project root
│
├── package.json                 ← dependencies & scripts
├── vite.config.js               ← Vite + React setup
├── vitest.config.js             ← test runner
│
└── src/
    ├── models/
    │   └── index.js             ← Entity factories & constants
    │
    ├── utils/
    │   ├── persistence.js       ← localStorage adapter (versioned)
    │   └── helpers.js           ← Pure utility functions
    │
    ├── store/
    │   └── index.js             ← Zustand store — all state & actions
    │
    ├── hooks/
    │   └── index.js             ← React hooks for components
    │
    └── __tests__/
        └── phase1.test.js       ← Unit tests (run with npm test)
```

## What each file does

| File | Purpose |
|---|---|
| `src/models/index.js` | Defines every entity: `createTask()`, `createProject()`, `createUser()`, `createWorkspace()`. All constants (statuses, priorities, colours) live here. |
| `src/utils/persistence.js` | Reads and writes state to localStorage. Wraps saves in a versioned envelope so schema changes can be migrated safely. |
| `src/utils/helpers.js` | Pure functions — no app imports. `formatDate`, `isOverdue`, `filterTasks`, `sortTasks`, `computeTaskStats`, `validateTask`, `validateProject`. |
| `src/store/index.js` | Single Zustand store (with Immer). Every action lives here: `addTask`, `updateTask`, `moveTask`, `deleteProject`, `toggleChecklistItem`, etc. |
| `src/hooks/index.js` | React hooks that wrap the store. Components import from here only — never `useStore` directly. |
| `src/__tests__/phase1.test.js` | 40+ unit tests covering every model, utility, and the persistence round-trip. |

## Setup

```bash
# 1. Install
npm install

# 2. Run tests — should all pass with no UI needed
npm test

# 3. Dev server — will show blank page until Phase 2 adds index.html + App.jsx
npm run dev
```

> **Note:** `npm run dev` opens a blank page at this stage. Phase 1 is
> the data layer only. Phase 2 adds `index.html`, `main.jsx`, `App.jsx`,
> and all UI components — that's when the dev server shows something.

## What's coming in Phase 2

- `index.html` — Vite entry point (goes in the root, not src/)
- `src/main.jsx` — ReactDOM.createRoot, mounts App
- `src/App.jsx` — Root layout (Sidebar + Main + overlays)
- `src/index.css` — Design tokens and global styles
- `src/components/board/` — Kanban board with drag-and-drop
- `src/components/task/` — TaskModal and DetailPanel
- `src/components/layout/` — Sidebar, Topbar, FilterBar
- `src/components/ui/` — Button, Badge, Avatar, Toast, Modal
