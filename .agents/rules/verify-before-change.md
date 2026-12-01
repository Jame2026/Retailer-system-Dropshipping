# Verify Before Changing Rule (Never Guess or Predict)

Do **not** guess, predict, or assume any part of this project before reading and verifying the actual codebase.

## 1. Verify Before Planning or Editing

Before proposing a fix, designing a feature, or modifying any file, inspect the real source of truth on disk:

1. **Database & Models**: Read `server/prisma/schema.prisma` (and existing queries in `server/services/`) to verify exact model names, fields, enums, relations, and indexes.
2. **Backend API & Auth**: Read the exact route file (`server/routes/**`), Zod validator (`server/validators/**`), middleware (`server/middleware/**`), controller, and service before calling or modifying any endpoint, payload, role check, or route order.
3. **Frontend Contracts**: Read existing `client/src/services/`, `client/src/context/`, `client/src/hooks/`, and components to verify API URLs (e.g. `/api/...`), prop types, state management, and `.js` ESM relative import paths.
4. **Configuration & Runtime**: Inspect `package.json`, `vite.config.*`, `server/config/env.ts`, `.env.example`, and active tasks/ports rather than assuming script names, ports, or environment variables.
5. **If Unverified, Do Not State It**: Never quote a file path, symbol name, database column, API route, config value, or behavior from memory—inspect it first or mark uncertainty clearly.

## 2. Verify After Changing

After completing any code edit, run and observe the real checks rather than assuming success:

1. `npm run type-check` — verify zero TypeScript errors across `server` and `client`.
2. `npm run lines` — verify every code file stays **≤ 200 non-empty lines**.
3. `npm run test` (and `npm run build` for structural/release changes) — report exact counts, pass/fail status, and any environment conditions (such as running outside sandbox on Windows for loopback tests).
4. **Runtime Verification**: Test modified endpoints, worker jobs, or UI flows against the running app when relevant, and clean up temporary probe data afterward.
