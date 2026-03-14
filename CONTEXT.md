# Project Context: Pentacore ERP System

This is a monorepo containing a full-stack ERP and E-commerce solution.

## Structure
- **Root:** Configuration files, documentation, and tooling.
- **`backend/`**: AdonisJS v7 API (Node.js + TypeScript).
- **`frontend/`**: Angular v21+ Single Page Application.
  - **Store**: E Commerce Store
  - **Portal**: ERP Portal
  - **Internal**: Root Admin Tools
- **`packages/`**: Shared libraries and utilities.
  - **Validators/**: Zod validators used by backend and used by frontend for sending requests
  - **Models/**: Enums and response DTOs
  - **Utils/**: Utility functions
- **`docs/`**: Project documentation (VitePress).

## Technology Stack
- **Package Manager:** PNPM (v10+)
- **Monorepo Tooling:** Moon (Task runner & build system)
- **Backend:** AdonisJS, PostgreSQL, Lucid ORM, Zod
- **Frontend:** Angular, TailwindCSS, Signals
- **Testing:** Japa (Backend), Playwright (E2E)

## Key Conventions
- **Naming:**
  - **Files:** `kebab-case` (frontend), `snake_case` (backend/database)
  - **Classes:** `PascalCase`
  - **Variables/Methods:** `camelCase`
- **Commits:** Follow Conventional Commits (e.g., `feat: add user login`, `fix: resolve hydration error`).

## Workflow Rules
1. **Always** check `pnpm-lock.yaml` is up to date before running tasks.
2. **Backend:** Run migrations via `node ace migration:run`.
3. **Frontend:** Use `ng generate` schematics where possible.
4. **Linting:** Run `pnpm lint` from root to check all projects.

## Specific AI Instructions
- See `backend/AGENTS.md` for backend-specific rules.
- See `frontend/AGENTS.md` for frontend-specific rules.
