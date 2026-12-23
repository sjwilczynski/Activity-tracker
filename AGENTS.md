# Activity Tracker

Sports activity tracking web app (React 19 + Azure Functions + Firebase).

## Commands

```bash
bun install                       # Install dependencies
bun run dev                       # Start frontend (:3000) and API (:7071)
bun run --filter '*' build        # Build both workspaces
bun run --cwd client typecheck    # Route typegen + bun check
bun run --cwd api typecheck       # bun check (needs Firebase config)
bun run lint                      # bun lint (zero warnings)
bun run lint:fix                  # Apply safe lint fixes
bun run format                    # Format with bun fmt
bun run format:check              # Check formatting without writing
cd client && bun run test         # Run Storybook vitest tests
cd client && bun run storybook    # Start Storybook (:6006)
cd api && bun run test            # Run API unit tests (bun test)
```

Use Bun >=1.5.0 and a supported Node 22 (>=22.22.1) or 24+ runtime on PATH. Bun lifecycle scripts can invoke Node, so installing Bun alone does not satisfy the build tools' runtime requirements.

## Structure

- `/client` — React frontend (Vite 8, file-based TanStack Router SPA, shadcn/ui + Tailwind CSS v4, TanStack React Query)
- `/api` — Azure Functions backend (TypeScript, Firebase Admin SDK)

### Client layout (`client/src/`)

- `app/routes/` — File routes; `_authenticated.tsx` guards private routes. `routeTree.gen.ts` is generated, excluded from formatting, and checked for drift in CI.
- `components/ui/` — shadcn/ui primitives (no stories or tests needed for these)
- `components/` — Domain components: `forms/`, `table/EditableTableRow/`, `visualization/` (incl. `WeeklyHeatmap/` — 52-week activity heatmap on the dashboard), `navigation/`, `states/`, `styles/`
- `data/` — React Query hooks, API functions, types (`types.ts`), Zod validation
- `pages/` — Page components + split utility modules (e.g., `compare-utils.ts`, `PeriodSelector.tsx`, settings tabs)
- `mocks/` — MSW handlers and mock data for Storybook
- `utils/` — Shared utilities (`cn`, colors, icons, chart hooks)

## Key Conventions

- **Import alias**: `@/*` → `./src/*`. shadcn `cn()` lives at `@/utils/cn`.
- **Dialog a11y**: Always use self-contained `DialogTrigger` inside `Dialog` for Radix focus restoration. Never use separate `onClick` + controlled open.
- **React 19**: ref-as-prop (no forwardRef). JSX transform (no React import).
- **File size**: Keep under ~250 lines. Split into focused modules.
- **Route data**: Construct concrete query options in route context and reuse them in loaders and Query observers. Keep imperative `"static"` freshness overrides out of shared observer options.
- **Mutations**: Typed Query mutations own write/reconciliation behavior (and return created records when callers need IDs); UI callers own feedback and dialog dismissal.
- **Forms**: Use `@tanstack/react-form` (`useActivityForm` / `withActivityForm` for shared activity field groups), `zod/mini` schemas + `toActivityRecordServer` in `components/forms/schemas.ts`, and adapters in `components/forms/adapters/`. Do not mirror props or mutation state into refs via `useEffect`, and do not import from `pages/` into `components/`.
- **State**: Server state via React Query. Client preferences (theme, chart grouping) stored in Firebase and accessed via React Query hooks — no separate client state library.
- **Tooling**: Bun's formatter reads `.oxfmtrc.json` and `bun lint` reads `.oxlintrc.json` for type-aware linting across both workspaces. TypeScript 7 remains for editor tooling and the API watch script. Prefer native lint rules; use `.oxlintrc.json`'s `jsPlugins` for remaining rule coverage (`eslint-plugin-storybook`).
- **Type checks**: Keep `bun check` separate from type-aware linting. Client builds and CI enforce it after route type generation; API deployment CI enforces it after providing Firebase config.

## Testing

**Client**: Two vitest projects run via `bun run test` (`vite.config.ts` → `test.projects`):

- `storybook` (browser, Chromium): Native `@storybook/tanstack-react` framework with play functions via `@storybook/addon-vitest`. Configure routes with `parameters.tanstack.router`; put router-dependent layouts inside `render`, not outer decorators. MSW mocks API. Use `storybook/test` for assertions and deterministic data (seeded PRNG). Stories live in `*.stories.tsx`.
- `unit` (node): plain `*.test.ts(x)` files for pure logic that needs no DOM/browser (e.g. query options, `apiClient`). Stub `global.fetch` instead of MSW.

**API**: `bun test --parallel` unit tests (`bun:test`) for validation, rate limiting, database CRUD. Handler tests must mock `firebase/firebase` (and modules importing it) since it calls `initializeApp()` at load.
Bundle tests load every emitted function under Node with generated credentials and an explicit test `databaseURL`; Firebase initialization needs both even when requests are rejected before database access.

All new code should include tests.

## Notes

- When making a mistake, document the lesson in the relevant MD file.
- Plans should be concise. In case of lack of enough information, ask for more details.
- Vite browser tests need explicit Query/Router/Zod prebundling; late discovery through split routes otherwise reloads the runner mid-test.
- Keep size-limit's `running: false`: browser execution timing repeatedly exhausted the user's machine. Size measurement remains enabled.
