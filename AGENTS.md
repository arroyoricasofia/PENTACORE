# Repository Guidelines

## Project Structure & Module Organization

Pentacore is a Moonrepo-managed monorepo. Deployable applications live in `frontend/apps` (`store`, `portal`, `internal`), `backend/api`, `backend/model`, and `docs/*`. Shared TypeScript libraries live in `packages/*` (`models`, `utils`, `validators`) and `frontend/libs/*` (`ui`, `styles`). Angular source is under each app's `src/`; public assets are in each app's `public/`. API tests live in `backend/api/tests`; Angular tests sit beside implementation files as `*.spec.ts`.

## Build, Test, and Development Commands

Use Node `~24` and pnpm. Prefer Moon from the repo root:

```bash
pnpm install
moon query projects
moon project <project>
moon run store:start
moon run portal:start
moon run internal:start
moon run api:dev
moon run model:start
moon run <project>:build
moon run <project>:test
moon run <project>:lint
```

Angular dev ports are `store` 4200, `portal` 4201, and `internal` 4202. API-local equivalents include `pnpm run dev`, `pnpm run test`, `pnpm run test:e2e`, `pnpm run typecheck`, and `pnpm run lint` from `backend/api`.

## Coding Style & Naming Conventions

TypeScript and Angular are formatted with Prettier and checked with ESLint. Run `pnpm run format`, `pnpm run format:check`, `pnpm run lint`, and `pnpm run stylelint` from `frontend` when touching Angular code. Angular component selectors use `app-*`; directive selectors use `appCamelCase`. Keep Angular component files grouped as `.ts`, `.html`, `.scss`, and `.spec.ts`. Shared packages export through `src/index.ts` and are imported as `@pentacore/models`, `@pentacore/utils`, or `@pentacore/validators`.

## Testing Guidelines

Use Angular/Vitest-style `*.spec.ts` files for frontend and UI library tests. Use Japa tests in `backend/api/tests` and Playwright for API E2E via `moon run api:test-e2e`. Add or update tests with behavior changes, especially services, validators, state stores, and API endpoints. Run the smallest affected project test first, then lint/build before opening a PR.

## Commit & Pull Request Guidelines

Recent history uses short PR-backed subjects such as `Feature/user docs (#229)`, `Bugfix/refunds (#226)`, and `popup modal fix (#225)`. Keep commits concise and scoped; prefer `Feature/...`, `Bugfix/...`, or `Hotfix/...` when applicable. PRs should include a clear summary, test evidence, linked issue or ticket, and screenshots for UI changes.

## Security & Configuration Tips

Do not commit secrets, generated uploads, local `.env` files, build output, coverage, or `node_modules`. Use project environment files only for non-secret defaults; keep deployment credentials in the target environment.
